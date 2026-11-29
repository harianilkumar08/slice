import { describe, expect, it } from "vitest";
import { axisSimilarity, compatibility, mutuallyCompatiblePrefs, rankCandidates, sharedPills, wantsToMeet } from "./compat";
import { DEFAULT_QUIZ } from "./quiz";
import type { Profile, QuizAnswers } from "./types";

const q = (over: Partial<QuizAnswers> = {}): QuizAnswers => ({ ...DEFAULT_QUIZ, ...over });

const person = (id: string, over: Partial<Profile> = {}): Profile => ({
  id,
  name: id,
  age: 28,
  city: "London",
  gender: "woman",
  orientation: "Bisexual",
  meet: ["everyone"],
  lookingFor: "long-term",
  quiz: q(),
  rightNowUrl: "",
  rightNowAt: 0,
  interests: [],
  ...over,
});

describe("compatibility", () => {
  it("identical answers score 100 everywhere", () => {
    const c = compatibility(q({ faith: 40 }), q({ faith: 40 }));
    expect(c).toMatchObject({ overall: 100, rhythm: 100, repair: 100, values: 100 });
  });

  it("is symmetric", () => {
    const a = q({ sleep: 10, conflict: 90, family: "want", vision: "calm-harbour" });
    const b = q({ sleep: 80, conflict: 20, family: "open", vision: "adventure-duo" });
    expect(compatibility(a, b)).toEqual(compatibility(b, a));
    expect(compatibility(a, b).overall).toBe(compatibility(b, a).overall);
  });

  it("opposite poles score lower than near answers", () => {
    const base = q({ sleep: 10, friday: 10 });
    const near = q({ sleep: 20, friday: 15 });
    const far = q({ sleep: 95, friday: 90 });
    expect(compatibility(base, near).rhythm).toBeGreaterThan(compatibility(base, far).rhythm);
  });

  it("stays within 0..100", () => {
    const a = q({ sleep: 0, friday: 0, spontaneity: 0, tidiness: 0, activity: 0, conflict: 0, texting: 0, openness: 0, ambition: 0, family: "want", vision: "calm-harbour", loveLanguage: "words", faith: 0 });
    const b = q({ sleep: 100, friday: 100, spontaneity: 100, tidiness: 100, activity: 100, conflict: 100, texting: 100, openness: 100, ambition: 100, family: "dont", vision: "adventure-duo", loveLanguage: "gifts", faith: 100 });
    const c = compatibility(a, b);
    for (const v of [c.overall, c.rhythm, c.repair, c.values]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(c.overall).toBeLessThan(25);
  });

  it("family plans weigh heavily on values", () => {
    const want = q({ family: "want" });
    const dont = q({ family: "dont" });
    expect(compatibility(want, dont).values).toBeLessThan(70);
    expect(compatibility(want, q({ family: "want" })).values).toBe(100);
  });

  it("skips faith when either person left it blank", () => {
    expect(axisSimilarity("faith", q({ faith: null }), q({ faith: 100 }))).toBeNull();
    expect(compatibility(q({ faith: null }), q({ faith: 100 })).values).toBe(100);
  });
});

describe("shared pills", () => {
  it("lists agreement on the same side only", () => {
    const pills = sharedPills(q({ sleep: 10, conflict: 15 }), q({ sleep: 15, conflict: 5 }));
    expect(pills).toContain("are early birds");
    expect(pills).toContain("talk things through right away");
  });
  it("never lists disagreement and caps at 3", () => {
    const pills = sharedPills(q({ sleep: 5 }), q({ sleep: 95 }));
    expect(pills).not.toContain("are early birds");
    expect(pills.length).toBeLessThanOrEqual(3);
  });
});

describe("preferences", () => {
  it("requires both people to want to meet each other", () => {
    const straightMan = person("m", { gender: "man", meet: ["women"] });
    const woman = person("w", { gender: "woman", meet: ["men"] });
    const lesbian = person("l", { gender: "woman", meet: ["women"] });
    expect(mutuallyCompatiblePrefs(straightMan, woman)).toBe(true);
    expect(mutuallyCompatiblePrefs(straightMan, lesbian)).toBe(false);
    expect(wantsToMeet(lesbian, woman)).toBe(true);
  });
  it("'everyone' includes non-binary people", () => {
    expect(wantsToMeet({ meet: ["everyone"] }, { gender: "nonbinary" })).toBe(true);
    expect(wantsToMeet({ meet: ["men"] }, { gender: "nonbinary" })).toBe(false);
  });
  it("ranks by compatibility and filters excluded ids", () => {
    const me = person("me", { quiz: q({ sleep: 10 }) });
    const close = person("close", { quiz: q({ sleep: 12 }) });
    const far = person("far", { quiz: q({ sleep: 95, friday: 100 }) });
    const blocked = person("blocked", { quiz: q({ sleep: 10 }) });
    const ranked = rankCandidates(me, [far, close, blocked], new Set(["blocked"]));
    expect(ranked.map((r) => r.profile.id)).toEqual(["close", "far"]);
  });
});
