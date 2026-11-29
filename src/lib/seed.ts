import { avatarUrl, sceneUrl, type SceneKind } from "./art";
import type { Profile, QuizAnswers, Slice, SliceSlot } from "./types";

type SeedDef = Omit<Profile, "rightNowUrl" | "rightNowInsetUrl" | "rightNowAt" | "isSeed"> & {
  scene: SceneKind;
  slices: [SliceSlot, SceneKind, string][];
};

const quiz = (
  sleep: number, friday: number, spontaneity: number, tidiness: number, activity: number,
  conflict: number, texting: number, openness: number, loveLanguage: QuizAnswers["loveLanguage"],
  ambition: number, family: QuizAnswers["family"], vision: QuizAnswers["vision"], faith: number | null,
): QuizAnswers => ({ sleep, friday, spontaneity, tidiness, activity, conflict, texting, openness, loveLanguage, ambition, family, vision, faith });

const DEFS: SeedDef[] = [
  { id: "seed-maya", name: "Maya", age: 27, city: "London", gender: "woman", orientation: "Bisexual", meet: ["everyone"], lookingFor: "long-term",
    quiz: quiz(20, 35, 40, 60, 70, 25, 40, 70, "time", 55, "want", "growth-team", 30), scene: "coffee", interests: ["climbing", "flat whites", "sci-fi books", "sunday markets"],
    bio: "Bouldering most mornings, then too much coffee.", slices: [["morning", "coffee", "Pre-climb fuel"], ["midday", "desk", "Design crit day"], ["evening", "books", "Reading till 10, then lights out"]] },
  { id: "seed-jonah", name: "Jonah", age: 30, city: "London", gender: "man", orientation: "Straight", meet: ["women"], lookingFor: "long-term",
    quiz: quiz(75, 70, 70, 40, 55, 40, 60, 60, "words", 60, "want", "partner-in-crime", 20), scene: "music", interests: ["vinyl", "pub quizzes", "cooking", "football"],
    bio: "Will cook for you. Will also lose the pub quiz with grace.", slices: [["morning", "kitchen", "Eggs, badly"], ["midday", "city", "Lunch walk"], ["evening", "music", "Spinning records"]] },
  { id: "seed-priya", name: "Priya", age: 29, city: "London", gender: "woman", orientation: "Straight", meet: ["men"], lookingFor: "long-term",
    quiz: quiz(30, 45, 30, 75, 50, 30, 50, 55, "acts", 80, "want", "growth-team", 60), scene: "desk", interests: ["running", "board games", "baking", "podcasts"],
    bio: "Spreadsheets by day, sourdough by night.", slices: [["morning", "park", "5k before work"], ["midday", "desk", "Deep-work block"], ["evening", "kitchen", "Sourdough attempt #14"]] },
  { id: "seed-sam", name: "Sam", age: 26, city: "London", gender: "nonbinary", orientation: "Queer", meet: ["everyone"], lookingFor: "open",
    quiz: quiz(65, 55, 85, 30, 60, 50, 70, 85, "touch", 35, "open", "adventure-duo", null), scene: "bike", interests: ["cycling", "zines", "thrifting", "karaoke"],
    bio: "Fixing bikes, making zines, singing badly.", slices: [["morning", "bike", "Commute crew"], ["midday", "books", "Zine shop shift"], ["evening", "music", "Karaoke Tuesday"]] },
  { id: "seed-leo", name: "Leo", age: 32, city: "London", gender: "man", orientation: "Gay", meet: ["men"], lookingFor: "long-term",
    quiz: quiz(25, 30, 35, 80, 65, 20, 35, 60, "time", 50, "want", "calm-harbour", 40), scene: "plants", interests: ["plants", "hiking", "ceramics", "film photography"],
    bio: "Plant dad. Weekend hiker. Quietly competitive at ceramics.", slices: [["morning", "plants", "Watering round"], ["midday", "park", "Lunch in the sun"], ["evening", "books", "Early night"]] },
  { id: "seed-ava", name: "Ava", age: 24, city: "London", gender: "woman", orientation: "Lesbian", meet: ["women", "nonbinary"], lookingFor: "short-term",
    quiz: quiz(85, 80, 75, 35, 45, 60, 80, 75, "words", 70, "open", "partner-in-crime", 10), scene: "city", interests: ["live music", "street food", "drawing", "comedy"],
    bio: "Gig hopper, sketchbook always in my bag.", slices: [["morning", "coffee", "Late start"], ["midday", "city", "Sketching commuters"], ["evening", "music", "Gig night"]] },
  { id: "seed-noah", name: "Noah", age: 28, city: "London", gender: "man", orientation: "Bisexual", meet: ["everyone"], lookingFor: "long-term",
    quiz: quiz(35, 40, 45, 55, 80, 35, 45, 65, "acts", 65, "want", "adventure-duo", 50), scene: "gym", interests: ["swimming", "travel", "languages", "cooking"],
    bio: "Learning my 4th language, mostly to order food.", slices: [["morning", "gym", "Pool at 7"], ["midday", "desk", "Duolingo streak saved"], ["evening", "kitchen", "Trying a new curry"]] },
  { id: "seed-ines", name: "Inès", age: 31, city: "London", gender: "woman", orientation: "Pansexual", meet: ["everyone"], lookingFor: "long-term",
    quiz: quiz(45, 25, 25, 70, 40, 45, 30, 50, "time", 45, "have", "calm-harbour", 70), scene: "books", interests: ["poetry", "museums", "slow mornings", "gardening"],
    bio: "One kid, two cats, too many poetry books.", slices: [["morning", "kitchen", "School-run breakfast"], ["midday", "plants", "Allotment hour"], ["evening", "books", "Poetry & tea"]] },
  { id: "seed-kai", name: "Kai", age: 27, city: "London", gender: "self", genderLabel: "Genderfluid", orientation: "Pansexual", meet: ["everyone"], lookingFor: "open",
    quiz: quiz(70, 65, 80, 45, 70, 55, 65, 80, "gifts", 55, "dont", "adventure-duo", null), scene: "beach", interests: ["surfing", "photography", "festivals", "tattoos"],
    bio: "Chasing waves and good light.", slices: [["morning", "beach", "Dawn patrol"], ["midday", "city", "Editing photos"], ["evening", "sunset", "Golden hour"]] },
  { id: "seed-ella", name: "Ella", age: 33, city: "London", gender: "woman", orientation: "Straight", meet: ["men"], lookingFor: "long-term",
    quiz: quiz(15, 30, 20, 85, 75, 30, 40, 45, "acts", 85, "want", "growth-team", 55), scene: "park", interests: ["triathlon", "meal prep", "documentaries", "dogs"],
    bio: "Up at 5:30. Yes, on purpose.", slices: [["morning", "park", "Sunrise run"], ["midday", "kitchen", "Meal prep Sunday"], ["evening", "books", "Lights out at 10"]] },
  { id: "seed-omar", name: "Omar", age: 29, city: "London", gender: "man", orientation: "Straight", meet: ["women"], lookingFor: "long-term",
    quiz: quiz(40, 60, 55, 60, 50, 25, 55, 70, "time", 55, "want", "calm-harbour", 75), scene: "kitchen", interests: ["cooking", "football", "family dinners", "chess"],
    bio: "Sunday dinners for twelve is my love language.", slices: [["morning", "coffee", "Cardamom coffee"], ["midday", "city", "Market run"], ["evening", "kitchen", "Feeding everyone"]] },
  { id: "seed-rosa", name: "Rosa", age: 25, city: "London", gender: "nonbinary", orientation: "Queer", meet: ["women", "nonbinary"], lookingFor: "open",
    quiz: quiz(60, 50, 65, 40, 55, 40, 75, 90, "words", 40, "open", "partner-in-crime", 25), scene: "sunset", interests: ["theatre", "tarot (for fun)", "bubble tea", "dance"],
    bio: "Theatre kid who never grew out of it.", slices: [["morning", "coffee", "Bubble tea for breakfast?"], ["midday", "books", "Script reading"], ["evening", "sunset", "Rooftop rehearsal"]] },
];

const SLOT_HOUR: Record<SliceSlot, number> = { morning: 8, midday: 13, evening: 19 };

export function seedProfiles(now = Date.now()): Profile[] {
  return DEFS.map((d, i) => {
    const { scene, slices: _slices, ...rest } = d;
    return {
      ...rest,
      rightNowUrl: sceneUrl(scene, d.id),
      rightNowInsetUrl: avatarUrl(d.id),
      rightNowAt: now - (i * 37 + 12) * 60_000,
      isSeed: true,
    };
  });
}

export function seedSlices(now = Date.now()): Slice[] {
  const out: Slice[] = [];
  DEFS.forEach((d, i) => {
    d.slices.forEach(([slot, scene, caption], j) => {
      const day = new Date(now);
      day.setHours(SLOT_HOUR[slot], (i * 7) % 50, 0, 0);
      out.push({
        id: `${d.id}-slice-${j}`,
        userId: d.id,
        slot,
        mediaUrl: sceneUrl(scene, `${d.id}-${j}`),
        kind: "photo",
        createdAt: day.getTime() - 86_400_000 * (j % 2),
        lateByMin: (i + j * 3) % 9,
        caption,
      });
    });
  });
  return out;
}
