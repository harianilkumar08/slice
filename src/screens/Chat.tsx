import { useEffect, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { SafetyButton } from "../components/Safety";
import { TopBar } from "../components/ui";
import { botReply, moderate } from "../lib/ai";
import { actions, partnerOf, useStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import { Avatar } from "./Matches";

const SOURCE_LABEL: Record<string, string> = { guess: "🔮 Guess My Life", otherside: "🔥💧 The Other Side", story: "📖 Story Tiles", invite: "📍 Date invite" };

export function MessageInput({ onSend, placeholder = "Say something kind…" }: { onSend: (t: string) => void; placeholder?: string }) {
  const [text, setText] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    const verdict = await moderate(t);
    setBusy(false);
    if (!verdict.allowed) {
      setWarning(verdict.reason || "Let's keep it kind.");
      return;
    }
    setWarning(null);
    onSend(t);
    setText("");
  }
  return (
    <div className="border-t border-line bg-paper p-3">
      {warning && (
        <p role="alert" className="mb-2 rounded-2xl bg-[#fdecea] px-3 py-2 text-xs font-semibold text-[#b3261e]">
          {warning}
        </p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          aria-label="Message"
          className="min-h-11 flex-1 rounded-full border border-line bg-cream px-4 text-[15px] outline-none focus:border-slice"
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
        />
        <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="grid size-11 place-items-center rounded-full bg-slice text-white disabled:opacity-40">
          ➤
        </button>
      </form>
    </div>
  );
}

export default function Chat() {
  const { id } = useParams();
  const s = useStore((x) => x);
  const m = s.matches.find((x) => x.id === id);
  const p = m ? partnerOf(s, m) : undefined;
  const msgs = s.messages.filter((x) => x.matchId === id);
  const endRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length, typing]);

  // Realtime: listen for messages on this match when Supabase is configured.
  useEffect(() => {
    if (!supabase || !id) return;
    const ch = supabase
      .channel(`chat:${id}`)
      .on("broadcast", { event: "msg" }, ({ payload }) => {
        if (payload.fromId !== s.me?.id) actions.addMessage({ matchId: id, fromId: payload.fromId, text: payload.text, source: "chat" });
      })
      .subscribe();
    return () => {
      void supabase!.removeChannel(ch);
    };
  }, [id, s.me?.id]);

  if (!m || !p) return <Navigate to="/matches" replace />;

  async function send(text: string) {
    actions.addMessage({ matchId: m!.id, fromId: s.me!.id, text, source: "chat" });
    void supabase?.channel(`chat:${m!.id}`).send({ type: "broadcast", event: "msg", payload: { fromId: s.me!.id, text } });
    if (s.demoMode && p!.isSeed) {
      setTyping(true);
      const r = await botReply(`${p!.name}, ${p!.age}, ${p!.bio ?? ""} Interests: ${p!.interests.join(", ")}`, text, "Chatting after playing a game together on a dating app.");
      setTimeout(() => {
        setTyping(false);
        actions.addMessage({ matchId: m!.id, fromId: p!.id, text: r.reply, source: "chat" });
      }, 900);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar
        back={`/match/${m.id}`}
        title={
          <span className="flex items-center gap-2">
            <Avatar p={p} size={36} />
            {p.name}
          </span>
        }
        right={<SafetyButton profileId={p.id} name={p.name} />}
      />
      <div className="flex-1 overflow-y-auto px-4 pb-4" aria-live="polite">
        {msgs.length === 0 && <p className="mt-10 text-center text-sm text-ink-soft">Messages you send during games show up here too.</p>}
        {msgs.map((x, i) => {
          const mine = x.fromId === s.me!.id;
          const showSource = x.source && x.source !== "chat" && msgs[i - 1]?.source !== x.source;
          return (
            <div key={x.id}>
              {showSource && <div className="my-3 text-center text-[11px] font-semibold uppercase tracking-wide text-ink-soft">{SOURCE_LABEL[x.source!]}</div>}
              <div className={`my-1 flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[78%] rounded-3xl px-4 py-2 text-[15px] ${mine ? "rounded-br-md bg-slice text-white" : "rounded-bl-md bg-paper shadow-soft"}`}>{x.text}</div>
              </div>
            </div>
          );
        })}
        {typing && <div className="my-1 w-16 rounded-3xl bg-paper px-4 py-2 text-ink-soft shadow-soft">…</div>}
        <div ref={endRef} />
      </div>
      <MessageInput onSend={send} />
    </div>
  );
}
