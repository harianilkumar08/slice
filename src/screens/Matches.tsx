import { Link } from "react-router-dom";
import { Button, Empty, Pill, TopBar, timeAgo } from "../components/ui";
import { useMediaUrl } from "../lib/media";
import { partnerOf, useStore } from "../lib/store";
import type { Profile } from "../lib/types";

export function Avatar({ p, size = 56 }: { p: Profile; size?: number }) {
  const src = useMediaUrl(p.rightNowInsetUrl ?? p.rightNowUrl);
  return <img src={src} alt="" className="shrink-0 rounded-full border-2 border-white object-cover shadow-soft" style={{ width: size, height: size }} />;
}

export default function Matches() {
  const s = useStore((x) => x);
  const rows = s.matches
    .map((m) => ({ m, p: partnerOf(s, m), last: [...s.messages].reverse().find((x) => x.matchId === m.id) }))
    .filter((r) => r.p);
  return (
    <div className="pb-6">
      <TopBar title="Matches" sub="Play first, chat after." />
      {rows.length === 0 ? (
        <Empty emoji="💌" title="No matches yet" body="Like someone on Discover. In demo mode they'll like you back." action={<Link to="/discover"><Button>Go to Discover</Button></Link>} />
      ) : (
        <ul className="flex flex-col gap-2 px-4">
          {rows.map(({ m, p, last }) => (
            <li key={m.id}>
              <Link to={`/match/${m.id}`} className="flex min-h-[76px] items-center gap-3 rounded-card bg-paper p-3 shadow-soft">
                <Avatar p={p!} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{p!.name}</span>
                    {!s.seenMatchIds.includes(m.id) && <Pill>New</Pill>}
                  </div>
                  <p className="truncate text-sm text-ink-soft">
                    {last ? last.text : m.gamesCompleted ? `${m.gamesCompleted} game${m.gamesCompleted > 1 ? "s" : ""} played` : "Ready to play a game"}
                  </p>
                </div>
                <span className="text-xs text-ink-soft">{timeAgo(last?.at ?? m.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
