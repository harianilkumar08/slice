/**
 * Local-first app store (localStorage). Supabase, when configured, mirrors writes
 * via ./sync so the demo never depends on a backend.
 */
import { useRef, useSyncExternalStore } from "react";
import { seedProfiles, seedSlices } from "./seed";
import type { ChatMessage, GameRecord, GameType, LearnedFact, Match, Profile, Slice } from "./types";
import { sync } from "./sync";

export interface Report {
  targetId: string;
  reason: string;
  at: number;
}

export interface AppState {
  version: 2;
  demoMode: boolean;
  me: Profile | null;
  profiles: Profile[];
  slices: Slice[];
  likes: string[];
  passes: string[];
  matches: Match[];
  games: GameRecord[];
  messages: ChatMessage[];
  facts: LearnedFact[];
  blocks: string[];
  reports: Report[];
  likesUsed: { day: string; count: number };
  seenMatchIds: string[];
}

const KEY = "slice:state:v2";
export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
export const today = () => new Date().toISOString().slice(0, 10);

function fresh(): AppState {
  return {
    version: 2,
    demoMode: true,
    me: null,
    profiles: seedProfiles(),
    slices: seedSlices(),
    likes: [],
    passes: [],
    matches: [],
    games: [],
    messages: [],
    facts: [],
    blocks: [],
    reports: [],
    likesUsed: { day: today(), count: 0 },
    seenMatchIds: [],
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (s.version === 2) return s;
    }
  } catch {
    /* ignore corrupt storage */
  }
  return fresh();
}

let state: AppState = typeof localStorage === "undefined" ? fresh() : load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Could not persist state", e);
  }
}

export function getState() {
  return state;
}

export function setState(fn: (s: AppState) => AppState) {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
}

function shallowEq(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  return false;
}

/** Subscribe to a slice of state. Array results are shallow-compared so derived lists stay referentially stable. */
export function useStore<T>(sel: (s: AppState) => T): T {
  const last = useRef<T | undefined>(undefined);
  const get = () => {
    const v = sel(state);
    if (last.current !== undefined && shallowEq(last.current, v)) return last.current;
    last.current = v;
    return v;
  };
  return useSyncExternalStore(subscribe, get, get);
}

// ---------- derived helpers ----------

export const BASE_DAILY_LIKES = 8;
export const LIKES_PER_SLICE = 2;

export function sliceCountThisWeek(s: AppState): number {
  if (!s.me) return 0;
  const weekAgo = Date.now() - 7 * 86_400_000;
  return s.slices.filter((x) => x.userId === s.me!.id && x.createdAt > weekAgo).length;
}

export function dailyLikeAllowance(s: AppState): number {
  return BASE_DAILY_LIKES + LIKES_PER_SLICE * sliceCountThisWeek(s);
}

export function likesLeft(s: AppState): number {
  const used = s.likesUsed.day === today() ? s.likesUsed.count : 0;
  return Math.max(0, dailyLikeAllowance(s) - used);
}

export function partnerOf(s: AppState, m: Match): Profile | undefined {
  const other = m.userIds.find((x) => x !== s.me?.id);
  return s.profiles.find((p) => p.id === other);
}

export function matchWith(s: AppState, profileId: string): Match | undefined {
  return s.matches.find((m) => m.userIds.includes(profileId));
}

/** Slices unlock only after a match AND one completed game together. */
export function slicesUnlocked(s: AppState, profileId: string): boolean {
  const m = matchWith(s, profileId);
  return !!m && m.gamesCompleted > 0;
}

// ---------- actions ----------

export const actions = {
  reset() {
    localStorage.removeItem(KEY);
    state = fresh();
    persist();
    listeners.forEach((l) => l());
  },
  setDemoMode(on: boolean) {
    setState((s) => ({ ...s, demoMode: on }));
  },
  saveMe(me: Profile) {
    setState((s) => ({ ...s, me }));
    sync.upsertProfile(me);
  },
  updateMe(patch: Partial<Profile>) {
    setState((s) => (s.me ? { ...s, me: { ...s.me, ...patch } } : s));
    const me = getState().me;
    if (me) sync.upsertProfile(me);
  },
  addRemoteProfiles(list: Profile[]) {
    setState((s) => {
      const ids = new Set(s.profiles.map((p) => p.id));
      return { ...s, profiles: [...s.profiles, ...list.filter((p) => !ids.has(p.id))] };
    });
  },
  /** Returns the new match when the like is mutual. */
  like(profileId: string): Match | null {
    const s = getState();
    if (!s.me || likesLeft(s) <= 0) return null;
    const target = s.profiles.find((p) => p.id === profileId);
    // Demo mode: seeded profiles like you back (the "simulated partner").
    const mutual = !!target?.isSeed && s.demoMode;
    let match: Match | null = null;
    if (mutual && !matchWith(s, profileId)) {
      match = { id: uid("match"), userIds: [s.me.id, profileId], createdAt: Date.now(), gamesCompleted: 0 };
    }
    setState((st) => ({
      ...st,
      likes: [...st.likes, profileId],
      likesUsed: { day: today(), count: (st.likesUsed.day === today() ? st.likesUsed.count : 0) + 1 },
      matches: match ? [match, ...st.matches] : st.matches,
    }));
    sync.like(s.me.id, profileId);
    return match;
  },
  pass(profileId: string) {
    setState((s) => ({ ...s, passes: [...s.passes, profileId] }));
  },
  markMatchSeen(id: string) {
    setState((s) => (s.seenMatchIds.includes(id) ? s : { ...s, seenMatchIds: [...s.seenMatchIds, id] }));
  },
  addMessage(msg: Omit<ChatMessage, "id" | "at"> & { at?: number }) {
    const m: ChatMessage = { id: uid("msg"), at: Date.now(), ...msg };
    setState((s) => ({ ...s, messages: [...s.messages, m] }));
    sync.message(m);
    return m;
  },
  addFact(f: Omit<LearnedFact, "id" | "at">) {
    setState((s) =>
      s.facts.some((x) => x.matchId === f.matchId && x.fact === f.fact)
        ? s
        : { ...s, facts: [...s.facts, { ...f, id: uid("fact"), at: Date.now() }] },
    );
  },
  startGame(matchId: string, gameType: GameType): GameRecord {
    const g: GameRecord = { id: uid("game"), matchId, gameType, startedAt: Date.now(), turns: 0, messages: 0, ratings: {} };
    setState((s) => ({ ...s, games: [...s.games, g] }));
    return g;
  },
  /** Marks a game finished. Only completed (not quit) games count towards unlocking slices. */
  finishGame(id: string, patch: Partial<GameRecord>, completed = true) {
    setState((s) => {
      const g = s.games.find((x) => x.id === id);
      if (!g || g.endedAt) return s;
      const games = s.games.map((x) => (x.id === id ? { ...x, ...patch, endedAt: Date.now() } : x));
      const matches = completed ? s.matches.map((m) => (m.id === g.matchId ? { ...m, gamesCompleted: m.gamesCompleted + 1 } : m)) : s.matches;
      return { ...s, games, matches };
    });
  },
  updateGame(id: string, patch: Partial<GameRecord>) {
    setState((s) => ({ ...s, games: s.games.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    const g = getState().games.find((x) => x.id === id);
    if (g?.endedAt && Object.keys(g.ratings).length === 2) sync.gameSession(g);
  },
  addSlice(sl: Omit<Slice, "id">) {
    const slice = { ...sl, id: uid("slice") };
    setState((s) => ({ ...s, slices: [slice, ...s.slices] }));
    sync.slice(slice);
    return slice;
  },
  block(profileId: string) {
    setState((s) => ({
      ...s,
      blocks: [...new Set([...s.blocks, profileId])],
      matches: s.matches.filter((m) => !m.userIds.includes(profileId)),
    }));
    const me = getState().me;
    if (me) sync.block(me.id, profileId);
  },
  report(targetId: string, reason: string) {
    setState((s) => ({ ...s, reports: [...s.reports, { targetId, reason, at: Date.now() }] }));
    const me = getState().me;
    if (me) sync.report(me.id, targetId, reason);
  },
};
