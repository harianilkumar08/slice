import type { SliceSlot } from "./types";

export const SLOTS: SliceSlot[] = ["morning", "midday", "evening"];
const RANGES: Record<SliceSlot, [number, number]> = { morning: [7, 10], midday: [12, 14.5], evening: [18, 21] };
export const WINDOW_MIN = 10;
const OVERRIDE_KEY = "slice:window-override";

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** A random-but-stable opening time for each slot, per user per day. */
export function windowStart(slot: SliceSlot, day: Date, userId: string): number {
  const [a, b] = RANGES[slot];
  const frac = (hash(`${userId}-${day.toDateString()}-${slot}`) % 1000) / 1000;
  const hours = a + frac * (b - a);
  const d = new Date(day);
  d.setHours(Math.floor(hours), Math.round((hours % 1) * 60), 0, 0);
  return d.getTime();
}

export function slotNow(d = new Date()): SliceSlot {
  const h = d.getHours();
  return h < 12 ? "morning" : h < 17 ? "midday" : "evening";
}

export function getOverride(): { slot: SliceSlot; start: number } | null {
  try {
    const o = JSON.parse(localStorage.getItem(OVERRIDE_KEY) ?? "null");
    if (o && Date.now() - o.start < WINDOW_MIN * 60_000) return o;
  } catch {
    /* ignore */
  }
  return null;
}

export function openWindowNow() {
  const o = { slot: slotNow(), start: Date.now() };
  localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o));
  return o;
}

export function clearOverride() {
  localStorage.removeItem(OVERRIDE_KEY);
}

export interface WindowStatus {
  slot: SliceSlot;
  start: number;
  state: "open" | "late" | "upcoming";
  minutesLeft: number;
}

/** What the "daily slice" card should show right now. */
export function currentWindow(userId: string, postedToday: SliceSlot[], now = Date.now()): WindowStatus | null {
  const o = getOverride();
  if (o && !postedToday.includes(o.slot)) return { slot: o.slot, start: o.start, state: "open", minutesLeft: Math.ceil((o.start + WINDOW_MIN * 60_000 - now) / 60_000) };
  const day = new Date(now);
  for (const slot of SLOTS) {
    if (postedToday.includes(slot)) continue;
    const start = windowStart(slot, day, userId);
    const end = start + WINDOW_MIN * 60_000;
    const slotEnd = new Date(day).setHours(Math.ceil(RANGES[slot][1]) + 2, 0, 0, 0);
    if (now < start) return { slot, start, state: "upcoming", minutesLeft: Math.ceil((start - now) / 60_000) };
    if (now < end) return { slot, start, state: "open", minutesLeft: Math.ceil((end - now) / 60_000) };
    if (now < slotEnd) return { slot, start, state: "late", minutesLeft: 0 };
  }
  return null;
}
