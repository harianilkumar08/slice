import { useEffect, useRef } from "react";
import { MessageInput } from "../screens/Chat";
import type { Session, SessionApi } from "./framework";

/** Compact in-game chat; everything said here is also saved to the match chat. */
export function GameChat<G, A>({ api, session }: { api: SessionApi<G, A>; session: Session<G> }) {
  const lines = session.meta.chat.filter((c) => c.by !== "system");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lines.length]);
  return (
    <section aria-label="Game chat" className="-mx-4 mt-auto">
      {lines.length > 0 && (
        <div className="flex max-h-40 flex-col gap-1 overflow-y-auto px-4 pb-2" aria-live="polite">
          {lines.slice(-8).map((c, i) => (
            <p key={`${c.at}-${i}`} className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${c.by === api.me ? "self-end bg-slice text-white" : "self-start bg-paper shadow-soft"}`}>
              {c.by !== api.me && <b>{session.meta.names[c.by as 0 | 1]}: </b>}
              {c.text}
            </p>
          ))}
          <div ref={endRef} />
        </div>
      )}
      <MessageInput onSend={(t) => api.chat(t)} placeholder="Chat while you play…" />
    </section>
  );
}
