/**
 * Shared two-player session framework.
 * Host-authoritative: the host (or the solo player with a bot partner) applies every
 * action and broadcasts the full state; a guest only sends intents.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createTransport, type Transport, type WireMsg } from "../lib/transport";

export type PlayerIdx = 0 | 1;
export const GAME_CAP_MS = 5 * 60_000;

export interface ChatLine {
  by: PlayerIdx | "system";
  text: string;
  at: number;
}

export interface Meta {
  startedAt: number | null;
  names: [string, string];
  chat: ChatLine[];
  turns: number;
  ended: boolean;
  endReason?: "complete" | "time" | "quit";
  ratings: [number | null, number | null];
}

export interface Session<G> {
  meta: Meta;
  game: G;
}

export interface GameDef<G, A> {
  init(names: [string, string]): G;
  /** Pure-ish reducer (only ever run on the host). */
  reduce(game: G, action: A, by: PlayerIdx): { game: G; turn?: boolean; done?: boolean };
}

type MetaAction =
  | { type: "chat"; text: string }
  | { type: "system"; text: string }
  | { type: "end"; reason: Meta["endReason"] }
  | { type: "rate"; value: number };

type Envelope<A> = { by: PlayerIdx; game?: A; meta?: MetaAction };

export type Mode = "bot" | "host" | "guest";

export function applyEnvelope<G, A>(def: GameDef<G, A>, s: Session<G>, env: Envelope<A>): Session<G> {
  const meta = { ...s.meta };
  if (env.meta) {
    const m = env.meta;
    if (m.type === "chat") meta.chat = [...meta.chat, { by: env.by, text: m.text, at: Date.now() }];
    if (m.type === "system") meta.chat = [...meta.chat, { by: "system", text: m.text, at: Date.now() }];
    if (m.type === "end" && !meta.ended) {
      meta.ended = true;
      meta.endReason = m.reason;
    }
    if (m.type === "rate") {
      const r: [number | null, number | null] = [...meta.ratings];
      r[env.by] = m.value;
      meta.ratings = r;
    }
    return { ...s, meta };
  }
  if (env.game !== undefined && !meta.ended) {
    const res = def.reduce(s.game, env.game, env.by);
    if (res.turn) meta.turns += 1;
    if (res.done) {
      meta.ended = true;
      meta.endReason = "complete";
    }
    return { meta, game: res.game };
  }
  return s;
}

export interface SessionApi<G, A> {
  session: Session<G> | null;
  me: PlayerIdx;
  mode: Mode;
  connected: boolean;
  transportKind?: Transport["kind"];
  dispatch(a: A): void;
  botDispatch(a: A): void;
  chat(text: string, by?: PlayerIdx): void;
  system(text: string): void;
  end(reason: Meta["endReason"]): void;
  rate(value: number, by?: PlayerIdx): void;
}

export function useGameSession<G, A>(
  def: GameDef<G, A>,
  opts: { mode: Mode; room?: string; myName: string; partnerName: string },
): SessionApi<G, A> {
  const { mode, room, myName, partnerName } = opts;
  const me: PlayerIdx = mode === "guest" ? 1 : 0;
  const [session, setSession] = useState<Session<G> | null>(() => {
    if (mode === "guest") return null;
    const names: [string, string] = [myName, mode === "bot" ? partnerName : "Waiting…"];
    return {
      meta: { startedAt: mode === "bot" ? Date.now() : null, names, chat: [], turns: 0, ended: false, ratings: [null, null] },
      game: def.init(names),
    };
  });
  const ref = useRef(session);
  const transport = useRef<Transport | null>(null);
  const [connected, setConnected] = useState(mode === "bot");

  const commit = useCallback((next: Session<G>) => {
    ref.current = next;
    setSession(next);
    if (transport.current && mode === "host") transport.current.send({ t: "state", state: next, peer: transport.current.peerId });
  }, [mode]);

  const apply = useCallback(
    (env: Envelope<A>) => {
      if (mode === "guest") {
        transport.current?.send({ t: "action", action: env, peer: transport.current.peerId });
        return;
      }
      if (!ref.current) return;
      commit(applyEnvelope(def, ref.current, env));
    },
    [mode, def, commit],
  );

  // Wire up the transport for host/guest modes.
  useEffect(() => {
    if (mode === "bot" || !room) return;
    const t = createTransport(room);
    transport.current = t;
    let helloTimer: ReturnType<typeof setInterval> | undefined;
    const off = t.onMessage((msg: WireMsg) => {
      if (mode === "host") {
        if (msg.t === "hello" && ref.current) {
          const names: [string, string] = [ref.current.meta.names[0], msg.name];
          const next: Session<G> = {
            meta: { ...ref.current.meta, names, startedAt: ref.current.meta.startedAt ?? Date.now() },
            game: ref.current.meta.startedAt ? ref.current.game : def.init(names),
          };
          setConnected(true);
          commit(next);
        }
        if (msg.t === "action" && ref.current) commit(applyEnvelope(def, ref.current, msg.action as Envelope<A>));
        if (msg.t === "bye") setConnected(false);
      } else {
        if (msg.t === "state") {
          ref.current = msg.state as Session<G>;
          setSession(msg.state as Session<G>);
          setConnected(true);
          if (helloTimer) {
            clearInterval(helloTimer);
            helloTimer = undefined;
          }
        }
        if (msg.t === "bye") setConnected(false);
      }
    });
    if (mode === "guest") {
      const hello = () => t.send({ t: "hello", name: myName, peer: t.peerId });
      hello();
      helloTimer = setInterval(hello, 1000);
    }
    const bye = () => t.send({ t: "bye", peer: t.peerId });
    window.addEventListener("beforeunload", bye);
    return () => {
      bye();
      window.removeEventListener("beforeunload", bye);
      if (helloTimer) clearInterval(helloTimer);
      off();
      t.close();
      transport.current = null;
    };
  }, [mode, room, myName, def, commit]);

  // 5-minute cap, enforced by whoever owns the state.
  useEffect(() => {
    if (mode === "guest") return;
    const id = setInterval(() => {
      const s = ref.current;
      if (s?.meta.startedAt && !s.meta.ended && Date.now() - s.meta.startedAt >= GAME_CAP_MS) apply({ by: 0, meta: { type: "end", reason: "time" } });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, apply]);

  const kind = transport.current?.kind;
  return useMemo(
    () => ({
      session,
      me,
      mode,
      connected,
      transportKind: kind,
      dispatch: (a: A) => apply({ by: me, game: a }),
      botDispatch: (a: A) => apply({ by: 1, game: a }),
      chat: (text: string, by: PlayerIdx = me) => apply({ by, meta: { type: "chat", text } }),
      system: (text: string) => apply({ by: me, meta: { type: "system", text } }),
      end: (reason: Meta["endReason"]) => apply({ by: me, meta: { type: "end", reason } }),
      rate: (value: number, by: PlayerIdx = me) => apply({ by, meta: { type: "rate", value } }),
    }),
    [session, me, mode, connected, kind, apply],
  );
}

/** Small deterministic RNG for draws stored in game state. */
export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
