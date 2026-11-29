/**
 * Deterministic compatibility engine.
 * Score = weighted average of per-axis similarity (1 - normalised distance).
 * Claude never computes the number; it only explains it in words.
 */
import { QUESTIONS, type Group } from "./quiz";
import type { FamilyPlan, Gender, MeetPref, Profile, QuizAnswers, Vision } from "./types";

type AxisKey = keyof QuizAnswers;

/** Relative importance of each axis inside its group. */
export const AXIS_WEIGHTS: Record<AxisKey, number> = {
  sleep: 1.2,
  friday: 1,
  spontaneity: 0.8,
  tidiness: 0.7,
  activity: 0.9,
  conflict: 1.3,
  texting: 0.8,
  openness: 1,
  loveLanguage: 0.7,
  ambition: 0.9,
  family: 1.6,
  vision: 0.9,
  faith: 1.1,
};

/** Group weights for the headline score. */
export const GROUP_WEIGHTS: Record<Group, number> = { rhythm: 0.35, repair: 0.3, values: 0.35 };

const FAMILY_SIM: Record<FamilyPlan, Record<FamilyPlan, number>> = {
  want: { want: 1, open: 0.6, dont: 0, have: 0.7 },
  open: { want: 0.6, open: 1, dont: 0.6, have: 0.7 },
  dont: { want: 0, open: 0.6, dont: 1, have: 0.3 },
  have: { want: 0.7, open: 0.7, dont: 0.3, have: 1 },
};

const VISION_SIM: Record<Vision, Record<Vision, number>> = {
  "partner-in-crime": { "partner-in-crime": 1, "adventure-duo": 0.8, "growth-team": 0.5, "calm-harbour": 0.3 },
  "adventure-duo": { "adventure-duo": 1, "partner-in-crime": 0.8, "growth-team": 0.6, "calm-harbour": 0.3 },
  "growth-team": { "growth-team": 1, "calm-harbour": 0.7, "adventure-duo": 0.6, "partner-in-crime": 0.5 },
  "calm-harbour": { "calm-harbour": 1, "growth-team": 0.7, "partner-in-crime": 0.3, "adventure-duo": 0.3 },
};

/** Similarity 0..1 for a single axis, or null when the axis should be skipped. */
export function axisSimilarity(key: AxisKey, a: QuizAnswers, b: QuizAnswers): number | null {
  const va = a[key];
  const vb = b[key];
  if (va === null || vb === null || va === undefined || vb === undefined) return null;
  if (key === "family") return FAMILY_SIM[va as FamilyPlan][vb as FamilyPlan];
  if (key === "vision") return VISION_SIM[va as Vision][vb as Vision];
  if (key === "loveLanguage") return va === vb ? 1 : 0.55; // differing love languages are learnable, not a dealbreaker
  const d = Math.abs((va as number) - (vb as number)) / 100;
  return 1 - d;
}

export interface Compatibility {
  overall: number; // 0..100
  rhythm: number;
  repair: number;
  values: number;
  pills: string[];
}

export function compatibility(a: QuizAnswers, b: QuizAnswers): Compatibility {
  const groups: Record<Group, { sum: number; w: number }> = {
    rhythm: { sum: 0, w: 0 },
    repair: { sum: 0, w: 0 },
    values: { sum: 0, w: 0 },
  };
  for (const q of QUESTIONS) {
    const s = axisSimilarity(q.key, a, b);
    if (s === null) continue;
    const w = AXIS_WEIGHTS[q.key];
    groups[q.group].sum += s * w;
    groups[q.group].w += w;
  }
  const g = (k: Group) => (groups[k].w ? groups[k].sum / groups[k].w : 0.5);
  const rhythm = g("rhythm");
  const repair = g("repair");
  const values = g("values");
  const overall =
    (rhythm * GROUP_WEIGHTS.rhythm + repair * GROUP_WEIGHTS.repair + values * GROUP_WEIGHTS.values) /
    (GROUP_WEIGHTS.rhythm + GROUP_WEIGHTS.repair + GROUP_WEIGHTS.values);
  return {
    overall: Math.round(overall * 100),
    rhythm: Math.round(rhythm * 100),
    repair: Math.round(repair * 100),
    values: Math.round(values * 100),
    pills: sharedPills(a, b),
  };
}

/** "You both…" pills from axes where answers clearly agree. Deterministic. */
export function sharedPills(a: QuizAnswers, b: QuizAnswers, max = 3): string[] {
  const out: { text: string; strength: number }[] = [];
  for (const q of QUESTIONS) {
    const va = a[q.key];
    const vb = b[q.key];
    if (va === null || vb === null) continue;
    if (q.kind === "choice") {
      if (va === vb) out.push({ text: q.pill(va as string), strength: 0.9 * AXIS_WEIGHTS[q.key] });
    } else {
      const na = va as number;
      const nb = vb as number;
      const close = Math.abs(na - nb) <= 20;
      const sameSide = (na < 40 && nb < 40) || (na > 60 && nb > 60);
      if (close && sameSide) {
        const extremity = Math.abs((na + nb) / 2 - 50) / 50;
        out.push({ text: na < 50 ? q.pill[0] : q.pill[1], strength: (0.5 + extremity) * AXIS_WEIGHTS[q.key] });
      }
    }
  }
  return out
    .sort((x, y) => y.strength - x.strength)
    .slice(0, max)
    .map((p) => p.text);
}

const GENDER_TO_PREF: Record<Gender, MeetPref> = {
  woman: "women",
  man: "men",
  nonbinary: "nonbinary",
  self: "nonbinary", // assumption: self-described identities are shown to people open to non-binary & gender-diverse matches
};

export function wantsToMeet(seeker: Pick<Profile, "meet">, other: Pick<Profile, "gender">): boolean {
  return seeker.meet.includes("everyone") || seeker.meet.includes(GENDER_TO_PREF[other.gender]);
}

/** Both people must be open to meeting each other. */
export function mutuallyCompatiblePrefs(a: Profile, b: Profile): boolean {
  return wantsToMeet(a, b) && wantsToMeet(b, a);
}

/** Discover ranking: mutual-preference filter, then compatibility (never popularity or looks). */
export function rankCandidates(me: Profile, others: Profile[], exclude: Set<string> = new Set()) {
  return others
    .filter((o) => o.id !== me.id && !exclude.has(o.id) && mutuallyCompatiblePrefs(me, o))
    .map((o) => ({ profile: o, compat: compatibility(me.quiz, o.quiz) }))
    .sort((x, y) => y.compat.overall - x.compat.overall);
}
