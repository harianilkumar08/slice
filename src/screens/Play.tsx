import { Link } from "react-router-dom";
import { Button, Card, Empty, Pill, TopBar } from "../components/ui";
import { GAMES, GAME_ORDER } from "../games/catalog";
import { partnerOf, useStore } from "../lib/store";
import { Avatar } from "./Matches";

export default function Play() {
  const s = useStore((x) => x);
  const matches = s.matches.filter((m) => partnerOf(s, m));
  return (
    <div className="pb-6">
      <TopBar title="Play" sub="Three short games. 5 minutes max." />
      <div className="flex flex-col gap-3 px-4">
        {GAME_ORDER.map((g) => (
          <Card key={g} className="p-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                {GAMES[g].emoji}
              </span>
              <div>
                <h2 className="font-bold">{GAMES[g].title}</h2>
                <p className="text-xs text-ink-soft">{GAMES[g].mode}</p>
              </div>
            </div>
            <p className="mt-2 text-sm">{GAMES[g].tagline}</p>
            <p className="mt-1 text-xs text-ink-soft">Why: {GAMES[g].why}</p>
          </Card>
        ))}
        <h2 className="mt-3 text-sm font-bold">Who do you want to play with?</h2>
        {matches.length === 0 ? (
          <Empty emoji="🎲" title="Match with someone first" action={<Link to="/discover"><Button>Discover</Button></Link>} />
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
            {matches.map((m) => {
              const p = partnerOf(s, m)!;
              return (
                <Link key={m.id} to={`/match/${m.id}`} className="flex w-24 shrink-0 flex-col items-center gap-1 rounded-card bg-paper p-3 shadow-soft">
                  <Avatar p={p} size={52} />
                  <span className="text-sm font-semibold">{p.name}</span>
                  <Pill tone="plain">{m.gamesCompleted} played</Pill>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
