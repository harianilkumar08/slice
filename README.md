# Slice 🍊

**Get to know each other through games, not photos.**
*"We're shifting dating from curated perfection to everyday compatibility."*

Slice is a mobile-first dating web app prototype. You onboard in under 3 minutes (basics, a values quiz and one live "Right Now" photo). Your feed is ranked by lifestyle rhythm and values instead of looks. A match opens a short two-player game instead of a "hey". Over the first week, daily "slices" of your real routine unlock deeper layers of your profile.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

That's all you need. **Demo mode works with no keys at all**: seeded profiles, a simulated partner, and static AI fallbacks.

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server + the `/api` Claude route (dev middleware) |
| `npm test` | Vitest: compatibility engine + puzzle-level solvability tests |
| `npm run lint` | ESLint (TypeScript + React hooks) |
| `npm run build` | Type-check + production build to `dist/` |
| `npm start` | Serve `dist/` + `/api` with Express (port 8787), after `npm run build` |

### Optional: Claude

```bash
cp .env.example .env
# set ANTHROPIC_API_KEY=...
```

The key is read **only on the server** (`server/api.ts`). The browser calls `/api/ai/:feature`, and nothing with a `VITE_` prefix holds a secret. Model: `claude-sonnet-5-5` (override with `ANTHROPIC_MODEL`). Each feature has its own system prompt and a Zod schema for structured JSON output (`server/prompts.ts`). Responses are cached on the server and in the browser session. Every call has a static fallback, so the demo never breaks. **My Slice → Settings** shows whether Claude is live.

### Optional: Supabase (persistence + cross-device realtime)

1. Create a project and run `supabase/migrations/001_init.sql` in the SQL editor. It creates the tables, RLS policies, the mutual-like → match trigger and the `media` storage bucket.
2. Enable **Authentication → Providers → Anonymous sign-ins**. Every device gets a real `auth.uid()` for RLS without a sign-up form.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` and restart.

With Supabase configured, two-player games sync over a **Supabase Realtime broadcast channel**, so they work across devices. Profiles, likes, slices (uploaded to Storage), messages, game sessions, reports and blocks are mirrored to Postgres. Without Supabase, two tabs in the same browser still play together over `BroadcastChannel`.

## 60-second demo script (one laptop)

1. **Welcome → "Skip with a sample profile"** (or "Get started" for the real 3-step onboarding: basics with the 18+ gate → 12-question quiz in 3 tabs → Right Now camera, which falls back to a single camera, then file upload, then a placeholder in demo mode).
2. **Discover:** the top card shows the overall %, the Rhythm / Repair / Values bars, "You both…" pills and blurred slices. Tap **♥ Like** → *It's a match!* → **Choose a game**.
3. **Guess My Life:** pick an answer, the partner guesses, you get a follow-up prompt → **Ask it** → the partner replies. Tap through, or tap ✕ to end early. Rate it 🧡 → **"What you learned"** + **Take it IRL** card → **Send invite**.
4. **Lobby:** "What we learned" is filled in and the partner's slices are now **unlocked**.
5. **Story Tiles:** pick a scenario card, tap word tiles to write a line, and a twist card appears after line 3. End screen → title + recap keepsake.
6. **The Other Side:** you're Ember 🔥 (Scout: you see the hidden switches). Walk right over the fire onto the switch, then tap **"Stand on a switch"**. Your partner swims across and holds the switch for your door. Go through, tap **"Head to the exit"**. Roles swap each level.
7. **My Slice:** **Capture 5 seconds of now** (or "Demo: open a slice window now") → +2 daily likes perk.

**Two-tab multiplayer:** Lobby → **2-tab** on any game → **Open tab** (or copy the link into another browser/device when Supabase is configured) → **Start as host**. The 5-minute timer starts when the guest joins.

## Architecture

```
src/
  lib/compat.ts        deterministic compatibility engine (+ compat.test.ts)
  lib/quiz.ts          the 12 questions, poles and "you both…" pill copy
  lib/store.ts         local-first store (localStorage); Supabase mirror in lib/sync.ts
  lib/transport.ts     Supabase Realtime broadcast ⟷ BroadcastChannel fallback
  lib/ai.ts            client for /api/ai/* with caching, timeouts, static fallbacks, moderation
  lib/slices.ts        random-per-day slice windows (10 min), late posting
  lib/media.ts         IndexedDB blob store for photos / 5-second clips
  games/framework.ts   host-authoritative 2-player sessions, 5-min cap, chat, ratings
  games/guess|story|otherside/   the three games (logic is pure and testable)
  screens/             Welcome, Onboarding, Discover, Matches, Play, Lobby, GameRoom, Chat, MySlice, Join
server/
  api.ts               Claude route (Anthropic SDK, structured outputs, refusal/timeout handling)
  prompts.ts           system prompts + Zod schemas per feature
  index.ts             production Express server
supabase/migrations/001_init.sql   schema + RLS + storage
```

**Compatibility score:** each quiz axis is scored as `1 − |a − b| / 100` for sliders. Family plans and relationship vision use hand-tuned similarity matrices, and love language counts 1 if equal, 0.55 if not. Axis scores are combined in weighted averages per group (Rhythm, Repair, Values), and the overall score weights the groups 0.35 / 0.30 / 0.35. Faith is skipped if either person leaves it blank. Claude only writes the one-sentence explanation.

**Games:** the host (or the solo player with a bot) runs the reducer and broadcasts state; the guest sends intents. Each game's logic is a pure reducer. Every Other Side level is checked in tests by a BFS solver: each must be solvable, and neither character can reach the exit alone.

## Research → design rules

| Game | Research | How it shows up |
|---|---|---|
| Guess My Life | Kiritani (2023); Huang et al. (2017) | Answer privately → guess → swap. Claude writes one follow-up question per reveal. Depth goes interests → lifestyle → values → relationships. Points are labelled "friendly". Only explicitly chosen answers go to "What we learned". |
| The Other Side | Depping & Mandryk (2017); Harris & Hancock (2019) | Tile grid with no reflex skill needed. Ember (fire, pushes blocks) and Ripple (water) have different abilities. Scout sees hidden switches, Keymaster sees the door wiring. Pressure plates hold doors and both players must reach the exit. Roles swap every level. Quick chat + free text. |
| Story Tiles | Zahn et al. (2022); Aron et al. (2000) | Scenario card + 5 word tiles per player. Claude twist cards with optional choices. Reactions and "build on this". No scoring or spelling penalties. Claude title + recap saved as a keepsake. |

**Ethical guardrail:** nothing in the UI or the prompts assigns personality types or relationship labels from gameplay. End screens show only turns, messages, what people explicitly said, and whether you both enjoyed it.

## Safety

- Report and block on every profile card, the lobby and chat (`⋯`). Blocking removes the match.
- Slices stay blurred until there's a match **and** a completed game. This is enforced in the UI and by the `slices_unlocked()` RLS policy.
- City only. Exact location is never collected or shown.
- Moderation: a fast local regex filter, then a Claude moderation pass, on chat, custom answers, story lines and in-game chat. If the API is down it falls back to local-only.
- 18+ gate in onboarding and as a DB check constraint.

## Assumptions

Small decisions made without asking (happy to change any of them):

- **Self-described gender** is shown to people who chose "Non-binary & gender-diverse people" or "Everyone".
- **Mutual preference filter:** both people must want to meet each other's gender bucket. Orientation is shown but not used for filtering; the "I'd like to meet" choice does that.
- **Daily likes:** 8 a day, +2 per slice posted in the last 7 days (the "extra daily matches" perk).
- **Slice windows** open at a random but stable time inside morning (7–10), midday (12–14:30) and evening (18–21) for 10 minutes. You can post late until the slot ends, labelled "Posted N min late". A demo button opens a window on demand.
- **Guess My Life** runs 4 questions × 2 halves (both people answer each question) so it fits comfortably inside 5 minutes and can detect shared answers.
- **Story Tiles** ends after 8 lines, or earlier if you choose "wrap up" after 4 lines. Twists appear after lines 3 and 6.
- **The Other Side** allows both characters on one tile (no blocking each other), and doors can't close on someone standing in them. A Reset button undoes a stuck block.
- **A game counts as "completed"** (unlocking slices) when it finishes or the timer runs out, but not when someone quits. Ratings are saved when both are in.
- **Demo mode** (on by default, toggle in My Slice → Settings): seeded profiles like you back and a bot partner plays. With demo mode off, "Play" opens the two-tab invite instead.
- **Seeded profiles** are client-side only: `profiles.id` references `auth.users`, so real rows come only from real (anonymous) users.
- **Media** in local mode is stored in IndexedDB. With Supabase it goes to a public `media` bucket under the user's folder. Production should switch to signed URLs so locked slices can't be fetched by URL.
- **Chat realtime:** in-game chat is realtime across tabs and devices. The standalone chat syncs across tabs through storage events and posts to a Supabase broadcast channel. Persistent cross-device chat needs Supabase-created (UUID) matches.
- **Placeholder art** is procedural SVG (illustrated avatars and scenes), never photos of real people.
- **Design:** Plus Jakarta Sans, one tangerine accent (`#FF7A59`), 22px cards, pill buttons, 44px+ tap targets. Motion respects `prefers-reduced-motion`. No `/design` screenshots were provided, so the Dribbble references were interpreted loosely.
