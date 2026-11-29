import { z } from "zod";

/**
 * One entry per AI feature: a system prompt, an output schema, and a function that
 * turns the (validated) client payload into the user message.
 * Shared guardrail: never infer personality types or relationship labels.
 */
const GUARDRAIL =
  "Never assign personality types, attachment styles, or relationship labels, and never predict long-term compatibility from games. Only reflect what people explicitly said. Keep it warm, inclusive, playful and non-sexual. British-neutral English.";

export const FEATURES = {
  compat: {
    system: `You write the short explanation on a dating-app profile card. The numeric compatibility score is computed elsewhere; you only explain it in words, based on the two quiz profiles. ${GUARDRAIL}`,
    schema: z.object({
      summary: z.string().describe("One warm sentence, max 22 words, addressed to the viewer as 'you'."),
      pills: z.array(z.string()).describe("2-3 short phrases that complete 'You both…', lowercase, max 6 words each."),
    }),
    input: z.object({ me: z.record(z.string(), z.unknown()), them: z.record(z.string(), z.unknown()), name: z.string(), scores: z.record(z.string(), z.number()) }),
    user: (i: { me: unknown; them: unknown; name: string; scores: unknown }) =>
      `Viewer quiz: ${JSON.stringify(i.me)}\n${i.name}'s quiz: ${JSON.stringify(i.them)}\nScores (0-100): ${JSON.stringify(i.scores)}\nSliders are 0-100 from left pole to right pole.`,
  },
  guessQuestion: {
    system: `You write one question for "Guess My Life", a getting-to-know-you guessing game for two people who just matched. Each player answers privately and the other guesses. Provide exactly 4 short, distinct, concrete answer options. ${GUARDRAIL}`,
    schema: z.object({
      question: z.string().describe("Max 10 words."),
      options: z.array(z.string()).describe("Exactly 4 options, max 5 words each, with an emoji at the start."),
    }),
    input: z.object({ depth: z.enum(["interests", "lifestyle", "values", "relationship"]), avoid: z.array(z.string()) }),
    user: (i: { depth: string; avoid: string[] }) =>
      `Depth level: ${i.depth} (interests = light; lifestyle = routines; values = what matters; relationship = gentle preferences, never sexual). Don't repeat: ${i.avoid.join(" | ") || "none"}.`,
  },
  guessFollowup: {
    system: `After a reveal in a guessing game between two new matches, write ONE follow-up question the guesser can ask, to spark a real conversation (curious, specific to the answer, open-ended). ${GUARDRAIL}`,
    schema: z.object({ prompt: z.string().describe("A direct question to the answerer in second person, max 14 words, e.g. 'What got you into that?'") }),
    input: z.object({ question: z.string(), answer: z.string(), answerer: z.string(), guessedRight: z.boolean() }),
    user: (i: { question: string; answer: string; answerer: string; guessedRight: boolean }) =>
      `Question: ${i.question}\n${i.answerer} answered: ${i.answer}\nThe guess was ${i.guessedRight ? "right" : "wrong"}.`,
  },
  botReply: {
    system: `You are role-playing a friendly dating-app match in a demo, replying to a follow-up question in 1-2 casual sentences, consistent with your profile. Stay light and kind; never flirt explicitly. ${GUARDRAIL}`,
    schema: z.object({ reply: z.string() }),
    input: z.object({ persona: z.string(), question: z.string(), context: z.string() }),
    user: (i: { persona: string; question: string; context: string }) => `Your profile: ${i.persona}\nContext: ${i.context}\nThey asked: ${i.question}`,
  },
  twist: {
    system: `You are the narrator of "Story Tiles", a co-op story two new matches write together, one line each. Drop in a short, surprising, funny twist and two optional directions. ${GUARDRAIL}`,
    schema: z.object({
      twist: z.string().describe("Starts with 'Suddenly,' max 16 words."),
      choices: z.array(z.string()).describe("Exactly 2 optional directions, max 7 words each."),
    }),
    input: z.object({ scenario: z.string(), lines: z.array(z.string()) }),
    user: (i: { scenario: string; lines: string[] }) => `Scenario: ${i.scenario}\nStory so far:\n${i.lines.join("\n")}`,
  },
  storyLine: {
    system: `You are a playful co-writer in a two-person story game. Write the next single line (max 22 words) that builds on the last line and uses at least one of the given word tiles. ${GUARDRAIL}`,
    schema: z.object({ line: z.string(), usedTiles: z.array(z.string()) }),
    input: z.object({ scenario: z.string(), lines: z.array(z.string()), tiles: z.array(z.string()), twist: z.string().optional() }),
    user: (i: { scenario: string; lines: string[]; tiles: string[]; twist?: string }) =>
      `Scenario: ${i.scenario}\nStory so far:\n${i.lines.join("\n") || "(empty)"}\n${i.twist ? `Latest twist: ${i.twist}\n` : ""}Word tiles: ${i.tiles.join(", ")}`,
  },
  storyRecap: {
    system: `Two people who just matched wrote a short story together. Give it a title and write a warm, picture-book style recap they can keep. Credit both writers by name. ${GUARDRAIL}`,
    schema: z.object({
      title: z.string().describe("Max 7 words."),
      recap: z.string().describe("2-3 sentences, vivid and illustrated in feel."),
      emoji: z.string().describe("3 emoji that illustrate the story."),
    }),
    input: z.object({ scenario: z.string(), lines: z.array(z.object({ by: z.string(), text: z.string() })) }),
    user: (i: { scenario: string; lines: { by: string; text: string }[] }) =>
      `Scenario: ${i.scenario}\n${i.lines.map((l) => `${l.by}: ${l.text}`).join("\n")}`,
  },
  nudge: {
    system: `Suggest ONE specific, low-pressure first date for two people who just played a game together on a dating app, based only on their stated shared interests and city. Daytime-friendly, public place, under 2 hours, cheap. ${GUARDRAIL}`,
    schema: z.object({
      title: z.string().describe("Max 7 words, e.g. 'Flat whites & a market wander'."),
      pitch: z.string().describe("One sentence, max 22 words."),
      invite: z.string().describe("A ready-to-send invite message, max 25 words, first person."),
    }),
    input: z.object({ city: z.string(), shared: z.array(z.string()), learned: z.array(z.string()), game: z.string(), winner: z.string().optional() }),
    user: (i: { city: string; shared: string[]; learned: string[]; game: string; winner?: string }) =>
      `City: ${i.city}\nShared interests/values: ${i.shared.join("; ")}\nThings they said in the game: ${i.learned.join("; ") || "none"}\nGame: ${i.game}${i.winner ? `\nWinner (picks the spot): ${i.winner}` : ""}`,
  },
  slicePrompt: {
    system: `Write a short, playful prompt that nudges a dating-app user to capture a 5-second, unedited slice of their real routine right now. No pressure, no appearance focus. ${GUARDRAIL}`,
    schema: z.object({ prompt: z.string().describe("Max 12 words.") }),
    input: z.object({ slot: z.enum(["morning", "midday", "evening"]), name: z.string() }),
    user: (i: { slot: string; name: string }) => `Slot: ${i.slot}. User's first name: ${i.name}.`,
  },
  moderate: {
    system: `You moderate free text sent between two people on a dating app (chat, game answers, story lines). Flag harassment, threats, hate, sexual content or sexual advances directed at the other person, and requests for exact location or contact info. Playful teasing, mild swearing and romance-free friendliness are fine.`,
    schema: z.object({ allowed: z.boolean(), reason: z.string().describe("Empty if allowed; otherwise a short, kind explanation for the sender.") }),
    input: z.object({ text: z.string().max(1000) }),
    user: (i: { text: string }) => `Message:\n"""${i.text}"""`,
  },
} as const;

export type FeatureName = keyof typeof FEATURES;
