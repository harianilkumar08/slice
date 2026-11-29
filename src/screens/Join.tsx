import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button, Card } from "../components/ui";
import { GAMES } from "../games/catalog";
import type { GameType } from "../lib/types";
import { Room, MODULES } from "./GameRoom";

/** Second-tab / second-device entry: join a host's room as player 2. Nothing is saved here. */
export default function Join() {
  const { room } = useParams();
  const [params] = useSearchParams();
  const game = (params.get("game") ?? "otherside") as GameType;
  const host = params.get("host") ?? "your match";
  const [name, setName] = useState(() => sessionStorage.getItem("slice:guest-name") ?? "");
  const [joined, setJoined] = useState(false);

  if (!room || !MODULES[game]) return <p className="p-6">That invite link doesn't look right.</p>;

  if (joined) return <Room gameType={game} mode="guest" room={room} myName={name.trim()} partnerName={host} />;

  return (
    <div className="flex min-h-full flex-col justify-center px-6">
      <Card className="p-6">
        <div className="text-4xl" aria-hidden>
          {GAMES[game].emoji}
        </div>
        <h1 className="mt-2 text-2xl font-extrabold">{host} invited you to play</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {GAMES[game].title} — {GAMES[game].tagline}
        </p>
        <label htmlFor="guest" className="mb-2 mt-5 block text-sm font-bold">
          Your first name
        </label>
        <input
          id="guest"
          className="min-h-12 w-full rounded-2xl border border-line bg-paper px-4 outline-none focus:border-slice"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sam"
        />
        <Button
          className="mt-4 w-full"
          disabled={!name.trim()}
          onClick={() => {
            sessionStorage.setItem("slice:guest-name", name.trim());
            setJoined(true);
          }}
        >
          Join game
        </Button>
      </Card>
    </div>
  );
}
