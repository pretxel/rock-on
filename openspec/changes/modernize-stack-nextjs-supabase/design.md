## Context

Rock On is a small two-player music-guessing game. Today it runs on Meteor 1.7.0.4 (Node 8, Blaze, bundled Mongo) with `peppelg:random-opponent-matcher` for FIFO pairing, `accounts-password` for auth, and `mizzao:user-status` for presence. The whole stack is end-of-life; `meteor run` does not boot on current macOS/Linux without a Node-8 polyfill. There is no production data (dev-only MongoDB), no test suite, no CI, no deploy pipeline. The repo has two latent bugs (`Template.main.onDestroyed` references an undefined `instance`; `finishGame.call` is missing parentheses) that prove the game-end path was never exercised.

The proposal commits to a full rewrite on Next.js 16 + React 19 + TypeScript + Tailwind v4 + shadcn/ui (frontend) and Supabase Postgres + Auth + Realtime (backend), deployed on Vercel + Supabase Cloud. Gameplay parity is the acceptance bar.

## Goals / Non-Goals

**Goals:**
- Replicate the exact game loop: match two players → each picks 3 tracks → take turns guessing opponent's tracks against a clock → finalize scores.
- Realtime correctness — both clients agree on queue state, picks, ready state, current round, and scores without manual refresh.
- Modern, supported stack: Node 22 LTS, TypeScript everywhere, RLS-enforced data access, server-side auth via cookies.
- Tests for every requirement scenario (Vitest for units, Playwright for the multiplayer flow).
- CI on GitHub Actions; one-command deploy via Vercel + Supabase migrations.
- Fix the two latent bugs from the legacy code as a natural side effect of the rewrite.

**Non-Goals:**
- Data migration — the old Mongo instance held only dev data.
- Multi-language support beyond English at launch (extraction layer only).
- Mobile native apps (responsive web only).
- Replacing the SoundCloud Widget — still loaded client-side for the same 10-second-clip playback contract.
- Tournaments, friend invites, leaderboards, or any feature not in the legacy app.
- More than 2 players per match.

## Decisions

### D1. Frontend framework: Next.js 16 App Router
**Choice:** Next.js 16 (App Router), React 19, TypeScript, Turbopack dev.

**Why:** First-class Vercel deploys, Server Components keep secrets server-side, Server Actions remove the need to hand-roll API routes for most mutations, and `@supabase/ssr` is built for this pairing. App Router gives us streaming and PPR if we want it later.

**Alternatives considered:**
- *Remix / React Router 7* — fine framework but worse Vercel integration story and no SC equivalent for caching.
- *Vite + React + custom backend* — more flexible, but we'd reinvent auth-cookie handling, routing, and deploys. Not worth the cost for a small game.
- *Stay on Blaze* — fails goal of replatforming.

### D2. Backend & data: Supabase (Postgres + Auth + Realtime)
**Choice:** Supabase managed Postgres, Supabase Auth (email/password + magic link), Supabase Realtime (Postgres Changes, Presence, Broadcast).

**Why:** One managed service replaces Meteor Mongo + accounts-password + pub/sub + user-status. Postgres gives us proper schema and RLS. Realtime supports both data-change subscriptions and ephemeral broadcast/presence channels — both are needed here.

**Alternatives considered:**
- *Mongo Atlas + custom WebSocket server* — closer to current model but two services and more code.
- *Convex / Firebase* — proprietary query languages and harder local dev.
- *Self-hosted Postgres + Hocuspocus/Socket.io* — more operational burden.

### D3. Auth integration: `@supabase/ssr` with cookie-based sessions
**Choice:** `@supabase/ssr` `createServerClient` + `createBrowserClient`. All session reads on the server use `supabase.auth.getUser()` (validated round-trip), never `getSession()`.

**Why:** Cookie-based sessions are the only way to make Server Components and Server Actions secure. `getSession()` is unverified; `getUser()` validates with the auth server and is the documented safe primitive.

**Alternatives considered:**
- *Clerk / Auth.js* — extra service; we'd still need Supabase for data, so duplicate billing and complexity.

### D4. Matchmaking: server-side FIFO queue in Postgres
**Choice:** A `match_queue` table (one row per waiting user, with `created_at`), plus a pairing routine implemented as a Postgres function `pair_waiting_users()` triggered by:
- (a) the user's enqueue Server Action, which calls `pair_waiting_users()` inside a transaction, AND
- (b) a `pg_cron` job that runs every 10s as a safety net.

The function locks the two oldest rows with `FOR UPDATE SKIP LOCKED`, inserts a `matches` row, deletes them from `match_queue`, and returns the new match id. Realtime delivers the `INSERT` on `matches` (filtered by `user1=auth.uid() OR user2=auth.uid()`) to both clients.

**Why:** This is the same FIFO semantics the old `RandomOpponentMatcher` had, but durable (survives restart), concurrent-safe (`SKIP LOCKED`), and observable (SQL). Doing it in a function keeps it atomic.

**Alternatives considered:**
- *Edge Function with polling* — works but adds a moving part. Postgres function + cron is simpler.
- *Realtime Broadcast lobby with client-side pairing* — racy and not auditable.

### D5. Realtime fan-out: three Supabase channels per match
**Choice:** Use channels in distinct roles instead of one big channel.

1. **`postgres_changes` on `matches`, `match_tracks`, `match_rounds`** — authoritative state. Both clients subscribe filtered by `match_id`.
2. **`broadcast` channel `match:<id>`** — high-frequency ephemeral events (typing indicator, "buzzer pressed", round timer ticks). Not persisted.
3. **`presence` channel `match:<id>:presence`** — opponent-online indicator scoped to the match.

A separate global **`presence` channel `lobby:presence`** powers the online-user count on the landing page (replacing `mizzao:user-status`).

**Why:** Persisted state goes through Postgres so it survives reload and is replayable. Ephemeral events go through broadcast so we don't write throwaway rows.

**Alternatives considered:**
- *One mega-channel* — works, but mixes persisted and ephemeral state and loses the RLS guarantees that postgres_changes inherits.

### D6. Data model
```
profiles         (id pk → auth.users.id, display_name, created_at)
tracks           (id pk, title, author, url, created_at)         -- public read
match_queue     (user_id pk → auth.users.id, enqueued_at)
matches         (id pk, user1_id, user2_id, status, created_at, finished_at,
                 user1_score, user2_score)
                 -- status ∈ ('selecting','ready','playing','finished','abandoned')
match_tracks    (id pk, match_id, picker_id, track_id, slot int,
                 UNIQUE(match_id, picker_id, slot),
                 CHECK(slot BETWEEN 1 AND 3))
match_rounds    (id pk, match_id, round_no int, guesser_id, track_id,
                 options jsonb,  -- 3 title choices
                 chosen_title text, correct boolean, started_at, answered_at,
                 UNIQUE(match_id, round_no))
```

**RLS rules:**
- `tracks`: read for all authenticated; write for service role only.
- `match_queue`: insert/delete only own row (`user_id = auth.uid()`); read own row only.
- `matches`: read where `auth.uid() IN (user1_id, user2_id)`; insert via function only; update via Server Actions checked against participation.
- `match_tracks`: read where match participation; insert where `picker_id = auth.uid()` AND match participation AND `status = 'selecting'`.
- `match_rounds`: read where match participation; insert/update via Server Actions only (service role bypass not exposed to client).

### D7. Track selection enforcement
The old code threw `tracks-exceded` when a user tried to pick a 4th. We replicate this with:
- `UNIQUE(match_id, picker_id, slot)` (slot 1–3) at the DB level.
- A Server Action `pickTrack({matchId, trackId})` that wraps insert + `RETURNING` and translates the unique-violation into a typed error `{code: 'TRACKS_EXCEEDED'}`.

When `(SELECT count(*) FROM match_tracks WHERE match_id=$1) = 6`, a trigger sets `matches.status = 'ready'`.

### D8. Round generation & guessing
When the second player marks ready (or both have 3 picks and one clicks "start"), a Server Action `startMatch` inserts `match_rounds` rows server-side for each track that the round's *guesser* needs to guess (so 3 rounds × 2 players = 6 rounds total). For each round:
- `guesser_id` = the player who will guess.
- `track_id` = one of the *opponent's* picks.
- `options` = the correct title + 2 distractors sampled from `tracks` excluding the correct one, written at insert time (so both clients see the same 3 options).
- `started_at` is set when the round is presented; `answered_at` and `correct` are written when the guess Server Action fires.

The 10-second timer is enforced both client-side (UX) and server-side (the guess action rejects if `now() - started_at > 11s`, giving a small grace).

### D9. SoundCloud Widget
Keep the existing client-side `SC.Widget` flow: load the iframe with the track URL, `widget.seekTo(50000)` (50s offset), `widget.play()`, after 10s `widget.pause()`. The widget script is loaded once via `next/script` in the play route layout. URL list comes from the `tracks` table.

### D10. Styling: Tailwind v4 + shadcn/ui
Replace Semantic UI with Tailwind v4 + shadcn/ui components (Button, Card, Dialog, Toast, Progress). Theme tokens in `app/globals.css` via Tailwind v4's CSS-first config.

### D11. i18n: next-intl, English only at launch
Use `next-intl` with `messages/en.json`. Wire the provider in the root layout. Migrate `i18n/en.i18n.json` strings into `messages/en.json` with the same keys reused where it doesn't fight `next-intl` conventions.

### D12. Testing & CI
- **Vitest** for utility/unit tests (server actions in isolation, RLS via `pg-tap`-style migration tests).
- **Playwright** for end-to-end with two browser contexts (player A and player B) running the full match flow against a local Supabase instance.
- **GitHub Actions**: `pnpm install` → `pnpm typecheck` → `pnpm lint` → `pnpm test` → `pnpm test:e2e` (against Supabase CLI local stack) → `pnpm build`. Required for merge to `master`.

### D13. Repo layout
```
app/
  (marketing)/page.tsx          -- landing + lobby
  (auth)/sign-in/page.tsx
  (auth)/sign-up/page.tsx
  (auth)/reset-password/page.tsx
  (game)/select/[matchId]/page.tsx
  (game)/play/[matchId]/page.tsx
  layout.tsx
  globals.css
components/
  ui/                            -- shadcn primitives
  lobby/                         -- queue button, online count
  select/                        -- track grid, pick controls
  play/                          -- widget host, options, timer, scoreboard
lib/
  supabase/{server,client,middleware}.ts
  actions/{auth,queue,match,round}.ts
  realtime/{useMatch,usePresence,useLobby}.ts
  validation/zod schemas
  soundcloud/widget.ts
supabase/
  migrations/0001_init.sql
  migrations/0002_seed_tracks.sql
  migrations/0003_rls.sql
  migrations/0004_pair_function.sql
  config.toml
tests/
  unit/
  e2e/match.spec.ts
```

### D14. Env vars
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — client + server.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only, used by the `startMatch`/admin Server Actions that need to bypass RLS for the round-options sample query.
- `NEXT_PUBLIC_SITE_URL` — used for password-reset redirect URLs.

## Risks / Trade-offs

- **Full-rewrite risk: every code path is new** → Mitigation: spec-driven scenarios become Playwright tests; gameplay parity is checked end-to-end before declaring done.
- **Realtime ordering: two clients may see `INSERT` on `matches` at different times, causing one to navigate before the other** → Mitigation: navigation gated on `matches.status` transitions, not on row insert, and both clients use the same `useMatch` hook that resolves the latest snapshot via `select` after subscribe.
- **Matchmaking double-pair race: two enqueue actions firing concurrently could pair the same user twice** → Mitigation: `FOR UPDATE SKIP LOCKED` inside `pair_waiting_users()`, plus `UNIQUE(user_id)` on `match_queue` so an active user can't be in the queue twice.
- **RLS misconfiguration leaking opponent's picks before "ready"** → Mitigation: a Vitest suite seeds two users + a match and asserts that user A cannot SELECT user B's `match_tracks` rows while `status = 'selecting'`. The policy hides opponent picks until `status IN ('ready','playing','finished')`.
- **SoundCloud Widget unreliability (track removed, region-locked, autoplay blocked)** → Mitigation: at `startMatch` time, validate each picked track's URL is still resolvable via SC's oEmbed; failed picks block ready and surface a re-pick prompt. Autoplay blocking → require a user gesture on the play page before round 1.
- **Server-side 10s timer drift between clients** → Mitigation: store `started_at` server-side and authoritative timeout is server-checked on guess submit; clients use it only for UX.
- **`pg_cron` not available in some Supabase tiers** → Mitigation: pairing runs synchronously in the enqueue Server Action; cron is only a safety net. If cron is unavailable, ship without it.
- **Vendor lock-in to Supabase** → Mitigation: data model is plain Postgres; Realtime is the only Supabase-specific dependency and is replaceable with Postgres LISTEN/NOTIFY + a custom WS server if needed later.
- **Cost: Supabase free tier has connection and realtime quotas** → Mitigation: free tier is fine for a small game; document the upgrade trigger (concurrent matches > free-tier realtime concurrent connections).

## Migration Plan

1. **Branch & coexist** — do the rewrite on a `modernize/nextjs-supabase` branch. The legacy Meteor app stays on `master` until cutover.
2. **Stand up Supabase project** — create cloud project, run migrations, verify seed.
3. **Build vertical slices** in order: auth → lobby/queue → match-setup → gameplay → realtime polish. Each slice has its Playwright test green before moving on.
4. **Stand up Vercel project** — preview deploys on every PR, pointing at the Supabase project.
5. **UAT** — manual two-browser pass on a preview URL against staging Supabase.
6. **Cutover** — rename branch to `master` after archive of the old code under `legacy/meteor` tag. Old Meteor process is shut down (it isn't deployed anywhere production-facing, so this is local-only).
7. **Rollback** — `git revert` of the merge commit + redeploy. There is no data to roll back (new Supabase project starts empty).

## Open Questions

- Should track picks be visible to the opponent *before* "ready", or hidden until both have 3? (Legacy: hidden. Default: keep hidden.) → **Decided: hidden until both have 3.**
- Do we want a rematch button at game end? (Out of legacy scope.) → **Non-goal.**
- Email provider for password reset — Supabase default SMTP for dev, Resend on production? → **Defer until pre-launch.**
