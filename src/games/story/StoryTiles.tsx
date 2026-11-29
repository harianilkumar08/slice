import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Button, Spinner } from "../../components/ui";
import { botStoryLine, moderate, storyRecap, twistCard } from "../../lib/ai";
import type { GameModule, GameViewProps } from "../types";
import { MAX_LINES, REACTIONS, storyDef, tilesUsed, type SAction, type SState } from "./logic";

const TWIST_AFTER = [3, 6];

function View({ api, session, isOwner, bot }: GameViewProps<SState, SAction>) {
  const g = session.game;
  const names = session.meta.names;
  const me = api.me;
  const myTurn = g.turn === me && g.phase === "write";
  const [text, setText] = useState("");
  const [buildsOn, setBuildsOn] = useState<number | undefined>();
  const [warn, setWarn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const twistRef = useRef(-1);
  const recapRef = useRef(false);
  const botRef = useRef(-1);
  const endRef = useRef<HTMLDivElement>(null);
  const used = tilesUsed(text, g.hands[me]);
  const twist = g.twists[g.twists.length - 1];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [g.lines.length, g.twists.length]);

  // Owner: twist cards after lines 3 and 6.
  useEffect(() => {
    if (!isOwner || !g.scenario || g.phase !== "write") return;
    const n = g.lines.length;
    if (!TWIST_AFTER.includes(n) || twistRef.current === n || g.twists.some((t) => t.afterLine === n)) return;
    twistRef.current = n;
    void twistCard(g.scenario, g.lines.map((l) => l.text)).then((t) => api.dispatch({ type: "twist", text: t.twist, choices: t.choices }));
  }, [isOwner, g.scenario, g.phase, g.lines, g.twists, api]);

  // Owner: write the recap + title once the story is complete.
  useEffect(() => {
    if (!isOwner || g.phase !== "recap" || recapRef.current) return;
    recapRef.current = true;
    void storyRecap(g.scenario ?? "", g.lines.map((l) => ({ by: names[l.by], text: l.text }))).then((r) => api.dispatch({ type: "recap", ...r }));
  }, [isOwner, g.phase, g.scenario, g.lines, names, api]);

  // Bot partner.
  const gRef = useRef(g);
  gRef.current = g;
  useEffect(() => {
    if (!bot || g.phase !== "write" || g.turn !== 1) return;
    const n = g.lines.length;
    const t = setTimeout(async () => {
      if (botRef.current === n) return;
      botRef.current = n;
      const cur = gRef.current;
      const hand = cur.hands[1];
      const last = cur.twists[cur.twists.length - 1];
      const r = await botStoryLine(cur.scenario ?? "", cur.lines.map((l) => l.text), hand, last && last.afterLine === n ? last.chosen ?? last.text : undefined);
      let line = r.line;
      if (!tilesUsed(line, hand).length) line = `${line.replace(/\.$/, "")} — with a ${hand[0]}.`;
      api.botDispatch({ type: "addLine", text: line });
      if (Math.random() > 0.5 && n) api.botDispatch({ type: "react", line: n - 1, emoji: REACTIONS[Math.floor(Math.random() * 2)] });
    }, 1500);
    return () => clearTimeout(t);
  }, [bot, g.phase, g.turn, g.lines.length, api]);

  // Bot picks a twist direction sometimes.
  useEffect(() => {
    if (!bot || !twist || twist.chosen || g.turn !== 1) return;
    const t = setTimeout(() => api.botDispatch({ type: "chooseTwist", choice: twist.choices[0] }), 900);
    return () => clearTimeout(t);
  }, [bot, twist, g.turn, api]);

  async function submit() {
    const t = text.trim();
    if (!t || !used.length) return;
    setBusy(true);
    const v = await moderate(t);
    setBusy(false);
    if (!v.allowed) return setWarn(v.reason);
    setWarn(null);
    api.dispatch({ type: "addLine", text: t, buildsOn });
    setText("");
    setBuildsOn(undefined);
  }

  function addTile(w: string) {
    setText((t) => (t.toLowerCase().includes(w) ? t : `${t}${t && !t.endsWith(" ") ? " " : ""}${w} `));
  }

  if (g.phase === "pick") {
    return (
      <div className="flex flex-1 flex-col gap-3">
        <div className="rounded-card bg-paper p-5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wide text-slice">Scenario card</p>
          <h2 className="mt-1 text-xl font-extrabold">Pick your story</h2>
          <p className="text-sm text-ink-soft">Take turns adding a line using your word tiles. No scores, no spelling police.</p>
        </div>
        {g.scenarioOptions.map((s, i) => (
          <motion.button
            key={s}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { delay: i * 0.08 } }}
            whileTap={{ scale: 0.98 }}
            onClick={() => api.dispatch({ type: "pickScenario", scenario: s })}
            className="min-h-16 rounded-card border-2 border-dashed border-slice/40 bg-paper p-4 text-left text-[17px] font-bold shadow-soft hover:border-slice"
          >
            🃏 {s}
          </motion.button>
        ))}
      </div>
    );
  }

  if (g.phase === "recap" || g.phase === "done") {
    return (
      <div className="flex flex-1 flex-col gap-3">
        {g.recap ? (
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-card bg-gradient-to-br from-slice-soft to-paper p-5 shadow-soft">
            <div className="text-4xl" aria-hidden>
              {g.recap.emoji}
            </div>
            <h2 className="mt-2 text-2xl font-extrabold">{g.recap.title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed">{g.recap.recap}</p>
            <p className="mt-3 text-xs text-ink-soft">Saved to your match as a keepsake.</p>
          </motion.div>
        ) : (
          <div className="grid place-items-center gap-2 py-10 text-sm text-ink-soft">
            <Spinner /> Writing your story's title…
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="rounded-2xl bg-ink px-4 py-2 text-sm font-bold text-white">🃏 {g.scenario}</div>
      <ol className="flex flex-col gap-2" aria-label="Story so far">
        {g.lines.map((l, i) => (
          <li key={i}>
            {g.twists
              .filter((t) => t.afterLine === i)
              .map((t) => (
                <TwistCard key={t.afterLine} t={t} />
              ))}
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`rounded-card p-3 shadow-soft ${l.by === me ? "bg-slice-soft" : "bg-paper"}`}>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                {names[l.by]}
                {l.buildsOn !== undefined && ` · building on line ${l.buildsOn + 1}`}
              </div>
              <p className="text-[15px]">{l.text}</p>
              <div className="mt-2 flex items-center gap-1">
                {REACTIONS.map((e) => {
                  const who = l.reactions[e] ?? [];
                  return (
                    <button
                      key={e}
                      disabled={l.by === me}
                      aria-label={`React ${e}`}
                      aria-pressed={who.includes(me)}
                      onClick={() => api.dispatch({ type: "react", line: i, emoji: e })}
                      className={`min-h-9 min-w-9 rounded-full px-2 text-sm ${who.length ? "bg-white shadow-soft" : "opacity-50"} disabled:cursor-default`}
                    >
                      {e}
                      {who.length > 0 && <span className="ml-0.5 text-xs">{who.length}</span>}
                    </button>
                  );
                })}
                {l.by !== me && myTurn && (
                  <button className="ml-auto min-h-9 rounded-full px-3 text-xs font-semibold text-slice-dark hover:bg-white" onClick={() => setBuildsOn(i)}>
                    ↳ Build on this
                  </button>
                )}
              </div>
            </motion.div>
          </li>
        ))}
        {twist && twist.afterLine === g.lines.length && (
          <li>
            <TwistCard t={twist} onChoose={(c) => api.dispatch({ type: "chooseTwist", choice: c })} />
          </li>
        )}
      </ol>
      <div ref={endRef} />

      <div className="sticky bottom-0 -mx-4 mt-auto border-t border-line bg-cream/95 px-4 pb-2 pt-3 backdrop-blur">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink-soft">
          <span>{myTurn ? "Your line" : `${names[g.turn]} is writing…`}</span>
          <span>
            {g.lines.length}/{MAX_LINES} lines
          </span>
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Your word tiles">
          {g.hands[me].map((w) => (
            <button
              key={w}
              disabled={!myTurn}
              onClick={() => addTile(w)}
              className={`min-h-10 rounded-xl border-b-4 px-3 text-sm font-bold uppercase tracking-wide shadow-soft ${used.includes(w) ? "border-slice-dark bg-slice text-white" : "border-[#e2cfc2] bg-[#fff3e8] text-ink"} disabled:opacity-60`}
            >
              {w}
            </button>
          ))}
        </div>
        {myTurn ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <input
              aria-label="Your story line"
              className="min-h-11 flex-1 rounded-full border border-line bg-paper px-4 text-[15px] outline-none focus:border-slice"
              value={text}
              maxLength={160}
              onChange={(e) => setText(e.target.value)}
              placeholder={buildsOn !== undefined ? `Building on line ${buildsOn + 1}…` : "Tap tiles, then finish the sentence"}
            />
            <Button type="submit" disabled={!used.length || busy} className="!px-4">
              Add
            </Button>
          </form>
        ) : (
          <div className="flex justify-center py-2">
            <Spinner />
          </div>
        )}
        {myTurn && text && !used.length && <p className="mt-1 text-xs text-ink-soft">Use at least one tile.</p>}
        {warn && (
          <p role="alert" className="mt-1 text-xs text-[#b3261e]">
            {warn}
          </p>
        )}
        {g.lines.length >= 4 && myTurn && (
          <button className="mt-1 min-h-10 w-full text-xs font-semibold text-ink-soft underline" onClick={() => api.dispatch({ type: "wrapUp" })}>
            We're happy with it — wrap up the story
          </button>
        )}
      </div>
    </div>
  );
}

function TwistCard({ t, onChoose }: { t: { text: string; choices: string[]; chosen?: string }; onChoose?: (c: string) => void }) {
  return (
    <motion.div initial={{ rotate: -3, scale: 0.9, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} className="my-2 rounded-card border-2 border-sky bg-[#eef2fa] p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-sky">🌀 Twist card</p>
      <p className="text-[15px] font-semibold">{t.text}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {t.choices.map((c) => (
          <button
            key={c}
            disabled={!onChoose || !!t.chosen}
            onClick={() => onChoose?.(c)}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold ${t.chosen === c ? "bg-sky text-white" : "bg-white text-ink"} disabled:cursor-default`}
          >
            {c}
          </button>
        ))}
        {!t.chosen && onChoose && <span className="self-center text-[11px] text-ink-soft">(optional)</span>}
      </div>
    </motion.div>
  );
}

export const storyModule: GameModule<SState, SAction> = {
  def: storyDef,
  View,
  keepsake: (g) => (g.recap ? { title: g.recap.title, recap: g.recap.recap, lines: g.lines.map((l) => l.text) } : undefined),
};
