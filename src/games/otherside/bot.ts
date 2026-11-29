/** Demo partner for The Other Side: follows the hints you send in quick chat. */
import { LEVELS, DOOR_SYMBOL } from "./levels";
import { doorOpen, firstStepTowards, onExit, parsedLevel, type Dir, type OSState, type Pos } from "./logic";

export type BotGoal = "switch" | "exit" | "wait" | "come" | null;

export function parseHint(text: string): BotGoal | undefined {
  const t = text.toLowerCase();
  if (/\b(wait|stop|stay|hold on)\b/.test(t)) return "wait";
  if (/\b(switch|plate|button|hold|press|stand on)\b/.test(t)) return "switch";
  if (/\b(exit|flag|finish|go through|through|go now|now|out)\b/.test(t)) return "exit";
  if (/\b(come|here|follow|over)\b/.test(t)) return "come";
  return undefined;
}

const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;

export function botStep(g: OSState, goal: BotGoal): Dir | null {
  if (!goal || goal === "wait") return null;
  const p = parsedLevel(g.level);
  const c = g.chars[1];
  const partner = g.chars[0];
  if (goal === "exit") return firstStepTowards(g, c, (pos) => onExit(p, pos));
  if (goal === "come") {
    const target = g.pos[partner];
    return firstStepTowards(g, c, (pos) => Math.abs(pos.x - target.x) + Math.abs(pos.y - target.y) <= 1);
  }
  // "switch": hold a real plate whose door is currently closed (or already held by me), nearest first.
  const real = p.plates.filter((pl) => pl.id !== "x");
  const mine = real.find((pl) => same(pl, g.pos[c]));
  if (mine) return null; // already holding one
  const candidates = real.filter((pl) => !doorOpen(p, g, pl.id));
  for (const pl of [...candidates, ...real]) {
    const dir = firstStepTowards(g, c, (pos, s) => same(pos, pl) || s.blocks.some((b) => same(b, pl)));
    if (dir) return dir;
  }
  return null;
}

function rel(from: Pos, to: Pos) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const parts = [];
  if (dx) parts.push(`${Math.abs(dx)} ${dx > 0 ? "right" : "left"}`);
  if (dy) parts.push(`${Math.abs(dy)} ${dy > 0 ? "down" : "up"}`);
  return parts.join(", ") || "right where you are";
}

/** What the bot says at the start of a level, based on what only its view can see. */
export function botIntro(g: OSState): string[] {
  const p = parsedLevel(g.level);
  const view = g.views[1];
  const human = g.pos[g.chars[0]];
  if (view === "scout") {
    return [
      `I can see ${p.plates.length} hidden switch${p.plates.length > 1 ? "es" : ""}! From you: ${p.plates.map((pl) => rel(human, pl)).join(" · ")}.`,
      "No idea what they open though — what does your wiring show? Tell me to hold one or head to the exit.",
    ];
  }
  const wiring = LEVELS[g.level].wiring;
  return [
    `My view shows the wiring: ${Object.entries(wiring)
      .map(([id, w]) => `${DOOR_SYMBOL[id]?.sym ?? "✕"} ${w}`)
      .join(" · ")}`,
    "You can see the switches — tell me if I should hold one!",
  ];
}
