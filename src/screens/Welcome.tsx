import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui";
import { avatarUrl, sceneUrl } from "../lib/art";
import { DEFAULT_QUIZ } from "../lib/quiz";
import { actions, uid } from "../lib/store";

export default function Welcome() {
  const nav = useNavigate();
  const quickDemo = () => {
    const id = uid("me");
    actions.saveMe({
      id,
      name: "Alex",
      age: 28,
      city: "London",
      gender: "nonbinary",
      orientation: "Queer",
      meet: ["everyone"],
      lookingFor: "long-term",
      quiz: { ...DEFAULT_QUIZ, sleep: 25, friday: 40, activity: 65, conflict: 25, openness: 70, family: "want", vision: "growth-team", faith: 35 },
      rightNowUrl: sceneUrl("coffee", id),
      rightNowInsetUrl: avatarUrl(id),
      rightNowAt: Date.now(),
      interests: ["coffee", "climbing", "books", "cooking"],
    });
    nav("/discover");
  };
  return (
    <div className="flex min-h-full flex-col px-6 pb-8 pt-14">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex-1">
        <div className="mb-6 flex items-center gap-2">
          <img src="/slice.svg" alt="" className="size-10" />
          <span className="text-2xl font-extrabold tracking-tight">slice</span>
        </div>
        <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-tight">
          Date the everyday,
          <br />
          <span className="text-slice">not the highlight reel.</span>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          Matches ranked by how your days and values line up. Then you play a short game together instead of “hey”.
        </p>
        <div className="relative mx-auto mt-8 h-64 w-56">
          <motion.img
            src={sceneUrl("park", "welcome")}
            alt=""
            className="absolute left-0 top-4 h-56 w-40 -rotate-6 rounded-[22px] object-cover shadow-soft"
            initial={{ rotate: -14 }}
            animate={{ rotate: -6 }}
          />
          <motion.img
            src={sceneUrl("coffee", "welcome2")}
            alt=""
            className="absolute right-0 top-0 h-56 w-40 rotate-6 rounded-[22px] border-4 border-white object-cover shadow-soft"
            initial={{ rotate: 14 }}
            animate={{ rotate: 6 }}
          />
          <img src={avatarUrl("welcome")} alt="" className="absolute right-24 top-6 h-20 w-14 rounded-xl border-2 border-white object-cover shadow-soft" />
        </div>
      </motion.div>
      <div className="flex flex-col gap-2">
        <Button onClick={() => nav("/onboarding")}>Get started · 3 min</Button>
        <Button variant="secondary" onClick={quickDemo}>
          Skip with a sample profile (demo)
        </Button>
        <p className="mt-2 text-center text-xs text-ink-soft">18+ only. City-level location only, never exact.</p>
      </div>
    </div>
  );
}
