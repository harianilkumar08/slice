import { motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button, Card, Pill, Spinner } from "../components/ui";
import { GAMES } from "../games/catalog";
import { GAME_CAP_MS, useGameSession, type Mode, type PlayerIdx, type Session } from "../games/framework";
import { guessModule } from "../games/guess/GuessMyLife";
import { otherSideModule } from "../games/otherside/OtherSide";
import { storyModule } from "../games/story/StoryTiles";
import type { GameModule } from "../games/types";
import { irlNudge, storyRecap } from "../lib/ai";
import { compatibility } from "../lib/compat";
import { actions, partnerOf, useStore } from "../lib/store";
import type { GameType, Match, Profile } from "../lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const MODULES: Record<GameType, GameModule<any, any>> = { guess: guessModule, story: storyModule, otherside: otherSideModule };

function Countdown({ startedAt }: { startedAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = startedAt ? Math.max(0, GAME_CAP_MS - (now - startedAt)) : GAME_CAP_MS;
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const low = left < 60_000;
  return (
    <span role="timer" aria-label={`${m} minutes ${s} seconds left`} className={`rounded-full px-3 py-1 text-sm font-bold tabular-nums ${low ? "bg-[#fdecea] text-[#b3261e]" : "bg-paper shadow-soft"}`}>
      ⏱ {m}:{String(s).padStart(2, "0")}
    </span>
  );
}

export interface RoomProps {
  gameType: GameType;
  mode: Mode;
  room?: string;
  myName: string;
  partnerName: string;
  me?: Profile;
  partner?: Profile;
  match?: Match;
}

export function Room({ gameType, mode, room, myName, partnerName, me, partner, match }: RoomProps) {
  const nav = useNavigate();
  const mod = MODULES[gameType];
  const api = useGameSession(mod.def, { mode, room, myName, partnerName });
  const session = api.session as Session<unknown> | null;
  const isOwner = mode !== "guest";
  const recordId = useRef<string | null>(null);
  const savedChat = useRef(0);
  const finished = useRef(false);

  // Owner creates a game record once the session has started.
  useEffect(() => {
    if (isOwner && match && session?.meta.startedAt && !recordId.current) recordId.current = actions.startGame(match.id, gameType).id;
  }, [isOwner, match, session?.meta.startedAt, gameType]);

  // Mirror in-game chat into the match chat.
  useEffect(() => {
    if (!isOwner || !match || !session || !me) return;
    const chat = session.meta.chat;
    for (let i = savedChat.current; i < chat.length; i++) {
      const c = chat[i];
      if (c.by === "system") continue;
      actions.addMessage({ matchId: match.id, fromId: c.by === 0 ? me.id : partner?.id ?? "partner", text: c.text, source: gameType, at: c.at });
    }
    savedChat.current = chat.length;
  }, [isOwner, match, session, me, partner, gameType]);

  const onFact = useCallback(
    (about: PlayerIdx | "both", text: string) => {
      if (!isOwner || !match || !me) return;
      actions.addFact({ matchId: match.id, aboutUserId: about === "both" ? "both" : about === 0 ? me.id : partner?.id ?? "partner", fact: `${about === "both" ? "" : `${session?.meta.names[about]}: `}${text}`, source: gameType });
    },
    [isOwner, match, me, partner, gameType, session?.meta.names],
  );

  // Bot rates after you do.
  useEffect(() => {
    if (mode !== "bot" || !session?.meta.ended || session.meta.ratings[1] !== null || session.meta.ratings[0] === null) return;
    const t = setTimeout(() => api.rate(Math.random() > 0.3 ? 5 : 4, 1), 900);
    return () => clearTimeout(t);
  }, [mode, session, api]);

  // Save the finished game record as soon as it ends (quits don't unlock slices).
  const rated = useRef(false);
  useEffect(() => {
    if (!isOwner || !session?.meta.ended || !recordId.current) return;
    const id = recordId.current;
    const stats = { turns: session.meta.turns, messages: session.meta.chat.filter((c) => c.by !== "system").length };
    if (!finished.current) {
      finished.current = true;
      const completed = session.meta.endReason !== "quit";
      const ks = mod.keepsake?.(session.game);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = session.game as any;
      if (ks || gameType !== "story" || !g.lines?.length) actions.finishGame(id, { ...stats, keepsake: ks }, completed);
      else {
        // Story ran out of time before the recap: still write one so there's a keepsake.
        const lines = g.lines.map((l: { by: PlayerIdx; text: string }) => ({ by: session.meta.names[l.by], text: l.text }));
        actions.finishGame(id, stats, completed);
        void storyRecap(g.scenario ?? "", lines).then((rc) => actions.updateGame(id, { keepsake: { title: rc.title, recap: rc.recap, lines: lines.map((l: { text: string }) => l.text) } }));
      }
    }
    const r = session.meta.ratings;
    if (!rated.current && r[0] !== null && r[1] !== null) {
      rated.current = true;
      actions.updateGame(id, { ...stats, ratings: { [me?.id ?? "me"]: r[0], [partner?.id ?? "partner"]: r[1] } });
    }
  }, [isOwner, session, me, partner, mod, gameType]);

  if (!session) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner />
          <p className="text-sm text-ink-soft">Connecting to your partner's game…</p>
        </div>
      </div>
    );
  }

  const View = mod.View;
  const waiting = mode === "host" && !api.connected && !session.meta.startedAt;

  return (
    <div className="relative flex min-h-full flex-col px-4 pb-4">
      <header className="sticky top-0 z-20 -mx-4 flex items-center gap-2 bg-cream/90 px-4 py-3 backdrop-blur">
        <button
          aria-label="Leave game"
          className="grid size-11 place-items-center rounded-full text-xl hover:bg-slice-soft"
          onClick={() => (session.meta.ended || !session.meta.startedAt ? nav(match ? `/match/${match.id}` : "/") : api.end("quit"))}
        >
          ✕
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-extrabold">
            {GAMES[gameType].emoji} {GAMES[gameType].title}
          </h1>
          <p className="truncate text-xs text-ink-soft">
            with {session.meta.names[(1 - api.me) as PlayerIdx]}
            {mode !== "bot" && ` · ${api.connected ? "🟢 live" : "⚪ offline"}${api.transportKind ? ` (${api.transportKind === "supabase" ? "Supabase Realtime" : "this browser"})` : ""}`}
          </p>
        </div>
        {!session.meta.ended && <Countdown startedAt={session.meta.startedAt} />}
      </header>

      {waiting ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <Spinner />
          <p className="font-semibold">Waiting for your partner to join…</p>
          <p className="text-sm text-ink-soft">Room code: <code className="font-bold">{room}</code></p>
          <p className="text-xs text-ink-soft">The 5-minute timer starts when they arrive.</p>
        </div>
      ) : session.meta.ended ? (
        <EndScreen session={session} api={api} mod={mod} gameType={gameType} me={me} partner={partner} match={match} />
      ) : (
        <View api={api} session={session} isOwner={isOwner} bot={mode === "bot"} partner={partner} me={me} onFact={onFact} />
      )}
    </div>
  );
}

function EndScreen({
  session,
  api,
  mod,
  gameType,
  me,
  partner,
  match,
}: {
  session: Session<unknown>;
  api: ReturnType<typeof useGameSession<unknown, unknown>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mod: GameModule<any, any>;
  gameType: GameType;
  me?: Profile;
  partner?: Profile;
  match?: Match;
}) {
  const nav = useNavigate();
  const myIdx = api.me;
  const otherIdx = (1 - myIdx) as PlayerIdx;
  const names = session.meta.names;
  const myRating = session.meta.ratings[myIdx];
  const theirRating = session.meta.ratings[otherIdx];
  const facts = useStore((s) => (match ? s.facts.filter((f) => f.matchId === match.id) : []));
  const [nudge, setNudge] = useState<{ title: string; pitch: string; invite: string } | null>(null);
  const [sent, setSent] = useState(false);
  const winner = mod.winner?.(session.game, names);
  const ks = mod.keepsake?.(session.game);

  useEffect(() => {
    if (myRating === null) return;
    const shared = me && partner ? [...compatibility(me.quiz, partner.quiz).pills, ...me.interests.filter((i) => partner.interests.includes(i))] : [];
    const interests = [...(me?.interests ?? []), ...(partner?.interests ?? [])].slice(0, 6);
    void irlNudge(
      { city: me?.city ?? partner?.city ?? "your city", shared: [...shared, ...interests], learned: facts.map((f) => f.fact).slice(0, 8), game: GAMES[gameType].title, winner },
      names[otherIdx],
    ).then(setNudge);
  }, [myRating, me, partner, facts, gameType, winner, names, otherIdx]);

  const title = session.meta.endReason === "time" ? "Time's up! ⏱" : session.meta.endReason === "quit" ? "Game ended" : "You did it! 🎉";

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-3 pt-2">
      <Card className="p-5 text-center">
        <h2 className="text-2xl font-extrabold">{title}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {session.meta.turns} turns · {session.meta.chat.filter((c) => c.by !== "system").length} messages
          {winner ? ` · ${winner} guessed best` : ""}
        </p>
        {ks && (
          <div className="mt-3 rounded-2xl bg-slice-soft p-3 text-left">
            <p className="font-bold">📖 {ks.title}</p>
            <p className="mt-1 text-sm">{ks.recap}</p>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="text-center font-bold">Did you enjoy this?</h3>
        <div className="mt-3 flex justify-center gap-1" role="radiogroup" aria-label="Rate the game from 1 to 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              role="radio"
              aria-checked={myRating === n}
              aria-label={`${n} out of 5`}
              disabled={myRating !== null}
              onClick={() => api.rate(n)}
              className={`grid size-12 place-items-center rounded-full text-2xl transition-transform ${myRating !== null && n <= myRating ? "scale-110" : "opacity-40 grayscale"} disabled:cursor-default`}
            >
              🧡
            </button>
          ))}
        </div>
        {myRating !== null && (
          <p className="mt-2 text-center text-sm text-ink-soft" aria-live="polite">
            {theirRating === null
              ? `Waiting for ${names[otherIdx]}…`
              : myRating >= 4 && theirRating >= 4
                ? `You both enjoyed it 🧡`
                : `${names[otherIdx]} rated it ${theirRating}/5. Thanks for playing!`}
          </p>
        )}
      </Card>

      {myRating !== null && facts.length > 0 && (
        <Card className="p-5">
          <h3 className="font-bold">What you learned</h3>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {facts.slice(-5).map((f) => (
              <li key={f.id}>• {f.fact}</li>
            ))}
          </ul>
        </Card>
      )}

      {myRating !== null && (
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-slice to-[#ffa585] p-5 text-white">
            <p className="text-xs font-bold uppercase tracking-wide opacity-90">Take it IRL</p>
            {nudge ? (
              <>
                <h3 className="mt-1 text-xl font-extrabold">{nudge.title}</h3>
                <p className="mt-1 text-sm">{nudge.pitch}</p>
              </>
            ) : (
              <div className="mt-2">
                <Spinner />
              </div>
            )}
          </div>
          {nudge && (
            <div className="p-4">
              <p className="rounded-2xl bg-cream p-3 text-sm">“{nudge.invite}”</p>
              {match && me ? (
                <Button
                  className="mt-3 w-full"
                  disabled={sent}
                  onClick={() => {
                    actions.addMessage({ matchId: match.id, fromId: me.id, text: nudge.invite, source: "invite" });
                    setSent(true);
                    if (partner?.isSeed) setTimeout(() => actions.addMessage({ matchId: match.id, fromId: partner.id, text: "Yes!! That sounds perfect. Saturday morning? ☕", source: "invite" }), 1500);
                  }}
                >
                  {sent ? "Invite sent ✓" : "Send invite"}
                </Button>
              ) : (
                <p className="mt-2 text-center text-xs text-ink-soft">Send this from your own Slice chat.</p>
              )}
            </div>
          )}
        </Card>
      )}

      {match && (
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => nav(`/match/${match.id}`)}>
            Play another
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => nav(`/chat/${match.id}`)}>
            Open chat
          </Button>
        </div>
      )}
      <p className="text-center text-[11px] text-ink-soft">Slice never turns gameplay into personality labels — just what you said and whether you both had fun.</p>
      {api.mode === "guest" && <Pill tone="plain">Guest session · nothing is saved on this tab</Pill>}
    </motion.div>
  );
}

export default function GameRoom() {
  const { matchId, game } = useParams();
  const [params] = useSearchParams();
  const s = useStore((x) => x);
  const match = s.matches.find((m) => m.id === matchId);
  const gameType = game as GameType;
  if (!match || !MODULES[gameType]) return <Navigate to="/matches" replace />;
  const partner = partnerOf(s, match);
  const room = params.get("room") ?? undefined;
  const mode: Mode = room ? "host" : "bot";
  return <Room key={`${matchId}-${game}-${room ?? "bot"}`} gameType={gameType} mode={mode} room={room} myName={s.me!.name} partnerName={partner?.name ?? "Partner"} me={s.me!} partner={partner} match={match} />;
}
