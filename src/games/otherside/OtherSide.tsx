import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui";
import { moderate } from "../../lib/ai";
import type { GameModule, GameViewProps } from "../types";
import { botIntro, botStep, parseHint, type BotGoal } from "./bot";
import { DOOR_SYMBOL, LEVELS } from "./levels";
import { doorOpen, otherSideDef, parsedLevel, type Char, type Dir, type OSAction, type OSState } from "./logic";

const CHAR: Record<Char, { emoji: string; name: string; color: string; ability: string }> = {
  ember: { emoji: "🔥", name: "Ember", color: "#F4A261", ability: "walks through fire · pushes blocks" },
  ripple: { emoji: "💧", name: "Ripple", color: "#5B7DB1", ability: "swims through water" },
};

const QUICK = ["Stand on a switch", "Hold that switch!", "Go through now!", "Head to the exit", "Wait there", "What do you see?"];

const TERRAIN_BG: Record<string, string> = { "#": "#8c7b70", ".": "#fbf3ec", "~": "#9cc5e8", "^": "#f6a07a", E: "#d8efd9" };

function View({ api, session, bot }: GameViewProps<OSState, OSAction>) {
  const g = session.game;
  const me = api.me;
  const p = parsedLevel(g.level);
  const lvl = LEVELS[g.level];
  const myChar = g.chars[me];
  const myView = g.views[me];
  const [text, setText] = useState("");
  const [warn, setWarn] = useState<string | null>(null);
  const goal = useRef<BotGoal>(null);
  const seenChat = useRef(0);
  const introLevel = useRef(-1);
  const gRef = useRef(g);
  gRef.current = g;

  // Keyboard controls.
  useEffect(() => {
    const map: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        api.dispatch({ type: "move", dir });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [api]);

  // Bot: say what only its view can see at the start of each level.
  const apiRef = useRef(api);
  apiRef.current = api;
  useEffect(() => {
    if (!bot || introLevel.current === g.level || g.justCompleted !== null) return;
    introLevel.current = g.level;
    goal.current = null;
    botIntro(gRef.current).forEach((l, i) => setTimeout(() => apiRef.current.chat(l, 1), 900 + i * 1400));
  }, [bot, g.level, g.justCompleted]);

  // Bot: read hints from your chat.
  useEffect(() => {
    if (!bot) return;
    const chat = session.meta.chat;
    for (let i = seenChat.current; i < chat.length; i++) {
      const line = chat[i];
      if (line.by !== 0) continue;
      if (/what do you see/i.test(line.text)) {
        botIntro(g).forEach((l, j) => setTimeout(() => api.chat(l, 1), 600 + j * 1200));
        continue;
      }
      const hint = parseHint(line.text);
      if (hint) {
        goal.current = hint;
        const reply = { switch: "On it — looking for a switch I can reach.", exit: "Heading for the exit!", wait: "Okay, staying put.", come: "Coming over!" }[hint];
        setTimeout(() => api.chat(reply!, 1), 500);
      } else {
        setTimeout(() => api.chat("Hmm, not sure — tell me to hold a switch, wait, or head to the exit?", 1), 700);
      }
    }
    seenChat.current = chat.length;
  }, [bot, session.meta.chat, g, api]);

  // Bot: slow, steady movement towards its goal.
  useEffect(() => {
    if (!bot) return;
    const id = setInterval(() => {
      const cur = gRef.current;
      if (cur.finished || cur.justCompleted !== null) return;
      const dir = botStep(cur, goal.current);
      if (dir) api.botDispatch({ type: "move", dir });
    }, 420);
    return () => clearInterval(id);
  }, [bot, api]);

  async function say(t: string) {
    const v = await moderate(t);
    if (!v.allowed) return setWarn(v.reason);
    setWarn(null);
    api.chat(t);
  }

  const cell = `calc((100% - ${p.w - 1}px) / ${p.w})`;
  const recent = session.meta.chat.slice(-6);
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "nearest" });
  }, [recent.length, session.meta.chat.length]);

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slice">
            Level {g.level + 1}/{LEVELS.length} · {lvl.name}
          </p>
          <p className="text-xs text-ink-soft">{lvl.intro}</p>
          <p className="mt-1 text-sm font-semibold">
            You're {CHAR[myChar].emoji} {CHAR[myChar].name} <span className="font-normal text-ink-soft">— {CHAR[myChar].ability}</span>
          </p>
        </div>
        <Button variant="ghost" className="!min-h-9 !px-3 text-xs" onClick={() => api.dispatch({ type: "reset" })}>
          ↺ Reset
        </Button>
      </div>

      <div className="rounded-2xl bg-[#eef2fa] px-3 py-2 text-xs">
        {myView === "scout" ? (
          <span>
            <b>🔭 Scout view:</b> you see hidden switches (◎) but not what they open. Describe where they are!
          </span>
        ) : (
          <div>
            <b>🗝 Keymaster view:</b> you see the door wiring, not the switches:
            <ul className="mt-1 list-none">
              {Object.entries(lvl.wiring).map(([id, w]) => (
                <li key={id}>
                  <span style={{ color: DOOR_SYMBOL[id]?.color }} className="font-bold">
                    {DOOR_SYMBOL[id]?.sym ?? "✕"}
                  </span>{" "}
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div
        role="grid"
        aria-label="Puzzle map"
        className="relative grid gap-px overflow-hidden rounded-2xl bg-[#e9ddd3] p-px"
        style={{ gridTemplateColumns: `repeat(${p.w}, ${cell})` }}
      >
        {p.terrain.flatMap((row, y) =>
          row.map((t, x) => {
            const plate = p.plates.find((pl) => pl.x === x && pl.y === y);
            const door = p.doors.find((d) => d.x === x && d.y === y);
            const block = g.blocks.some((b) => b.x === x && b.y === y);
            const open = door ? doorOpen(p, g, door.id, door) : false;
            const pressed = plate && (["ember", "ripple"] as Char[]).some((c) => g.pos[c].x === x && g.pos[c].y === y || g.blocks.some((b) => b.x === x && b.y === y));
            const sym = door ? DOOR_SYMBOL[door.id] : undefined;
            return (
              <div key={`${x}-${y}`} role="gridcell" className="relative aspect-square" style={{ background: TERRAIN_BG[t] ?? "#fbf3ec" }}>
                {t === "^" && <span className="absolute inset-0 grid place-items-center text-[10px] opacity-70">🔥</span>}
                {t === "~" && <span className="absolute inset-0 grid place-items-center text-[10px] opacity-60">〰</span>}
                {t === "E" && <span className="absolute inset-0 grid place-items-center text-xs">🏁</span>}
                {plate && myView === "scout" && (
                  <span className={`absolute inset-[18%] rounded-full border-2 border-dashed ${pressed ? "border-slice bg-slice/30" : "border-ink-soft/60"}`} aria-label="Hidden switch" />
                )}
                {door && (
                  <span
                    className="absolute inset-0 grid place-items-center text-xs font-black text-white transition-opacity"
                    style={{
                      background: myView === "keymaster" ? sym?.color : "#8a7f78",
                      opacity: open ? 0.25 : 1,
                    }}
                    aria-label={`${myView === "keymaster" ? sym?.name : ""} door ${open ? "open" : "closed"}`}
                  >
                    {myView === "keymaster" ? sym?.sym : "▮"}
                  </span>
                )}
                {block && <span className="absolute inset-[8%] rounded-md border-2 border-[#7a5230] bg-[#c08a5a]" aria-label="Block" />}
              </div>
            );
          }),
        )}
        {(["ember", "ripple"] as Char[]).map((c) => (
          <motion.div
            key={c}
            className="pointer-events-none absolute grid place-items-center"
            style={{ width: `calc(100% / ${p.w})`, aspectRatio: "1" }}
            animate={{ left: `calc(${g.pos[c].x} * 100% / ${p.w})`, top: `calc(${g.pos[c].y} * 100% / ${p.h})` }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            aria-label={`${CHAR[c].name}${g.chars[me] === c ? " (you)" : ""}`}
          >
            <span className={`grid size-[80%] place-items-center rounded-full text-sm shadow-soft ${g.chars[me] === c ? "ring-2 ring-ink" : ""}`} style={{ background: CHAR[c].color }}>
              {CHAR[c].emoji}
            </span>
          </motion.div>
        ))}
      </div>

      <div className="flex items-start gap-3">
        <div className="grid grid-cols-3 gap-1" aria-label="Move">
          <span />
          <DPad dir="up" label="↑" onMove={(d) => api.dispatch({ type: "move", dir: d })} />
          <span />
          <DPad dir="left" label="←" onMove={(d) => api.dispatch({ type: "move", dir: d })} />
          <DPad dir="down" label="↓" onMove={(d) => api.dispatch({ type: "move", dir: d })} />
          <DPad dir="right" label="→" onMove={(d) => api.dispatch({ type: "move", dir: d })} />
        </div>
        <div className="max-h-[152px] min-w-0 flex-1 overflow-y-auto" aria-live="polite">
          <div className="flex flex-col gap-1">
            {recent.map((c, i) => (
              <p key={`${c.at}-${i}`} className={`rounded-2xl px-3 py-1 text-xs leading-snug ${c.by === me ? "self-end bg-slice text-white" : "bg-paper shadow-soft"}`}>
                {c.by !== me && c.by !== "system" && <b>{session.meta.names[c.by]}: </b>}
                {c.text}
              </p>
            ))}
            {recent.length === 0 && <p className="text-xs text-ink-soft">Talk it through — you'll need each other.</p>}
            <div ref={chatEnd} />
          </div>
        </div>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4" aria-label="Quick chat">
        {QUICK.map((q) => (
          <button key={q} onClick={() => api.chat(q)} className="min-h-10 shrink-0 rounded-full border border-line bg-paper px-3 text-xs font-semibold shadow-soft">
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void say(text.trim());
          setText("");
        }}
      >
        <input
          aria-label="Message your partner"
          className="min-h-11 flex-1 rounded-full border border-line bg-paper px-4 text-sm outline-none focus:border-slice"
          value={text}
          maxLength={200}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. there's a switch past the fire"
        />
        <Button type="submit" className="!px-4">
          Send
        </Button>
      </form>
      {warn && (
        <p role="alert" className="text-xs text-[#b3261e]">
          {warn}
        </p>
      )}

      <AnimatePresence>
        {g.justCompleted !== null && !g.finished && (
          <motion.div className="absolute inset-0 z-30 grid place-items-center bg-black/30 p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="w-full rounded-card bg-paper p-5 text-center shadow-soft">
              <div className="text-4xl" aria-hidden>
                🎉
              </div>
              <h2 className="mt-1 text-xl font-extrabold">Level {g.justCompleted + 1} done!</h2>
              <p className="mt-1 text-sm text-ink-soft">Roles swap: you're now {CHAR[myChar].emoji} {CHAR[myChar].name} with the {myView === "scout" ? "Scout" : "Keymaster"} view.</p>
              <p className="mt-2 text-sm">{lvl.intro}</p>
              <Button className="mt-4 w-full" onClick={() => api.dispatch({ type: "ack" })}>
                Next level
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DPad({ dir, label, onMove }: { dir: Dir; label: string; onMove: (d: Dir) => void }) {
  return (
    <button aria-label={`Move ${dir}`} onClick={() => onMove(dir)} className="grid size-12 place-items-center rounded-2xl bg-paper text-lg font-bold shadow-soft active:bg-slice-soft">
      {label}
    </button>
  );
}

export const otherSideModule: GameModule<OSState, OSAction> = {
  def: otherSideDef,
  View,
};
