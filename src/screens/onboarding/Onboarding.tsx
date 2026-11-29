import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CameraCapture, type Captured } from "../../components/CameraCapture";
import { SlicePhoto } from "../../components/SlicePhoto";
import { Button, ProgressBar } from "../../components/ui";
import { avatarUrl, sceneUrl } from "../../lib/art";
import { DEFAULT_QUIZ } from "../../lib/quiz";
import { actions, uid, useStore } from "../../lib/store";
import type { Gender, LookingFor, MeetPref, Orientation, Profile, QuizAnswers } from "../../lib/types";
import { QuizStep } from "./QuizStep";

export const ORIENTATIONS: Orientation[] = ["Straight", "Gay", "Lesbian", "Bisexual", "Pansexual", "Queer", "Asexual", "Questioning", "Prefer not to say"];
const GENDERS: { id: Gender; label: string }[] = [
  { id: "woman", label: "Woman" },
  { id: "man", label: "Man" },
  { id: "nonbinary", label: "Non-binary" },
  { id: "self", label: "Self-describe" },
];
const MEET: { id: MeetPref; label: string }[] = [
  { id: "women", label: "Women" },
  { id: "men", label: "Men" },
  { id: "nonbinary", label: "Non-binary & gender-diverse people" },
  { id: "everyone", label: "Everyone" },
];
const LOOKING: { id: LookingFor; label: string; emoji: string }[] = [
  { id: "long-term", label: "Long-term", emoji: "🌳" },
  { id: "short-term", label: "Short-term", emoji: "🌼" },
  { id: "open", label: "Open to see", emoji: "🌤" },
];
const INTERESTS = ["coffee", "climbing", "cooking", "books", "running", "live music", "board games", "hiking", "film", "art", "football", "travel", "plants", "gaming", "dancing", "yoga"];

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${selected ? "border-slice bg-slice-soft text-slice-dark" : "border-line bg-paper text-ink"}`}
    >
      {children}
    </button>
  );
}

const Label = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="mb-2 mt-5 block text-sm font-bold">
    {children}
  </label>
);

const inputCls = "min-h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[15px] outline-none focus:border-slice";

export default function Onboarding() {
  const nav = useNavigate();
  const demo = useStore((s) => s.demoMode);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("London");
  const [gender, setGender] = useState<Gender | null>(null);
  const [genderLabel, setGenderLabel] = useState("");
  const [orientation, setOrientation] = useState<Orientation>("Prefer not to say");
  const [meet, setMeet] = useState<MeetPref[]>([]);
  const [looking, setLooking] = useState<LookingFor>("open");
  const [interests, setInterests] = useState<string[]>([]);
  const [quiz, setQuiz] = useState<QuizAnswers>(DEFAULT_QUIZ);
  const [photo, setPhoto] = useState<Captured | null>(null);

  useEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0);
  }, [step]);

  const ageN = Number(age);
  const underage = age !== "" && ageN < 18;
  const basicsOk = name.trim().length > 0 && ageN >= 18 && ageN < 100 && city.trim() && gender && meet.length > 0;

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  function finish(p: Captured | null) {
    const id = uid("me");
    const profile: Profile = {
      id,
      name: name.trim(),
      age: ageN,
      city: city.trim(),
      gender: gender!,
      genderLabel: gender === "self" ? genderLabel.trim() || undefined : undefined,
      orientation,
      meet,
      lookingFor: looking,
      quiz,
      interests,
      rightNowUrl: p?.mainUrl ?? sceneUrl("plants", id),
      rightNowInsetUrl: p ? p.insetUrl : avatarUrl(id),
      rightNowAt: Date.now(),
    };
    actions.saveMe(profile);
    nav("/discover");
  }

  return (
    <div className="flex min-h-full flex-col px-5 pb-6 pt-5">
      <div className="mb-1 flex items-center gap-3">
        {step > 0 && (
          <button aria-label="Back" onClick={() => setStep(step - 1)} className="grid size-11 place-items-center rounded-full text-xl hover:bg-slice-soft">
            ←
          </button>
        )}
        <div className="flex-1">
          <ProgressBar value={(step + 1) / 3} label="Onboarding progress" />
        </div>
        <span className="text-xs font-semibold text-ink-soft">{step + 1}/3</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex flex-1 flex-col">
          {step === 0 && (
            <>
              <h1 className="mt-4 text-[26px] font-extrabold tracking-tight">The basics</h1>
              <p className="text-sm text-ink-soft">Only your first name, age and city are shown.</p>

              <Label htmlFor="name">First name</Label>
              <input id="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="e.g. Alex" />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="age">Age</Label>
                  <input id="age" inputMode="numeric" className={inputCls} value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="18+" aria-invalid={underage} aria-describedby="age-err" />
                </div>
                <div>
                  <Label htmlFor="city">City</Label>
                  <input id="city" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
                </div>
              </div>
              {underage && (
                <p id="age-err" role="alert" className="mt-2 text-sm font-semibold text-[#b3261e]">
                  Slice is for adults 18 and over.
                </p>
              )}

              <Label>I am a…</Label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gender identity">
                {GENDERS.map((g) => (
                  <Chip key={g.id} selected={gender === g.id} onClick={() => setGender(g.id)}>
                    {g.label}
                  </Chip>
                ))}
              </div>
              {gender === "self" && <input aria-label="Describe your gender" className={`${inputCls} mt-2`} value={genderLabel} onChange={(e) => setGenderLabel(e.target.value)} placeholder="How do you describe yourself?" />}

              <Label htmlFor="orientation">Sexual orientation</Label>
              <select id="orientation" className={inputCls} value={orientation} onChange={(e) => setOrientation(e.target.value as Orientation)}>
                {ORIENTATIONS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>

              <Label>I'd like to meet</Label>
              <div className="flex flex-wrap gap-2">
                {MEET.map((m) => (
                  <Chip key={m.id} selected={meet.includes(m.id)} onClick={() => setMeet(toggle(meet, m.id))}>
                    {m.label}
                  </Chip>
                ))}
              </div>

              <Label>Looking for</Label>
              <div className="flex flex-wrap gap-2">
                {LOOKING.map((l) => (
                  <Chip key={l.id} selected={looking === l.id} onClick={() => setLooking(l.id)}>
                    {l.emoji} {l.label}
                  </Chip>
                ))}
              </div>

              <Label>A few things you're into (optional)</Label>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((i) => (
                  <Chip key={i} selected={interests.includes(i)} onClick={() => setInterests(toggle(interests, i).slice(0, 6))}>
                    {i}
                  </Chip>
                ))}
              </div>

              <div className="mt-auto pt-6">
                <Button className="w-full" disabled={!basicsOk} onClick={() => setStep(1)}>
                  Continue
                </Button>
              </div>
            </>
          )}

          {step === 1 && <QuizStep quiz={quiz} onChange={setQuiz} onDone={() => setStep(2)} />}

          {step === 2 && (
            <>
              <h1 className="mt-4 text-[26px] font-extrabold tracking-tight">Your “Right Now”</h1>
              <p className="mb-4 text-sm text-ink-soft">One live photo, exactly as things are. No filters, no camera roll.</p>
              {photo ? (
                <>
                  <SlicePhoto main={photo.mainUrl} inset={photo.insetUrl} at={Date.now()} className="aspect-[3/4] w-full" />
                  <div className="mt-4 flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setPhoto(null)}>
                      Retake
                    </Button>
                    <Button className="flex-1" onClick={() => finish(photo)}>
                      Looks like me
                    </Button>
                  </div>
                </>
              ) : (
                <CameraCapture onCapture={setPhoto} demoFallback={demo ? () => finish(null) : undefined} />
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
