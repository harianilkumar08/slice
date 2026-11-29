import { mulberry, type GameDef, type PlayerIdx } from "../framework";

export const SCENARIOS = [
  "Our disastrous first holiday",
  "The perfect rainy-day date",
  "We open a tiny café",
  "Stuck in a lift for three hours",
  "We adopt a very dramatic cat",
  "Our road trip with no map",
];

export const WORDS = [
  "umbrella", "croissant", "ferry", "accordion", "lighthouse", "goat", "picnic", "karaoke", "map", "thunder",
  "pancake", "secret", "bicycle", "grandma", "volcano", "sandcastle", "jazz", "postcard", "tent", "moonlight",
  "teapot", "llama", "disco", "puddle", "treasure", "noodles", "train", "garden", "glitter", "compass",
  "cake", "museum", "pigeon", "lantern", "waffle", "sunrise", "snorkel", "violin", "candle", "kite",
];

export const MAX_LINES = 8;
export const HAND = 5;
export const REACTIONS = ["❤️", "😂", "😮"] as const;

export interface Line {
  by: PlayerIdx;
  text: string;
  tiles: string[];
  reactions: Record<string, PlayerIdx[]>;
  buildsOn?: number;
}

export interface Twist {
  text: string;
  choices: string[];
  chosen?: string;
  afterLine: number;
}

export interface SState {
  scenario: string | null;
  scenarioOptions: string[];
  lines: Line[];
  turn: PlayerIdx;
  hands: [string[], string[]];
  seed: number;
  drawn: number;
  twists: Twist[];
  phase: "pick" | "write" | "recap" | "done";
  recap: { title: string; recap: string; emoji: string } | null;
}

export type SAction =
  | { type: "pickScenario"; scenario: string }
  | { type: "addLine"; text: string; buildsOn?: number }
  | { type: "react"; line: number; emoji: string }
  | { type: "twist"; text: string; choices: string[] }
  | { type: "chooseTwist"; choice: string }
  | { type: "wrapUp" }
  | { type: "recap"; title: string; recap: string; emoji: string };

function draw(seed: number, from: number, n: number, exclude: string[]): { tiles: string[]; drawn: number } {
  const out: string[] = [];
  let i = from;
  while (out.length < n && i < from + 400) {
    const w = WORDS[Math.floor(mulberry(seed + i)() * WORDS.length)];
    i++;
    if (!out.includes(w) && !exclude.includes(w)) out.push(w);
  }
  return { tiles: out, drawn: i };
}

/** Which of the hand's tiles appear in the line (forgiving: case-insensitive, plural-friendly). */
export function tilesUsed(text: string, hand: string[]): string[] {
  const t = text.toLowerCase();
  return hand.filter((w) => t.includes(w.toLowerCase()));
}

export const storyDef: GameDef<SState, SAction> = {
  init: () => {
    const seed = Math.floor(Math.random() * 1e9);
    const a = draw(seed, 0, HAND, []);
    const b = draw(seed, a.drawn, HAND, a.tiles);
    const r = mulberry(seed);
    const scenarioOptions = [...SCENARIOS].sort(() => r() - 0.5).slice(0, 3);
    return { scenario: null, scenarioOptions, lines: [], turn: 0, hands: [a.tiles, b.tiles], seed, drawn: b.drawn, twists: [], phase: "pick", recap: null };
  },
  reduce(g, a, by) {
    switch (a.type) {
      case "pickScenario":
        if (g.phase !== "pick") return { game: g };
        return { game: { ...g, scenario: a.scenario, phase: "write", turn: by } };
      case "addLine": {
        if (g.phase !== "write" || by !== g.turn) return { game: g };
        const used = tilesUsed(a.text, g.hands[by]);
        if (!used.length) return { game: g };
        const keep = g.hands[by].filter((w) => !used.includes(w));
        const refill = draw(g.seed, g.drawn, HAND - keep.length, [...keep, ...g.hands[1 - by]]);
        const hands: [string[], string[]] = [...g.hands];
        hands[by] = [...keep, ...refill.tiles];
        const lines = [...g.lines, { by, text: a.text, tiles: used, reactions: {}, buildsOn: a.buildsOn }];
        const phase = lines.length >= MAX_LINES ? "recap" : "write";
        return { game: { ...g, lines, hands, drawn: refill.drawn, turn: (1 - by) as PlayerIdx, phase }, turn: true };
      }
      case "react": {
        const lines = g.lines.map((l, i) => {
          if (i !== a.line || l.by === by) return l;
          const who = l.reactions[a.emoji] ?? [];
          return { ...l, reactions: { ...l.reactions, [a.emoji]: who.includes(by) ? who.filter((x) => x !== by) : [...who, by] } };
        });
        return { game: { ...g, lines } };
      }
      case "twist":
        if (g.twists.some((t) => t.afterLine === g.lines.length)) return { game: g };
        return { game: { ...g, twists: [...g.twists, { text: a.text, choices: a.choices.slice(0, 2), afterLine: g.lines.length }] } };
      case "chooseTwist": {
        const twists = g.twists.map((t, i) => (i === g.twists.length - 1 && !t.chosen ? { ...t, chosen: a.choice } : t));
        return { game: { ...g, twists } };
      }
      case "wrapUp":
        if (g.phase !== "write" || g.lines.length < 2) return { game: g };
        return { game: { ...g, phase: "recap" } };
      case "recap":
        if (g.phase !== "recap") return { game: g };
        return { game: { ...g, phase: "done", recap: { title: a.title, recap: a.recap, emoji: a.emoji } }, done: true };
    }
  },
};
