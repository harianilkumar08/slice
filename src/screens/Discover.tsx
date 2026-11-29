import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CompatBars, CompatRing } from "../components/CompatBars";
import { SafetyButton } from "../components/Safety";
import { SlicePhoto } from "../components/SlicePhoto";
import { Button, Empty, Pill, Sheet, TopBar } from "../components/ui";
import { explainCompat } from "../lib/ai";
import { rankCandidates, type Compatibility } from "../lib/compat";
import { actions, likesLeft, slicesUnlocked, useStore } from "../lib/store";
import type { Match, Profile } from "../lib/types";

function genderText(p: Profile) {
  return p.gender === "self" ? p.genderLabel ?? "Self-described" : { woman: "Woman", man: "Man", nonbinary: "Non-binary" }[p.gender];
}

export function ProfileCard({ p, c }: { p: Profile; c: Compatibility }) {
  const me = useStore((s) => s.me!);
  const slices = useStore((s) => s.slices.filter((x) => x.userId === p.id));
  const unlocked = useStore((s) => slicesUnlocked(s, p.id));
  const [summary, setSummary] = useState<{ summary: string; pills: string[] } | null>(null);

  useEffect(() => {
    let alive = true;
    setSummary(null);
    explainCompat({ me: me.quiz, them: p.quiz, name: p.name, scores: { overall: c.overall, rhythm: c.rhythm, repair: c.repair, values: c.values } }, c.pills).then(
      (r) => alive && setSummary(r),
    );
    return () => {
      alive = false;
    };
  }, [p.id, me.quiz, p.quiz, p.name, c.overall, c.rhythm, c.repair, c.values, c.pills]);

  const pills = summary?.pills?.length ? summary.pills.slice(0, 3) : c.pills;

  return (
    <article className="overflow-hidden rounded-card bg-paper shadow-soft" aria-label={`${p.name}, ${p.age}`}>
      <div className="relative">
        <SlicePhoto main={p.rightNowUrl} inset={p.rightNowInsetUrl} at={p.rightNowAt} className="aspect-[4/5] w-full rounded-none" alt={`${p.name}'s Right Now photo`} />
        <div className="absolute bottom-14 right-3">
          <CompatRing value={c.overall} />
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              {p.name}, {p.age}
            </h2>
            <p className="text-sm text-ink-soft">
              {genderText(p)} · {p.orientation === "Prefer not to say" ? "" : `${p.orientation} · `}
              {p.city}
            </p>
          </div>
          <SafetyButton profileId={p.id} name={p.name} />
        </div>
        <p className="mt-3 min-h-10 text-[15px] leading-snug" aria-live="polite">
          {summary ? summary.summary : <span className="inline-block h-4 w-4/5 animate-pulse rounded bg-line" />}
        </p>
        {pills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {pills.map((t) => (
              <Pill key={t}>You both {t}</Pill>
            ))}
          </div>
        )}
        <div className="mt-4">
          <CompatBars c={c} />
        </div>
        {p.bio && <p className="mt-4 text-sm text-ink-soft">“{p.bio}”</p>}
        {p.interests.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {p.interests.map((i) => (
              <Pill key={i} tone="plain">
                {i}
              </Pill>
            ))}
          </div>
        )}
        <h3 className="mb-2 mt-5 text-sm font-bold">{p.name}'s slices</h3>
        <div className="grid grid-cols-3 gap-2">
          {(slices.length ? slices : [null, null, null]).slice(0, 3).map((s, i) =>
            s ? (
              <SlicePhoto
                key={s.id}
                main={s.mediaUrl}
                kind={s.kind}
                slot={unlocked ? s.slot : undefined}
                locked={!unlocked}
                lockHint="Play a game to unlock"
                className="aspect-[3/4]"
                alt={s.caption ?? "Slice"}
              />
            ) : (
              <div key={i} className="aspect-[3/4] rounded-card bg-line" />
            ),
          )}
        </div>
      </div>
    </article>
  );
}

export default function Discover() {
  const nav = useNavigate();
  const s = useStore((x) => x);
  const me = s.me!;
  const [match, setMatch] = useState<{ m: Match; p: Profile } | null>(null);
  const left = likesLeft(s);

  const queue = useMemo(() => {
    const exclude = new Set([...s.likes, ...s.passes, ...s.blocks, ...s.matches.flatMap((m) => m.userIds)]);
    return rankCandidates(me, s.profiles, exclude);
  }, [me, s.profiles, s.likes, s.passes, s.blocks, s.matches]);

  const top = queue[0];
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  }, [top?.profile.id]);

  const like = () => {
    if (!top) return;
    const m = actions.like(top.profile.id);
    if (m) setMatch({ m, p: top.profile });
  };

  return (
    <div className="pb-6">
      <TopBar
        title="Discover"
        sub={`Ranked by rhythm & values · ${left} likes left today`}
        right={s.demoMode ? <Pill tone="sage">Demo</Pill> : undefined}
      />
      <div className="px-4">
        <AnimatePresence mode="popLayout">
          {top ? (
            <motion.div key={top.profile.id} initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: -80, rotate: -4 }} transition={{ duration: 0.25 }}>
              <ProfileCard p={top.profile} c={top.compat} />
              <div className="sticky bottom-3 mt-4 flex gap-3">
                <Button variant="secondary" className="flex-1 !min-h-14 text-base" onClick={() => actions.pass(top.profile.id)} aria-label={`Pass on ${top.profile.name}`}>
                  ✕ Pass
                </Button>
                <Button className="flex-[1.4] !min-h-14 text-base" onClick={like} disabled={left <= 0} aria-label={`Like ${top.profile.name}`}>
                  {left > 0 ? "♥ Like" : "Out of likes"}
                </Button>
              </div>
              {left <= 0 && <p className="mt-2 text-center text-xs text-ink-soft">Post a slice on My Slice to earn +2 likes.</p>}
            </motion.div>
          ) : (
            <Empty
              emoji="🌿"
              title="You're all caught up"
              body="New people join every day. Meanwhile, play a game with your matches."
              action={<Button onClick={() => nav("/matches")}>See matches</Button>}
            />
          )}
        </AnimatePresence>
      </div>

      <Sheet open={!!match} onClose={() => setMatch(null)}>
        {match && (
          <div className="text-center">
            <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="mb-2 text-5xl" aria-hidden>
              🧡
            </motion.div>
            <h2 className="text-2xl font-extrabold">It's a match!</h2>
            <p className="mt-1 text-sm text-ink-soft">
              You and {match.p.name} liked each other. Skip the “hey” — play a 5-minute game instead.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button
                onClick={() => {
                  actions.markMatchSeen(match.m.id);
                  nav(`/match/${match.m.id}`);
                }}
              >
                Choose a game
              </Button>
              <Button variant="ghost" onClick={() => setMatch(null)}>
                Keep discovering
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
