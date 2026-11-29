import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Button, Spinner } from "../../components/ui";
import { botReply, guessFollowup, guessQuestion, moderate } from "../../lib/ai";
import type { GameModule, GameViewProps } from "../types";
import { GameChat } from "../GameChat";
import { DEPTHS, DEPTH_LABEL, fallbackQuestion, guessDef, ROUNDS, type GAction, type GState } from "./logic";

const strip = (s: string) => s.replace(/^\p{Extended_Pictographic}️?\s*/u, "");

function View({ api, session, isOwner, bot, partner, onFact }: GameViewProps<GState, GAction>) {
  const g = session.game;
  const names = session.meta.names;
  const me = api.me;
  const them = (1 - me) as 0 | 1;
  const answering = g.current.answerer === me;
  const [custom, setCustom] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);
  const loadingRef = useRef(-1);
  const followRef = useRef("");

  // Owner: load the next question (Claude at the right depth, static bank as fallback).
  useEffect(() => {
    if (!isOwner || g.phase !== "loading" || loadingRef.current === g.round) return;
    loadingRef.current = g.round;
    const avoid = g.history.map((h) => h.q.question);
    const depth = DEPTHS[g.round];
    void guessQuestion(depth, avoid, () => fallbackQuestion(g.round, avoid)).then((q) => {
      const valid = q.options?.length === 4 ? q : fallbackQuestion(g.round, avoid);
      api.dispatch({ type: "setQuestion", q: { question: valid.question, options: valid.options, depth } });
    });
  }, [isOwner, g.phase, g.round, g.history, api]);

  // Owner: on reveal, generate the follow-up prompt and record the explicitly stated answer.
  useEffect(() => {
    if (!isOwner || g.phase !== "reveal" || !g.q || g.current.followUp) return;
    const key = `${g.round}-${g.half}`;
    if (followRef.current === key) return;
    followRef.current = key;
    const answerer = names[g.current.answerer];
    onFact(g.current.answerer, `${g.q.question} → ${strip(g.current.answer ?? "")}`);
    const prevHalf = g.history.find((h) => h.q.question === g.q!.question)?.halves[0];
    if (prevHalf && prevHalf.answer && prevHalf.answer === g.current.answer) onFact("both", `You both picked “${strip(g.current.answer)}” for “${g.q.question}”`);
    void guessFollowup(g.q.question, strip(g.current.answer ?? ""), answerer, !!g.current.correct).then((r) => api.dispatch({ type: "followUp", text: r.prompt }));
  }, [isOwner, g, names, api, onFact]);

  // Bot partner (player 1).
  useEffect(() => {
    if (!bot || !g.q) return;
    if (g.phase === "answer" && g.current.answerer === 1) {
      const t = setTimeout(() => {
        const idx = Math.floor(Math.random() * 4);
        api.botDispatch({ type: "answer", idx, text: g.q!.options[idx] });
      }, 1400);
      return () => clearTimeout(t);
    }
    if (g.phase === "guess" && g.current.answerer === 0) {
      const t = setTimeout(() => api.botDispatch({ type: "guess", idx: Math.floor(Math.random() * 4) }), 1600);
      return () => clearTimeout(t);
    }
    if (g.phase === "reveal" && g.current.answerer === 0 && g.current.followUp && !g.current.asked) {
      // Bot is the guesser: it asks the follow-up out loud.
      const t = setTimeout(() => {
        api.botDispatch({ type: "asked" });
        api.chat(g.current.followUp!, 1);
      }, 1200);
      return () => clearTimeout(t);
    }
  }, [bot, g, api]);

  async function submitCustom() {
    const t = custom.trim();
    if (!t) return;
    const v = await moderate(t);
    if (!v.allowed) return setWarn(v.reason);
    setWarn(null);
    api.dispatch({ type: "answer", idx: -1, text: t });
    setCustom("");
    setShowCustom(false);
  }

  async function ask() {
    if (!g.current.followUp || !g.q) return;
    api.dispatch({ type: "asked" });
    api.chat(g.current.followUp);
    if (bot) {
      const r = await botReply(
        `${partner?.name ?? names[1]}; interests: ${partner?.interests.join(", ") ?? ""}; bio: ${partner?.bio ?? ""}`,
        g.current.followUp,
        `In a guessing game they answered "${strip(g.current.answer ?? "")}" to "${g.q.question}".`,
      );
      api.chat(r.reply, 1);
    }
  }

  if (g.phase === "loading" || !g.q) {
    return (
      <div className="grid flex-1 place-items-center">
        <div className="flex flex-col items-center gap-2 text-sm text-ink-soft">
          <Spinner /> Picking a {DEPTH_LABEL[DEPTHS[Math.min(g.round, 3)]].toLowerCase()} question…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-col gap-1.5 text-xs font-semibold">
        <div className="flex gap-1" aria-label={`Round ${g.round + 1} of ${ROUNDS}`}>
          {DEPTHS.map((d, i) => (
            <span key={d} className={`rounded-full px-2 py-1 ${i === g.round ? "bg-slice text-white" : i < g.round ? "bg-slice-soft text-slice-dark" : "bg-line text-ink-soft"}`}>
              {DEPTH_LABEL[d]}
            </span>
          ))}
        </div>
        <span className="text-ink-soft" aria-label="Friendly points">
          Friendly points · {names[me]} {g.scores[me]} · {names[them]} {g.scores[them]}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={`${g.round}-${g.half}-${g.phase}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-3">
          <div className="rounded-card bg-paper p-5 shadow-soft">
            <p className="text-xs font-bold uppercase tracking-wide text-slice">
              {g.phase === "answer" ? (answering ? "Answer privately" : `${names[g.current.answerer]} is answering…`) : g.phase === "guess" ? (answering ? `${names[them]} is guessing…` : `Guess ${names[g.current.answerer]}'s answer`) : "Reveal"}
            </p>
            <h2 className="mt-1 text-xl font-extrabold leading-snug">{g.q.question}</h2>
            {g.phase === "reveal" && <p className="mt-1 text-sm text-ink-soft">{names[g.current.answerer]} answered</p>}
          </div>

          {(g.phase === "answer" && answering) || (g.phase === "guess" && !answering) ? (
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Options">
              {g.q.options.map((o, i) => (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  key={o}
                  onClick={() => api.dispatch(g.phase === "answer" ? { type: "answer", idx: i, text: o } : { type: "guess", idx: i })}
                  className="min-h-20 rounded-card border border-line bg-paper p-3 text-left text-[15px] font-semibold shadow-soft hover:border-slice"
                >
                  {o}
                </motion.button>
              ))}
            </div>
          ) : g.phase === "reveal" ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                {g.q.options.map((o, i) => (
                  <div
                    key={o}
                    className={`min-h-16 rounded-card border p-3 text-sm font-semibold ${i === g.current.answerIdx ? "border-slice bg-slice-soft" : "border-line bg-paper opacity-60"}`}
                  >
                    {o}
                    {i === g.current.guessIdx && <span className="ml-1 text-xs">{g.current.correct ? "✓ guessed!" : "← guess"}</span>}
                  </div>
                ))}
              </div>
              {g.current.answerIdx === -1 && (
                <div className="rounded-card border border-slice bg-slice-soft p-3 text-sm font-semibold">✍️ “{g.current.answer}”</div>
              )}
              <motion.p initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="text-center text-sm font-bold">
                {g.current.correct ? `🎉 ${names[them === g.current.answerer ? me : them]} knows them already!` : "Not quite — now you know!"}
              </motion.p>
              <div className="rounded-card bg-ink p-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
                  {answering ? `${names[them]}'s follow-up for you` : `Follow-up · ask ${names[g.current.answerer]}`}
                </p>
                {g.current.followUp ? <p className="mt-1 text-[15px] font-semibold">{g.current.followUp}</p> : <Spinner />}
                {!answering && g.current.followUp && !g.current.asked && (
                  <Button className="mt-3 w-full" onClick={ask}>
                    Ask it
                  </Button>
                )}
                {g.current.asked && <p className="mt-2 text-xs opacity-80">{answering ? "Reply in the chat below 👇" : "Asked! Chat below 👇"}</p>}
              </div>
              <Button variant="secondary" onClick={() => api.dispatch({ type: "next" })}>
                {g.half === 0 ? "Swap: same question, other way round →" : g.round + 1 >= ROUNDS ? "Finish" : "Next question →"}
              </Button>
            </div>
          ) : (
            <div className="grid place-items-center py-8 text-sm text-ink-soft">
              <Spinner /> <span className="mt-2">Waiting for {names[g.phase === "answer" ? g.current.answerer : them]}…</span>
            </div>
          )}

          {g.phase === "answer" && answering && (
            <div>
              {showCustom ? (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitCustom();
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Your own answer"
                    className="min-h-11 flex-1 rounded-full border border-line bg-paper px-4 text-sm outline-none focus:border-slice"
                    value={custom}
                    maxLength={60}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder="Write your own…"
                  />
                  <Button type="submit">Lock in</Button>
                </form>
              ) : (
                <button className="min-h-11 w-full text-sm font-semibold text-ink-soft underline underline-offset-4" onClick={() => setShowCustom(true)}>
                  None of these — write my own
                </button>
              )}
              {warn && (
                <p role="alert" className="mt-1 text-xs text-[#b3261e]">
                  {warn}
                </p>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <GameChat api={api} session={session} />
    </div>
  );
}

export const guessModule: GameModule<GState, GAction> = {
  def: guessDef,
  View,
  winner: (g, names) => (g.scores[0] === g.scores[1] ? undefined : names[g.scores[0] > g.scores[1] ? 0 : 1]),
  learned: (g) => g.history.flatMap((h) => h.halves.map((x) => `${h.q.question} ${strip(x.answer ?? "")}`)),
};
