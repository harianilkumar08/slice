export type Gender = "woman" | "man" | "nonbinary" | "self";
export type MeetPref = "women" | "men" | "nonbinary" | "everyone";
export type Orientation =
  | "Straight"
  | "Gay"
  | "Lesbian"
  | "Bisexual"
  | "Pansexual"
  | "Queer"
  | "Asexual"
  | "Questioning"
  | "Prefer not to say";
export type LookingFor = "long-term" | "short-term" | "open";

/** Slider answers are 0–100 (left pole = 0). Choice answers are option ids. */
export interface QuizAnswers {
  // Daily rhythm
  sleep: number; // early bird ↔ night owl
  friday: number; // recharge solo ↔ host friends
  spontaneity: number; // planner ↔ spontaneous
  tidiness: number; // relaxed ↔ spotless
  activity: number; // cosy ↔ very active
  // Communication
  conflict: number; // talk it out now ↔ cool off first
  texting: number; // few check-ins ↔ texting all day
  openness: number; // private ↔ open book
  loveLanguage: LoveLanguage;
  // Core values
  ambition: number; // balance first ↔ career first
  family: FamilyPlan;
  vision: Vision;
  faith: number | null; // not important ↔ very important; null = skipped
}

export type LoveLanguage = "words" | "time" | "touch" | "acts" | "gifts";
export type FamilyPlan = "want" | "open" | "dont" | "have";
export type Vision = "partner-in-crime" | "calm-harbour" | "growth-team" | "adventure-duo";

export type SliceSlot = "morning" | "midday" | "evening";

export interface Slice {
  id: string;
  userId: string;
  slot: SliceSlot;
  mediaUrl: string; // data:, idb:, or http(s)
  kind: "photo" | "video";
  createdAt: number;
  lateByMin: number;
  caption?: string;
}

export interface Profile {
  id: string;
  name: string;
  age: number;
  city: string;
  gender: Gender;
  genderLabel?: string;
  orientation: Orientation;
  meet: MeetPref[];
  lookingFor: LookingFor;
  quiz: QuizAnswers;
  rightNowUrl: string;
  rightNowInsetUrl?: string;
  rightNowAt: number;
  bio?: string;
  interests: string[];
  isSeed?: boolean;
}

export interface Match {
  id: string;
  userIds: [string, string];
  createdAt: number;
  gamesCompleted: number;
}

export type GameType = "guess" | "otherside" | "story";

export interface GameRecord {
  id: string;
  matchId: string;
  gameType: GameType;
  startedAt: number;
  endedAt?: number;
  turns: number;
  messages: number;
  ratings: Record<string, number>;
  keepsake?: { title: string; recap: string; lines: string[] };
}

export interface ChatMessage {
  id: string;
  matchId: string;
  fromId: string;
  text: string;
  at: number;
  source?: GameType | "chat" | "invite";
  flagged?: boolean;
}

export interface LearnedFact {
  id: string;
  matchId: string;
  aboutUserId: string | "both";
  fact: string;
  source: GameType;
  at: number;
}
