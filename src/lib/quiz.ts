import type { QuizAnswers } from "./types";

export type Group = "rhythm" | "repair" | "values";

export interface SliderQ {
  kind: "slider";
  key: keyof QuizAnswers;
  group: Group;
  title: string;
  left: string;
  right: string;
  optional?: boolean;
  /** Pill text when both answers sit on the same side, e.g. "early birds". */
  pill: [string, string];
}

export interface ChoiceQ {
  kind: "choice";
  key: keyof QuizAnswers;
  group: Group;
  title: string;
  options: { id: string; label: string; emoji: string }[];
  pill: (id: string) => string;
}

export type Question = SliderQ | ChoiceQ;

export const GROUP_LABEL: Record<Group, string> = {
  rhythm: "Daily rhythm",
  repair: "Communication",
  values: "Core values",
};

export const QUESTIONS: Question[] = [
  { kind: "slider", key: "sleep", group: "rhythm", title: "Your sleep clock", left: "Early bird", right: "Night owl", pill: ["are early birds", "are night owls"] },
  { kind: "slider", key: "friday", group: "rhythm", title: "Friday night energy", left: "Recharge solo", right: "Host friends", pill: ["recharge at home on Fridays", "love a full house on Fridays"] },
  { kind: "slider", key: "spontaneity", group: "rhythm", title: "Weekend plans", left: "Planned ahead", right: "Totally spontaneous", pill: ["like a plan", "say yes to last-minute plans"] },
  { kind: "slider", key: "tidiness", group: "rhythm", title: "Home vibe", left: "Lived-in", right: "Spotless", pill: ["keep things relaxed at home", "like a tidy space"] },
  { kind: "slider", key: "activity", group: "rhythm", title: "Ideal activity level", left: "Cosy & slow", right: "Always moving", pill: ["love a slow day", "stay active"] },
  { kind: "slider", key: "conflict", group: "repair", title: "After a disagreement", left: "Talk it out now", right: "Cool off first", pill: ["talk things through right away", "take space before talking"] },
  { kind: "slider", key: "texting", group: "repair", title: "Texting cadence", left: "A few check-ins", right: "All day long", pill: ["keep texting light", "love an all-day text thread"] },
  { kind: "slider", key: "openness", group: "repair", title: "Sharing feelings", left: "Takes me a while", right: "Open book", pill: ["open up slowly", "wear your heart on your sleeve"] },
  {
    kind: "choice",
    key: "loveLanguage",
    group: "repair",
    title: "You feel most loved through…",
    options: [
      { id: "words", label: "Kind words", emoji: "💬" },
      { id: "time", label: "Quality time", emoji: "⏳" },
      { id: "touch", label: "Physical closeness", emoji: "🤝" },
      { id: "acts", label: "Helpful acts", emoji: "🧺" },
      { id: "gifts", label: "Thoughtful gifts", emoji: "🎁" },
    ],
    pill: (id) =>
      ({ words: "value kind words", time: "value quality time", touch: "value closeness", acts: "show love through actions", gifts: "love a thoughtful gift" })[id] ?? "",
  },
  { kind: "slider", key: "ambition", group: "values", title: "Career focus right now", left: "Balance first", right: "Career first", pill: ["put balance first", "are career-driven right now"] },
  {
    kind: "choice",
    key: "family",
    group: "values",
    title: "Family plans",
    options: [
      { id: "want", label: "Want kids someday", emoji: "🌱" },
      { id: "open", label: "Open / unsure", emoji: "🤷" },
      { id: "dont", label: "Don't want kids", emoji: "🧭" },
      { id: "have", label: "Have kids", emoji: "🏡" },
    ],
    pill: (id) => ({ want: "want kids someday", open: "are open on kids", dont: "don't want kids", have: "are parents" })[id] ?? "",
  },
  {
    kind: "choice",
    key: "vision",
    group: "values",
    title: "A great relationship feels like…",
    options: [
      { id: "partner-in-crime", label: "Partners in crime", emoji: "🕵️" },
      { id: "calm-harbour", label: "A calm harbour", emoji: "⚓" },
      { id: "growth-team", label: "A team that grows", emoji: "🌿" },
      { id: "adventure-duo", label: "An adventure duo", emoji: "🧗" },
    ],
    pill: (id) =>
      ({ "partner-in-crime": "want a partner in crime", "calm-harbour": "want a calm harbour", "growth-team": "want to grow together", "adventure-duo": "want an adventure duo" })[id] ?? "",
  },
  { kind: "slider", key: "faith", group: "values", title: "Shared beliefs or faith", left: "Not important", right: "Very important", optional: true, pill: ["don't need shared beliefs", "care about shared beliefs"] },
];

export const DEFAULT_QUIZ: QuizAnswers = {
  sleep: 50,
  friday: 50,
  spontaneity: 50,
  tidiness: 50,
  activity: 50,
  conflict: 50,
  texting: 50,
  openness: 50,
  loveLanguage: "time",
  ambition: 50,
  family: "open",
  vision: "growth-team",
  faith: null,
};
