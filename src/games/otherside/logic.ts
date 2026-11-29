import type { GameDef, PlayerIdx } from "../framework";
import { LEVELS, type LevelDef } from "./levels";

export type Char = "ember" | "ripple";
export type View = "scout" | "keymaster";
export type Dir = "up" | "down" | "left" | "right";
export interface Pos {
  x: number;
  y: number;
}

export interface Parsed {
  w: number;
  h: number;
  terrain: string[][]; // '#', '.', '~', '^', 'E'
  plates: (Pos & { id: string })[];
  doors: (Pos & { id: string })[];
  blocks: Pos[];
  starts: Record<Char, Pos>;
}

export function parseLevel(def: LevelDef): Parsed {
  const terrain: string[][] = [];
  const plates: Parsed["plates"] = [];
  const doors: Parsed["doors"] = [];
  const blocks: Pos[] = [];
  const starts = { ember: { x: 0, y: 0 }, ripple: { x: 0, y: 0 } };
  def.grid.forEach((row, y) => {
    terrain.push(
      [...row].map((c, x) => {
        if (c === "1") starts.ember = { x, y };
        else if (c === "2") starts.ripple = { x, y };
        else if (c === "o") blocks.push({ x, y });
        else if (/[a-z]/.test(c)) plates.push({ x, y, id: c });
        else if (/[A-Z]/.test(c) && c !== "E") doors.push({ x, y, id: c.toLowerCase() });
        else return c;
        return ".";
      }),
    );
  });
  return { w: def.grid[0].length, h: def.grid.length, terrain, plates, doors, blocks, starts };
}

const PARSED = LEVELS.map(parseLevel);
export const parsedLevel = (i: number) => PARSED[i];

export interface OSState {
  level: number;
  /** Position per character. */
  pos: Record<Char, Pos>;
  blocks: Pos[];
  /** Which character / view each player has this level (swaps every level). */
  chars: [Char, Char];
  views: [View, View];
  moves: [number, number];
  levelsDone: number;
  finished: boolean;
  justCompleted: number | null;
}

export type OSAction = { type: "move"; dir: Dir } | { type: "reset" } | { type: "ack" };

export function rolesFor(level: number): { chars: [Char, Char]; views: [View, View] } {
  return level % 2 === 0
    ? { chars: ["ember", "ripple"], views: ["scout", "keymaster"] }
    : { chars: ["ripple", "ember"], views: ["keymaster", "scout"] };
}

export function levelState(level: number, prev?: OSState): OSState {
  const p = PARSED[level];
  return {
    level,
    pos: { ember: { ...p.starts.ember }, ripple: { ...p.starts.ripple } },
    blocks: p.blocks.map((b) => ({ ...b })),
    ...rolesFor(level),
    moves: prev?.moves ?? [0, 0],
    levelsDone: prev?.levelsDone ?? 0,
    finished: false,
    justCompleted: prev?.justCompleted ?? null,
  };
}

const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
const DELTA: Record<Dir, Pos> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export function doorOpen(p: Parsed, s: Pick<OSState, "pos" | "blocks">, id: string, at?: Pos): boolean {
  if (at && (same(s.pos.ember, at) || same(s.pos.ripple, at))) return true; // can't close on someone
  return p.plates.some((pl) => pl.id === id && (same(pl, s.pos.ember) || same(pl, s.pos.ripple) || s.blocks.some((b) => same(b, pl))));
}

function passable(p: Parsed, s: Pick<OSState, "pos" | "blocks">, c: Char, t: Pos, forBlock = false): boolean {
  if (t.x < 0 || t.y < 0 || t.x >= p.w || t.y >= p.h) return false;
  const tile = p.terrain[t.y][t.x];
  if (tile === "#") return false;
  const door = p.doors.find((d) => same(d, t));
  if (door) {
    if (forBlock) return false;
    if (!doorOpen(p, s, door.id, t)) return false;
  }
  if (forBlock) {
    if (tile === "~" || tile === "^") return false;
    if (s.blocks.some((b) => same(b, t))) return false;
    if (same(s.pos.ember, t) || same(s.pos.ripple, t)) return false;
    return true;
  }
  if (tile === "~" && c !== "ripple") return false;
  if (tile === "^" && c !== "ember") return false;
  return true;
}

/** Apply one step for character c. Returns null if the move isn't possible. */
export function step(p: Parsed, s: Pick<OSState, "pos" | "blocks">, c: Char, dir: Dir): Pick<OSState, "pos" | "blocks"> | null {
  const d = DELTA[dir];
  const t = { x: s.pos[c].x + d.x, y: s.pos[c].y + d.y };
  const bi = s.blocks.findIndex((b) => same(b, t));
  if (bi >= 0) {
    if (c !== "ember") return null;
    const beyond = { x: t.x + d.x, y: t.y + d.y };
    if (!passable(p, s, c, beyond, true)) return null;
    const blocks = s.blocks.map((b, i) => (i === bi ? beyond : b));
    return { pos: { ...s.pos, [c]: t }, blocks };
  }
  if (!passable(p, s, c, t)) return null;
  return { pos: { ...s.pos, [c]: t }, blocks: s.blocks };
}

export function onExit(p: Parsed, pos: Pos) {
  return p.terrain[pos.y][pos.x] === "E";
}

export const otherSideDef: GameDef<OSState, OSAction> = {
  init: () => levelState(0),
  reduce(g, a, by: PlayerIdx) {
    if (a.type === "ack") return { game: { ...g, justCompleted: null } };
    if (a.type === "reset") return { game: { ...levelState(g.level, g), justCompleted: null } };
    if (g.finished) return { game: g };
    const p = PARSED[g.level];
    const c = g.chars[by];
    const next = step(p, g, c, a.dir);
    if (!next) return { game: g };
    const moves: [number, number] = [...g.moves];
    moves[by] += 1;
    let game: OSState = { ...g, ...next, moves };
    if (onExit(p, game.pos.ember) && onExit(p, game.pos.ripple)) {
      const done = game.levelsDone + 1;
      if (g.level + 1 >= LEVELS.length) {
        game = { ...game, levelsDone: done, finished: true, justCompleted: g.level };
        return { game, turn: true, done: true };
      }
      game = { ...levelState(g.level + 1, { ...game, levelsDone: done }), justCompleted: g.level };
      return { game, turn: true };
    }
    return { game, turn: false };
  },
};

// ---------- search (bot pathing + level verification) ----------

const key = (s: Pick<OSState, "pos" | "blocks">) =>
  `${s.pos.ember.x},${s.pos.ember.y}|${s.pos.ripple.x},${s.pos.ripple.y}|${s.blocks
    .map((b) => `${b.x},${b.y}`)
    .sort()
    .join(";")}`;

const DIRS: Dir[] = ["up", "down", "left", "right"];

/** Full cooperative BFS: minimum total steps to finish a level, or -1. */
export function solveLevel(levelIdx: number, maxStates = 400_000): number {
  const p = PARSED[levelIdx];
  const start = { pos: { ember: p.starts.ember, ripple: p.starts.ripple }, blocks: p.blocks };
  const seen = new Set([key(start)]);
  let frontier = [start];
  let depth = 0;
  while (frontier.length && seen.size < maxStates) {
    const next: typeof frontier = [];
    for (const s of frontier) {
      if (onExit(p, s.pos.ember) && onExit(p, s.pos.ripple)) return depth;
      for (const c of ["ember", "ripple"] as Char[])
        for (const d of DIRS) {
          const n = step(p, s, c, d);
          if (!n) continue;
          const k = key(n);
          if (seen.has(k)) continue;
          seen.add(k);
          next.push(n);
        }
    }
    frontier = next;
    depth++;
  }
  return -1;
}

/** Single-character BFS with the partner frozen in place. Returns the first step, or null. */
export function firstStepTowards(g: OSState, c: Char, goal: (pos: Pos, s: Pick<OSState, "pos" | "blocks">) => boolean): Dir | null {
  const p = PARSED[g.level];
  const start = { pos: g.pos, blocks: g.blocks };
  if (goal(start.pos[c], start)) return null;
  const seen = new Set([key(start)]);
  let frontier: { s: Pick<OSState, "pos" | "blocks">; first: Dir | null }[] = [{ s: start, first: null }];
  for (let depth = 0; depth < 80 && frontier.length; depth++) {
    const next: typeof frontier = [];
    for (const { s, first } of frontier) {
      for (const d of DIRS) {
        const n = step(p, s, c, d);
        if (!n) continue;
        const k = key(n);
        if (seen.has(k)) continue;
        seen.add(k);
        const f = first ?? d;
        if (goal(n.pos[c], n)) return f;
        next.push({ s: n, first: f });
      }
    }
    frontier = next;
  }
  return null;
}
