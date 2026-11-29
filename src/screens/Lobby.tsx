import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { SafetyButton } from "../components/Safety";
import { SlicePhoto } from "../components/SlicePhoto";
import { Button, Card, Pill, Sheet, TopBar } from "../components/ui";
import { GAMES, GAME_ORDER } from "../games/catalog";
import { compatibility } from "../lib/compat";
import { hasSupabase } from "../lib/supabase";
import { actions, partnerOf, useStore } from "../lib/store";
import type { GameType } from "../lib/types";
import { Avatar } from "./Matches";

export default function Lobby() {
  const { id } = useParams();
  const nav = useNavigate();
  const s = useStore((x) => x);
  const m = s.matches.find((x) => x.id === id);
  const [invite, setInvite] = useState<{ game: GameType; room: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (m) actions.markMatchSeen(m.id);
  }, [m]);

  if (!m) return <Navigate to="/matches" replace />;
  const p = partnerOf(s, m);
  if (!p) return <Navigate to="/matches" replace />;
  const facts = s.facts.filter((f) => f.matchId === m.id);
  const played = s.games.filter((g) => g.matchId === m.id && g.endedAt);
  const keepsakes = played.filter((g) => g.keepsake);
  const slices = s.slices.filter((x) => x.userId === p.id);
  const unlocked = m.gamesCompleted > 0;
  const c = compatibility(s.me!.quiz, p.quiz);
  const inviteUrl = invite ? `${location.origin}/join/${invite.room}?game=${invite.game}&host=${encodeURIComponent(s.me!.name)}` : "";

  return (
    <div className="pb-8">
      <TopBar
        back="/matches"
        title={
          <span className="flex items-center gap-2">
            <Avatar p={p} size={36} /> {p.name}
          </span>
        }
        sub={`${c.overall}% compatible · ${p.city}`}
        right={<SafetyButton profileId={p.id} name={p.name} />}
      />
      <div className="flex flex-col gap-3 px-4">
        <h2 className="mt-1 text-sm font-bold">Pick a game · 5 min max</h2>
        {GAME_ORDER.map((g) => {
          const done = played.some((x) => x.gameType === g);
          return (
            <Card key={g} className="p-4">
              <div className="flex items-start gap-3">
                <span className="text-3xl" aria-hidden>
                  {GAMES[g].emoji}
                </span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{GAMES[g].title}</h3>
                    {done && <Pill tone="sage">Played ✓</Pill>}
                  </div>
                  <p className="text-sm">{GAMES[g].tagline}</p>
                  <p className="mt-1 text-xs text-ink-soft">💡 {GAMES[g].why}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => (s.demoMode ? nav(`/game/${m.id}/${g}`) : setInvite({ game: g, room: Math.random().toString(36).slice(2, 8) }))}
                >
                  Play with {p.name}
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Play ${GAMES[g].title} with someone in another tab`}
                  onClick={() => setInvite({ game: g, room: Math.random().toString(36).slice(2, 8) })}
                >
                  2-tab
                </Button>
              </div>
            </Card>
          );
        })}

        <Link to={`/chat/${m.id}`}>
          <Button variant="secondary" className="w-full">
            💬 Open chat
          </Button>
        </Link>

        <Card className="p-4">
          <h2 className="font-bold">What we learned</h2>
          <p className="text-xs text-ink-soft">Only things you both said out loud in games — never guesses or labels.</p>
          {facts.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">Nothing yet. Play Guess My Life to fill this in.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {facts.map((f) => (
                <li key={f.id} className="rounded-2xl bg-cream px-3 py-2 text-sm">
                  {f.aboutUserId === "both" ? "🧡 " : f.aboutUserId === s.me!.id ? "🙋 " : "👤 "}
                  {f.fact}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {keepsakes.length > 0 && (
          <Card className="p-4">
            <h2 className="font-bold">Story keepsakes</h2>
            {keepsakes.map((g) => (
              <div key={g.id} className="mt-3 rounded-2xl bg-slice-soft p-3">
                <div className="font-bold">{g.keepsake!.title}</div>
                <p className="mt-1 text-sm">{g.keepsake!.recap}</p>
              </div>
            ))}
          </Card>
        )}

        <Card className="p-4">
          <h2 className="font-bold">{p.name}'s slices</h2>
          <p className="text-xs text-ink-soft">{unlocked ? "Unlocked — you've played together." : "Blurred until you finish a game together."}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {slices.slice(0, 6).map((x) => (
              <SlicePhoto key={x.id} main={x.mediaUrl} kind={x.kind} slot={unlocked ? x.slot : undefined} locked={!unlocked} lockHint="Play to unlock" caption={unlocked ? x.caption : undefined} className="aspect-[3/4]" />
            ))}
          </div>
        </Card>
      </div>

      <Sheet open={!!invite} onClose={() => setInvite(null)} title="Play in two tabs">
        {invite && (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-ink-soft">
              Open this link in a second browser tab{hasSupabase ? " or on another device" : ""} to play {GAMES[invite.game].title} as two real people.
              {hasSupabase ? " Synced over Supabase Realtime." : " (Same browser only until Supabase is configured.)"}
            </p>
            <code className="break-all rounded-2xl bg-cream p-3 text-xs">{inviteUrl}</code>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  void navigator.clipboard?.writeText(inviteUrl);
                  setCopied(true);
                }}
              >
                {copied ? "Copied!" : "Copy link"}
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => window.open(inviteUrl, "_blank")}
              >
                Open tab
              </Button>
            </div>
            <Button onClick={() => nav(`/game/${m.id}/${invite.game}?room=${invite.room}`)}>Start as host</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
