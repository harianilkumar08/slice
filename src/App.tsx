import { useEffect, useRef, type ReactNode } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useStore, actions } from "./lib/store";
import { fetchRemoteProfiles } from "./lib/sync";
import { hasSupabase } from "./lib/supabase";
import Welcome from "./screens/Welcome";
import Onboarding from "./screens/onboarding/Onboarding";
import Discover from "./screens/Discover";
import Matches from "./screens/Matches";
import Play from "./screens/Play";
import MySlice from "./screens/MySlice";
import Lobby from "./screens/Lobby";
import Chat from "./screens/Chat";
import GameRoom from "./screens/GameRoom";
import Join from "./screens/Join";

const TABS = [
  { to: "/discover", label: "Discover", icon: "✦" },
  { to: "/matches", label: "Matches", icon: "♡" },
  { to: "/play", label: "Play", icon: "◐" },
  { to: "/me", label: "My Slice", icon: "◔" },
];

function TabBar() {
  const unseen = useStore((s) => s.matches.filter((m) => !s.seenMatchIds.includes(m.id)).length);
  return (
    <nav aria-label="Main" className="grid grid-cols-4 border-t border-line bg-paper/95 pb-[max(env(safe-area-inset-bottom),8px)] pt-1.5 backdrop-blur">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          className={({ isActive }) =>
            `relative flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive ? "text-slice" : "text-ink-soft"}`
          }
        >
          <span className="text-xl leading-none" aria-hidden>
            {t.icon}
          </span>
          {t.label}
          {t.to === "/matches" && unseen > 0 && (
            <span className="absolute right-[26%] top-1 grid size-4 place-items-center rounded-full bg-slice text-[10px] text-white" aria-label={`${unseen} new`}>
              {unseen}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center sm:py-6">
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-cream sm:h-[844px] sm:max-h-[calc(100dvh-48px)] sm:w-[390px] sm:rounded-[44px] sm:border-[10px] sm:border-ink sm:shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function RequireMe({ children }: { children: ReactNode }) {
  const me = useStore((s) => s.me);
  return me ? <>{children}</> : <Navigate to="/welcome" replace />;
}

export default function App() {
  const loc = useLocation();
  const me = useStore((s) => s.me);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [loc.pathname]);
  const showTabs = ["/discover", "/matches", "/play", "/me"].some((p) => loc.pathname.startsWith(p));

  useEffect(() => {
    if (hasSupabase && me) fetchRemoteProfiles().then((p) => p.length && actions.addRemoteProfiles(p));
  }, [me]);

  return (
    <PhoneFrame>
      <main ref={mainRef} className="no-scrollbar relative flex-1 overflow-y-auto">
        <Routes>
          <Route path="/" element={<Navigate to={me ? "/discover" : "/welcome"} replace />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/join/:room" element={<Join />} />
          <Route path="/discover" element={<RequireMe><Discover /></RequireMe>} />
          <Route path="/matches" element={<RequireMe><Matches /></RequireMe>} />
          <Route path="/play" element={<RequireMe><Play /></RequireMe>} />
          <Route path="/me" element={<RequireMe><MySlice /></RequireMe>} />
          <Route path="/match/:id" element={<RequireMe><Lobby /></RequireMe>} />
          <Route path="/chat/:id" element={<RequireMe><Chat /></RequireMe>} />
          <Route path="/game/:matchId/:game" element={<RequireMe><GameRoom /></RequireMe>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {showTabs && me && <TabBar />}
    </PhoneFrame>
  );
}
