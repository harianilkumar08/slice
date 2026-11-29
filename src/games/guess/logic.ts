import type { GameDef, PlayerIdx } from "../framework";

export type Depth = "interests" | "lifestyle" | "values" | "relationship";
export const DEPTHS: Depth[] = ["interests", "lifestyle", "values", "relationship"];
export const DEPTH_LABEL: Record<Depth, string> = { interests: "Interests", lifestyle: "Lifestyle", values: "Values", relationship: "Relationships" };

export interface GQ {
  question: string;
  options: string[];
  depth: Depth;
}

export interface Half {
  answerer: PlayerIdx;
  answer?: string;
  answerIdx?: number; // -1 = wrote their own
  guessIdx?: number;
  correct?: boolean;
  followUp?: string;
  asked?: boolean;
}

export interface GState {
  round: number;
  half: 0 | 1;
  phase: "loading" | "answer" | "guess" | "reveal" | "done";
  q: GQ | null;
  current: Half;
  history: { q: GQ; halves: Half[] }[];
  scores: [number, number];
}

export type GAction =
  | { type: "setQuestion"; q: GQ }
  | { type: "answer"; idx: number; text: string }
  | { type: "guess"; idx: number }
  | { type: "followUp"; text: string }
  | { type: "asked" }
  | { type: "next" };

export const ROUNDS = 4;

export const BANK: Record<Depth, Omit<GQ, "depth">[]> = {
  interests: [
    { question: "Ideal Sunday morning?", options: ["🥐 Market & pastries", "🛌 Lie-in, no alarm", "🏃 Long run or swim", "☕ Café with a book"] },
    { question: "Go-to comfort film genre?", options: ["😂 Silly comedy", "🚀 Sci-fi epic", "🔪 Cosy murder mystery", "🎶 Musicals, loudly"] },
    { question: "A perfect holiday looks like…", options: ["🏖 Beach and nothing", "🏙 New city, all the food", "🥾 Mountains & trails", "🏡 Cottage, fire, games"] },
  ],
  lifestyle: [
    { question: "Your weeknight dinner reality?", options: ["🍝 Cook from scratch", "🥡 Takeaway, no shame", "🥣 Cereal counts", "👯 Out with friends"] },
    { question: "How do you recharge after a long week?", options: ["📵 Phone off, alone", "🍻 Pub with friends", "🧘 Gym or yoga", "🎮 Games or a series"] },
    { question: "Your phone's screen-time is…", options: ["🙈 Don't ask", "😌 Pretty balanced", "📚 Mostly reading", "🎧 Podcasts all day"] },
  ],
  values: [
    { question: "What matters most in a friendship?", options: ["🤝 Loyalty", "😂 Making each other laugh", "🗣 Honesty, even if hard", "🌱 Growing together"] },
    { question: "A small thing that makes a day good?", options: ["🌞 Sunlight", "📞 A call with family", "✅ Ticking off my list", "🎁 A surprise"] },
    { question: "Money is mostly for…", options: ["✈️ Experiences", "🏠 Security", "🎁 Treating people", "📈 Building a future"] },
  ],
  relationship: [
    { question: "Best way to say sorry?", options: ["🗣 Talk it through", "🫖 Make them a tea", "✉️ A thoughtful note", "🤗 A long hug"] },
    { question: "Ideal amount of together-time?", options: ["🧲 Most evenings", "⚖️ A few nights a week", "🌿 Lots of independence", "🎲 Depends on the week"] },
    { question: "A green flag on a first date?", options: ["👂 Asks follow-ups", "😄 Laughs easily", "🙏 Kind to staff", "⏰ Shows up on time"] },
  ],
};

export function fallbackQuestion(round: number, avoid: string[]): GQ {
  const depth = DEPTHS[Math.min(round, DEPTHS.length - 1)];
  const pool = BANK[depth].filter((q) => !avoid.includes(q.question));
  const pick = (pool.length ? pool : BANK[depth])[Math.floor(Math.random() * (pool.length || BANK[depth].length))];
  return { ...pick, depth };
}

export const answererFor = (round: number, half: 0 | 1): PlayerIdx => ((round + half) % 2) as PlayerIdx;

export const guessDef: GameDef<GState, GAction> = {
  init: () => ({ round: 0, half: 0, phase: "loading", q: null, current: { answerer: 0 }, history: [], scores: [0, 0] }),
  reduce(g, a, by) {
    switch (a.type) {
      case "setQuestion":
        if (g.phase !== "loading") return { game: g };
        return { game: { ...g, q: a.q, phase: "answer", current: { answerer: answererFor(g.round, 0) } } };
      case "answer":
        if (g.phase !== "answer" || by !== g.current.answerer) return { game: g };
        return { game: { ...g, phase: "guess", current: { ...g.current, answer: a.text, answerIdx: a.idx } }, turn: true };
      case "guess": {
        if (g.phase !== "guess" || by === g.current.answerer) return { game: g };
        const correct = g.current.answerIdx === a.idx;
        const scores: [number, number] = [...g.scores];
        if (correct) scores[by] += 1;
        return { game: { ...g, phase: "reveal", scores, current: { ...g.current, guessIdx: a.idx, correct } }, turn: true };
      }
      case "followUp":
        return { game: { ...g, current: { ...g.current, followUp: a.text } } };
      case "asked":
        return { game: { ...g, current: { ...g.current, asked: true } } };
      case "next": {
        if (g.phase !== "reveal" || !g.q) return { game: g };
        const roundHist = g.history.find((h) => h.q.question === g.q!.question);
        const history = roundHist
          ? g.history.map((h) => (h === roundHist ? { ...h, halves: [...h.halves, g.current] } : h))
          : [...g.history, { q: g.q, halves: [g.current] }];
        if (g.half === 0) {
          return { game: { ...g, history, half: 1, phase: "answer", current: { answerer: answererFor(g.round, 1) } } };
        }
        const round = g.round + 1;
        if (round >= ROUNDS) return { game: { ...g, history, round, phase: "done" }, done: true };
        return { game: { ...g, history, round, half: 0, phase: "loading", q: null, current: { answerer: answererFor(round, 0) } } };
      }
    }
  },
};
