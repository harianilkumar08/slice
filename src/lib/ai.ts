/**
 * Client for the server-side Claude route. Every call has a cache and a static
 * fallback, so the demo never breaks when the API (or the network) is unavailable.
 */
import type { SliceSlot } from "./types";

const CACHE_KEY = "slice:ai-cache";
let memo: Record<string, unknown> = {};
try {
  memo = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? "{}");
} catch {
  memo = {};
}

let aiDown = false; // after one hard failure, stop waiting on timeouts for the rest of the session

async function call<T>(feature: string, body: unknown, fallback: () => T, opts: { cache?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const key = `${feature}:${JSON.stringify(body)}`;
  if (opts.cache !== false && key in memo) return memo[key] as T;
  if (aiDown) return fallback();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 9000);
  try {
    const res = await fetch(`/api/ai/${feature}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (res.status === 503 || res.status === 404) aiDown = true;
    if (!res.ok) return fallback();
    const json = (await res.json()) as T;
    if (opts.cache !== false) {
      memo[key] = json;
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(memo));
      } catch {
        /* quota */
      }
    }
    return json;
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}

export async function aiStatus(): Promise<{ ai: boolean; model?: string }> {
  try {
    const r = await fetch("/api/health");
    if (!r.ok) return { ai: false };
    return await r.json();
  } catch {
    return { ai: false };
  }
}

const pick = <T,>(arr: readonly T[], seed = Math.random()) => arr[Math.floor(seed * arr.length) % arr.length];

// ---------- features ----------

export function explainCompat(body: { me: object; them: object; name: string; scores: Record<string, number> }, pills: string[]) {
  return call("compat", body, () => ({
    summary:
      body.scores.overall >= 80
        ? `You and ${body.name} share a similar daily rhythm and want similar things.`
        : body.scores.overall >= 65
          ? `You and ${body.name} line up on a few things that matter, with room to surprise each other.`
          : `You and ${body.name} live quite differently, which could make for good conversation.`,
    pills,
  }));
}

export function guessFollowup(question: string, answer: string, answerer: string, guessedRight: boolean) {
  return call("guessFollowup", { question, answer, answerer, guessedRight }, () => ({
    prompt: pick([
      `Ask ${answerer} why they picked "${answer.replace(/^\p{Extended_Pictographic}\s*/u, "")}".`,
      `Ask ${answerer} when that last happened.`,
      `Ask ${answerer} what that says about their perfect week.`,
      `Ask ${answerer} if it's always been that way.`,
    ], question.length / 40),
  }));
}

export function guessQuestion(depth: string, avoid: string[], fallback: () => { question: string; options: string[] }) {
  return call("guessQuestion", { depth, avoid }, fallback, { cache: false, timeoutMs: 6000 });
}

export function botReply(persona: string, question: string, context: string) {
  return call("botReply", { persona, question, context }, () => ({
    reply: pick([
      "Honestly? It just feels like me. I've been that way since uni.",
      "Ha, good question. It's the one bit of the week I protect no matter what.",
      "It started as a habit and turned into a whole personality, oops.",
      "Mostly because it makes me feel calm. What about you?",
    ]),
  }), { cache: false });
}

const TWISTS = [
  { twist: "Suddenly, a goat appears wearing a tiny backpack.", choices: ["Adopt the goat", "Follow it somewhere"] },
  { twist: "Suddenly, the power goes out across the whole street.", choices: ["Light candles", "Go knock on doors"] },
  { twist: "Suddenly, a stranger hands you a mysterious map.", choices: ["Follow the map", "Frame it instead"] },
  { twist: "Suddenly, it starts snowing — in the middle of July.", choices: ["Build a snow-café", "Run for cover"] },
  { twist: "Suddenly, your grandmother calls to say she's on her way.", choices: ["Panic-tidy everything", "Set a third plate"] },
  { twist: "Suddenly, a pigeon steals the most important item.", choices: ["Chase the pigeon", "Negotiate with it"] },
];

export function twistCard(scenario: string, lines: string[]) {
  return call("twist", { scenario, lines }, () => pick(TWISTS, (lines.length * 0.37) % 1), { cache: false });
}

export function botStoryLine(scenario: string, lines: string[], tiles: string[], twist?: string) {
  return call(
    "storyLine",
    { scenario, lines, tiles, twist },
    () => {
      const t = tiles.slice(0, 2);
      const templates = [
        `Then we found a ${t[0]} and decided it was a sign.`,
        `I said the ${t[0]} was fine, which was a lie, and we laughed until it rained.`,
        `So obviously we grabbed the ${t[0]} and the ${t[1] ?? t[0]} and made a plan.`,
        `Nobody expected the ${t[0]}, least of all us.`,
        `We agreed: no more ${t[0]}, ever — until about ten minutes later.`,
      ];
      return { line: pick(templates, (lines.length * 0.29) % 1), usedTiles: t };
    },
    { cache: false },
  );
}

export function storyRecap(scenario: string, lines: { by: string; text: string }[]) {
  return call("storyRecap", { scenario, lines }, () => ({
    title: scenario.replace(/^(The|Our|We)\s/i, "").replace(/^./, (c) => c.toUpperCase()),
    recap: `${[...new Set(lines.map((l) => l.by))].join(" and ")} wrote ${lines.length} lines of pure chaos and charm. It started with "${lines[0]?.text.slice(0, 60) ?? "…"}" and somehow ended happily.`,
    emoji: "📖✨🧡",
  }));
}

const NUDGES: Record<string, { title: string; pitch: string }> = {
  coffee: { title: "Flat whites & a market wander", pitch: "Grab a coffee and loop a weekend market — easy to chat, easy to leave." },
  climbing: { title: "Bouldering taster + chips", pitch: "A beginner session at a climbing wall, then chips. Low stakes, high fives." },
  cooking: { title: "Street-food lunch crawl", pitch: "Split three dishes from three stalls and rank them together." },
  music: { title: "Record shop dig", pitch: "Pick a record for each other in under 10 minutes, then grab a drink." },
  books: { title: "Bookshop swap", pitch: "Meet at a bookshop, each pick a book for the other, then coffee next door." },
  default: { title: "A walk and a coffee", pitch: "A 45-minute walk somewhere green with a coffee — no pressure, just talking." },
};

export function irlNudge(body: { city: string; shared: string[]; learned: string[]; game: string; winner?: string }, partner: string) {
  return call("nudge", body, () => {
    const all = [...body.shared, ...body.learned].join(" ").toLowerCase();
    const key = Object.keys(NUDGES).find((k) => all.includes(k)) ?? "default";
    const n = NUDGES[key];
    const lead = body.winner ? `${body.winner} won, so ${body.winner} picks the spot! ` : "";
    return {
      title: n.title,
      pitch: `${lead}${n.pitch}`,
      invite: `That was fun! Fancy ${n.title.toLowerCase()} in ${body.city} this week, ${partner}? No pressure.`,
    };
  });
}

const SLICE_PROMPTS: Record<SliceSlot, string[]> = {
  morning: ["Show us your first five minutes, as they are.", "What's in your mug (or not) right now?", "Morning light, unfiltered. Go."],
  midday: ["Where are you eating lunch today?", "Five seconds of your midday, no tidying.", "What does your desk (or bench) look like now?"],
  evening: ["What does winding down look like tonight?", "Show us the view from your evening.", "Five seconds of your real evening."],
};

export function slicePrompt(slot: SliceSlot, name: string) {
  return call("slicePrompt", { slot, name }, () => ({ prompt: pick(SLICE_PROMPTS[slot], new Date().getDate() / 31) }));
}

// ---------- moderation ----------

const BLOCKLIST = [
  /\b(send|show) (me )?(nudes?|pics? of (your|ur) body)\b/i,
  /\bnudes?\b/i,
  /\b(sexy|hot) body\b/i,
  /\bk[i1]ll (yo)?u(rself)?\b/i,
  /\bkys\b/i,
  /\b(ugly|fat|stupid) (bitch|cow|idiot)\b/i,
  /\bwhat'?s your (exact )?address\b/i,
  /\bslut|whore\b/i,
];

export function localModerate(text: string): { allowed: boolean; reason: string } {
  if (BLOCKLIST.some((r) => r.test(text))) {
    return { allowed: false, reason: "That message might make someone uncomfortable. Keep it kind and curious 🧡" };
  }
  return { allowed: true, reason: "" };
}

/** Fast local check first, then Claude (falls back to local-only if the API is down). */
export async function moderate(text: string): Promise<{ allowed: boolean; reason: string }> {
  const local = localModerate(text);
  if (!local.allowed) return local;
  if (text.trim().length < 4) return local;
  return call("moderate", { text: text.slice(0, 1000) }, () => local, { timeoutMs: 4000 });
}
