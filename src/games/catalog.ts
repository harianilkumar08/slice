import type { GameType } from "../lib/types";

export const GAMES: Record<GameType, { title: string; emoji: string; tagline: string; why: string; mode: string }> = {
  guess: {
    title: "Guess My Life",
    emoji: "🔮",
    tagline: "Answer privately, guess each other, then ask why.",
    why: "Guessing about each other and asking follow-ups beats awkward silences.",
    mode: "1v1-ish · curious",
  },
  otherside: {
    title: "The Other Side",
    emoji: "🔥💧",
    tagline: "A co-op puzzle where each of you sees what the other can't.",
    why: "Needing each other gets people talking — and feeling closer.",
    mode: "Co-op · asymmetric",
  },
  story: {
    title: "Story Tiles",
    emoji: "📖",
    tagline: "Write a silly story together, one line and a few word tiles at a time.",
    why: "Making something new together sparks more personal conversation.",
    mode: "Co-op · creative",
  },
};

export const GAME_ORDER: GameType[] = ["guess", "story", "otherside"];
