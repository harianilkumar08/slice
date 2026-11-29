import { useEffect, useState } from "react";
import { CameraCapture, type Captured } from "../components/CameraCapture";
import { SlicePhoto } from "../components/SlicePhoto";
import { Button, Card, Pill, Sheet, Toast, TopBar } from "../components/ui";
import { aiStatus, slicePrompt } from "../lib/ai";
import { sceneUrl } from "../lib/art";
import { clearOverride, currentWindow, openWindowNow, SLOTS, type WindowStatus } from "../lib/slices";
import { hasSupabase } from "../lib/supabase";
import { actions, BASE_DAILY_LIKES, dailyLikeAllowance, LIKES_PER_SLICE, likesLeft, sliceCountThisWeek, useStore } from "../lib/store";
import type { Group } from "../lib/quiz";
import type { SliceSlot } from "../lib/types";
import { QuizEditor } from "./onboarding/QuizStep";

const SLOT_EMOJI: Record<SliceSlot, string> = { morning: "☀️", midday: "🌤", evening: "🌙" };

export default function MySlice() {
  const s = useStore((x) => x);
  const me = s.me!;
  const mine = s.slices.filter((x) => x.userId === me.id);
  const todayStr = new Date().toDateString();
  const postedToday = mine.filter((x) => new Date(x.createdAt).toDateString() === todayStr).map((x) => x.slot);
  const [win, setWin] = useState<WindowStatus | null>(() => currentWindow(me.id, postedToday));
  const [prompt, setPrompt] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [editQuiz, setEditQuiz] = useState(false);
  const [tab, setTab] = useState<Group>("rhythm");
  const [toast, setToast] = useState<string | null>(null);
  const [ai, setAi] = useState<{ ai: boolean; model?: string } | null>(null);
  const postedKey = postedToday.join(",");

  useEffect(() => {
    const tick = () => setWin(currentWindow(me.id, postedKey ? (postedKey.split(",") as SliceSlot[]) : []));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [me.id, postedKey]);

  useEffect(() => {
    if (win) void slicePrompt(win.slot, me.name).then((r) => setPrompt(r.prompt));
  }, [win?.slot, me.name, win]);

  useEffect(() => {
    void aiStatus().then(setAi);
  }, []);

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2200);
  };

  function onCapture(c: Captured) {
    if (!win) return;
    const late = win.state === "late" ? Math.max(1, Math.round((Date.now() - win.start) / 60_000) - 10) : 0;
    actions.addSlice({ userId: me.id, slot: win.slot, mediaUrl: c.mainUrl, kind: c.kind, createdAt: Date.now(), lateByMin: late });
    clearOverride();
    setCapturing(false);
    flash(`+${LIKES_PER_SLICE} likes unlocked 🎉`);
  }

  const weekCount = sliceCountThisWeek(s);
  const daysIn = Math.min(7, Math.floor((Date.now() - me.rightNowAt) / 86_400_000) + 1);

  return (
    <div className="pb-8">
      <Toast message={toast} />
      <TopBar title="My Slice" sub={`${me.name}, ${me.age} · ${me.city}`} />
      <div className="flex flex-col gap-3 px-4">
        <SlicePhoto main={me.rightNowUrl} inset={me.rightNowInsetUrl} at={me.rightNowAt} caption="Right Now" className="aspect-[4/3] w-full" />

        <Card className="p-5">
          {win ? (
            <>
              <div className="flex items-center justify-between">
                <Pill>
                  {SLOT_EMOJI[win.slot]} {win.slot[0].toUpperCase() + win.slot.slice(1)} slice
                </Pill>
                {win.state === "open" && <span className="text-xs font-bold text-slice">● open · {win.minutesLeft} min left</span>}
                {win.state === "late" && <span className="text-xs font-semibold text-ink-soft">window closed · post late</span>}
                {win.state === "upcoming" && <span className="text-xs font-semibold text-ink-soft">opens at a surprise time</span>}
              </div>
              <h2 className="mt-2 text-lg font-extrabold leading-snug">
                {win.state === "upcoming"
                  ? `Your ${win.slot} slice opens in ~${win.minutesLeft} min`
                  : win.state === "open"
                    ? `Your ${win.slot} slice is open for ${win.minutesLeft} min`
                    : `You missed the ${win.slot} window — post it late`}
              </h2>
              {prompt && win.state !== "upcoming" && <p className="mt-1 text-sm text-ink-soft">{prompt}</p>}
              {win.state === "upcoming" ? (
                <Button variant="secondary" className="mt-3 w-full" onClick={() => setWin({ ...openWindowNow(), state: "open", minutesLeft: 10 })}>
                  Demo: open a slice window now
                </Button>
              ) : (
                <Button className="mt-3 w-full" onClick={() => setCapturing(true)}>
                  Capture 5 seconds of now
                </Button>
              )}
            </>
          ) : (
            <>
              <h2 className="text-lg font-extrabold">All of today's slices are in 🌙</h2>
              <p className="text-sm text-ink-soft">New windows open tomorrow at random times.</p>
              <Button variant="secondary" className="mt-3 w-full" onClick={() => setWin({ ...openWindowNow(), state: "open", minutesLeft: 10 })}>
                Demo: open another window
              </Button>
            </>
          )}
          <div className="mt-4 flex items-center gap-2 text-xs text-ink-soft">
            <span className="font-semibold">Day {daysIn} of 7</span>
            <div className="flex gap-1">
              {SLOTS.map((sl) => (
                <span key={sl} className={`grid size-7 place-items-center rounded-full ${postedToday.includes(sl) ? "bg-slice text-white" : "bg-line"}`} title={sl}>
                  {SLOT_EMOJI[sl]}
                </span>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold">Perks</h2>
          <p className="text-sm text-ink-soft">
            Each slice this week adds +{LIKES_PER_SLICE} daily likes and unlocks a deeper layer of your profile for matches you've played with.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-cream p-2">
              <div className="text-xl font-extrabold">{weekCount}</div>
              <div className="text-[11px] text-ink-soft">slices this week</div>
            </div>
            <div className="rounded-2xl bg-cream p-2">
              <div className="text-xl font-extrabold">{dailyLikeAllowance(s)}</div>
              <div className="text-[11px] text-ink-soft">daily likes (base {BASE_DAILY_LIKES})</div>
            </div>
            <div className="rounded-2xl bg-cream p-2">
              <div className="text-xl font-extrabold">{likesLeft(s)}</div>
              <div className="text-[11px] text-ink-soft">left today</div>
            </div>
          </div>
        </Card>

        <div>
          <h2 className="mb-2 mt-2 text-sm font-bold">Past slices</h2>
          {mine.length === 0 ? (
            <p className="rounded-card bg-paper p-4 text-sm text-ink-soft shadow-soft">Your slices will live here. Matches see them only after you've played a game together.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {mine.map((x) => (
                <SlicePhoto key={x.id} main={x.mediaUrl} kind={x.kind} slot={x.slot} at={x.createdAt} lateByMin={x.lateByMin} className="aspect-[3/4]" />
              ))}
            </div>
          )}
        </div>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Your quiz answers</h2>
            <Button variant="secondary" className="!min-h-9 !px-4 text-sm" onClick={() => setEditQuiz(true)}>
              Edit
            </Button>
          </div>
          <p className="text-sm text-ink-soft">These rank your Discover feed. Only the scores and shared values are shown to others.</p>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold">Settings</h2>
          <label className="mt-3 flex min-h-11 items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold">Demo mode</span>
              <span className="block text-xs text-ink-soft">Seeded profiles like you back and a friendly bot plays with you.</span>
            </span>
            <input type="checkbox" className="size-6 accent-[#FF7A59]" checked={s.demoMode} onChange={(e) => actions.setDemoMode(e.target.checked)} />
          </label>
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            <Pill tone={ai?.ai ? "sage" : "plain"}>{ai === null ? "Checking AI…" : ai.ai ? `Claude on (${ai.model})` : "AI: static fallbacks"}</Pill>
            <Pill tone={hasSupabase ? "sage" : "plain"}>{hasSupabase ? "Supabase connected" : "Local-only (no Supabase)"}</Pill>
          </div>
          <Button
            variant="danger"
            className="mt-4 w-full"
            onClick={() => {
              if (confirm("Reset all local demo data?")) {
                actions.reset();
                location.href = "/welcome";
              }
            }}
          >
            Reset demo data
          </Button>
        </Card>
      </div>

      <Sheet open={capturing} onClose={() => setCapturing(false)} title="Slice of right now">
        <p className="mb-3 text-sm text-ink-soft">{prompt ?? "Unedited, five seconds, as it is."}</p>
        {capturing && (
          <CameraCapture
            allowVideo
            onCapture={onCapture}
            demoFallback={s.demoMode ? () => onCapture({ mainUrl: sceneUrl(["coffee", "desk", "kitchen", "park", "books"][mine.length % 5] as "coffee", `${me.id}-${mine.length}`), kind: "photo" }) : undefined}
          />
        )}
      </Sheet>

      <Sheet open={editQuiz} onClose={() => setEditQuiz(false)} title="Edit your answers">
        <QuizEditor quiz={me.quiz} onChange={(quiz) => actions.updateMe({ quiz })} tab={tab} setTab={setTab} />
        <Button className="mt-4 w-full" onClick={() => setEditQuiz(false)}>
          Done
        </Button>
      </Sheet>
    </div>
  );
}
