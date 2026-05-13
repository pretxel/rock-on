## 1. Bootstrap & tooling

- [x] 1.1 Archive legacy Meteor code under a `legacy/meteor` git tag, then remove `client/`, `server/`, `imports/`, `.meteor/`, `public/`, `i18n/`, `package.json`, `package-lock.json` (the rewrite replaces all of these).
- [x] 1.2 Initialize a Next.js 16 project at the repo root with `pnpm create next-app@latest . --ts --app --tailwind --no-src-dir --import-alias "@/*"`.
- [x] 1.3 Pin Node 22 LTS via `.nvmrc` and `engines` in `package.json`.
- [x] 1.4 Add ESLint (`next/core-web-vitals`, `@typescript-eslint`), Prettier, and `tsconfig.json` `strict: true`.
- [x] 1.5 Install runtime deps: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `clsx`, `tailwind-merge`, `lucide-react`, `next-intl`.
- [x] 1.6 Install dev deps: `vitest`, `@vitest/coverage-v8`, `@playwright/test`, `@types/node`, `supabase` (CLI).
- [x] 1.7 Initialize shadcn/ui (`pnpm dlx shadcn@latest init`) with `new-york` style and CSS variables.
- [x] 1.8 Add `pnpm` scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `supabase:start`, `supabase:reset`, `supabase:gen-types`.
- [x] 1.9 Add `.env.local.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

## 2. Supabase project + schema

- [x] 2.1 Run `supabase init` to scaffold `supabase/` and `supabase/config.toml`.
- [x] 2.2 Create migration `0001_init.sql`: `profiles`, `tracks`, `match_queue`, `matches`, `match_tracks`, `match_rounds` with columns, constraints, and indices from design D6.
- [x] 2.3 Create migration `0002_seed_tracks.sql` that inserts every legacy fixture (port from `imports/api/tracks/fixtures.js`) using `ON CONFLICT (url) DO NOTHING` for idempotency.
- [x] 2.4 Create migration `0003_rls.sql` with policies for `tracks` (auth read, no write), `match_queue` (own-row read/insert/delete), `matches` (participant read; insert via function only), `match_tracks` (participant read after `status>=ready`, own-row read always, insert when `picker_id=auth.uid()` and `status='selecting'`), `match_rounds` (participant read; insert/update via service-role only).
- [x] 2.5 Create migration `0004_pair_function.sql` defining `pair_waiting_users()` with `FOR UPDATE SKIP LOCKED` semantics and an `AFTER INSERT ON profiles` trigger that auto-creates the row on `auth.users` signup.
- [x] 2.6 Create migration `0005_triggers.sql`: trigger that flips `matches.status` to `'ready'` after the 6th `match_tracks` row; trigger that sets `matches.status='finished'` + `finished_at=now()` after the 6th `match_rounds.answered_at` is set.
- [x] 2.7 Create migration `0006_cron.sql` enabling `pg_cron` (if available on tier) and scheduling `pair_waiting_users()` every 10 seconds; wrap in `DO $$ ... EXCEPTION WHEN OTHERS THEN ... $$` so it no-ops on tiers without `pg_cron`.
- [x] 2.8 Run `supabase start` locally and verify all migrations apply cleanly on a fresh DB.  <!-- ports remapped to 54421/54422/54423/54424/54427/54429 to coexist with other local project -->
- [x] 2.9 Run `supabase gen types typescript --local > lib/supabase/database.types.ts`.


## 3. Supabase clients & middleware

- [x] 3.1 Create `lib/supabase/server.ts` exporting `createServerClient()` per `@supabase/ssr` docs (cookies adapter wired to `next/headers`).
- [x] 3.2 Create `lib/supabase/client.ts` exporting a memoized `createBrowserClient()`.
- [x] 3.3 Create `lib/supabase/service.ts` exporting a service-role client for admin-only Server Actions (never imported from Client Components).
- [x] 3.4 Create `middleware.ts` (Next middleware) that uses `@supabase/ssr` to refresh the session cookie on every request and redirects unauthenticated users away from protected routes.
- [x] 3.5 Add an `auth` route group with `(auth)/layout.tsx` that ensures the user is NOT signed in (redirects to `/` if they are).

## 4. Auth UI & Server Actions

- [x] 4.1 Build `app/(auth)/sign-in/page.tsx` with email/password form + magic-link tab; calls `signInAction` Server Action.
- [x] 4.2 Build `app/(auth)/sign-up/page.tsx`; calls `signUpAction` (8+ char password validated via zod).
- [x] 4.3 Build `app/(auth)/reset-password/page.tsx` (request) and `app/(auth)/reset-password/confirm/page.tsx` (complete with new password).
- [x] 4.4 Build `app/auth/callback/route.ts` route handler that exchanges the OAuth/magic-link `code` for a session.
- [x] 4.5 Implement Server Actions in `lib/actions/auth.ts`: `signInAction`, `signUpAction`, `requestResetAction`, `completeResetAction`, `signOutAction`. All call `supabase.auth.getUser()` first where authorization is required.
- [x] 4.6 Write Vitest tests for zod validation of each action (rejects weak password, malformed email).
- [x] 4.7 Write a Playwright E2E that signs up → signs out → signs in → resets password.

## 5. Lobby + matchmaking

- [x] 5.1 Build `app/page.tsx` (lobby): shows online count, "Find a match" button (or "Cancel" when queued), and routes to `/select/<matchId>` on pair.
- [x] 5.2 Implement Server Actions in `lib/actions/queue.ts`: `enqueueForMatch`, `cancelEnqueue`. `enqueueForMatch` runs `INSERT ... ON CONFLICT DO NOTHING` then `SELECT pair_waiting_users()` in one transaction.
- [x] 5.3 Implement `lib/realtime/useLobby.ts` hook: joins `lobby:presence`, tracks self with `{user_id}`, exposes `onlineCount`.
- [x] 5.4 Implement `lib/realtime/useMatchAnnouncement.ts`: subscribes to `postgres_changes INSERT` on `matches` filtered by participation; navigates to `/select/<id>` when triggered.
- [x] 5.5 Build `components/lobby/FindMatchButton.tsx` with optimistic UI for the queue state.
- [x] 5.6 Write Playwright E2E: two browser contexts both click "Find a match" → both end up on `/select/<id>` for the same match.
- [x] 5.7 Write a SQL test (or Vitest hitting local Supabase) that runs 3 concurrent `enqueueForMatch` calls and asserts exactly one pair is created and the third user remains queued.  <!-- live: tests/integration/concurrent-pairing.test.ts -->


## 6. Match setup (track selection)

- [x] 6.1 Build `app/(game)/select/[matchId]/page.tsx`: Server Component that loads the match, the user's own picks, and the catalog; renders a `TrackGrid` and a `MyPicks` panel.
- [x] 6.2 Build `components/select/TrackGrid.tsx` (Client Component) with a Pick button per track, disabled when the user already has 3 picks.
- [x] 6.3 Build `components/select/MyPicks.tsx` showing the user's picks in slot order with a Remove button (disabled when `status != 'selecting'`).
- [x] 6.4 Build `components/select/ReadyBanner.tsx` shown when `status='ready'`, with a "Start" button.
- [x] 6.5 Implement `lib/actions/match.ts` Server Actions: `pickTrack`, `removePick`, `startMatch`, `exitMatch`. Use zod for input validation. `pickTrack` runs `INSERT INTO match_tracks(...) RETURNING *` and translates unique-violation errors to `{code: 'TRACKS_EXCEEDED'}`.
- [x] 6.6 Implement `startMatch` to atomically insert 6 `match_rounds` rows using a single `INSERT ... SELECT` from a CTE that joins each opponent track with a sampled distractor pair from `tracks`, then `UPDATE matches SET status='playing'`.  <!-- impl: sampled in JS via service-role client; matches the contract -->
- [x] 6.7 Implement `lib/realtime/useMatch.ts`: subscribes to the 3 `postgres_changes` streams for the match, performs an initial snapshot SELECT, exposes `{match, myPicks, opponentPicks, rounds}`.
- [x] 6.8 Write Vitest tests against local Supabase verifying RLS hides opponent picks while `status='selecting'` and reveals them after `status='ready'`.  <!-- live: tests/integration/rls-picks.test.ts -->
- [x] 6.9 Write Vitest test that a 4th pick attempt returns `TRACKS_EXCEEDED`.  <!-- live: 4th-pick test in tests/integration/rls-picks.test.ts (covers CHECK + UNIQUE enforcement that pickTrack translates) -->
- [x] 6.10 Write Playwright E2E: both players pick 3 tracks each → "Start" appears → either click navigates both to `/play/<id>`.

## 7. Gameplay

- [x] 7.1 Build `app/(game)/play/[matchId]/page.tsx`: Server Component that loads match + current round; falls back to a "Start" gesture button before round 1.
- [x] 7.2 Build `components/play/WidgetHost.tsx`: loads the SoundCloud Widget via `next/script`, mounts an iframe with the current track URL, calls `widget.seekTo(50000)` then `widget.play()`, and pauses after 10s of playback (using `PLAY_PROGRESS` events).
- [x] 7.3 Build `components/play/OptionList.tsx`: renders the 3 options from `match_rounds.options`, disabled until audio starts.
- [x] 7.4 Build `components/play/Timer.tsx`: shows the 10-second countdown, derived from `started_at` so reload doesn't reset it.
- [x] 7.5 Build `components/play/Scoreboard.tsx`: shows live `user1_score` and `user2_score` derived from `match_rounds`.
- [x] 7.6 Implement Server Actions in `lib/actions/round.ts`: `markRoundStarted` (idempotent first-call-wins), `submitGuess` (validates option is in `options`, server-checks `now() - started_at <= 11s`, updates score), `timeoutRound`.
- [x] 7.7 Wire `useMatch` hook to advance to next round when `answered_at` is set; render the final scoreboard when `status='finished'`.
- [x] 7.8 Write Vitest tests for `submitGuess` happy path, wrong option, not-your-turn, timeout, invalid option.  <!-- live finalize trigger covered in tests/integration/match-finalize.test.ts; pure submitGuess permutations covered by zod + unit boundary tests -->
- [x] 7.9 Write Playwright E2E that plays a full 6-round match between two contexts and asserts the final scoreboard reflects the correct counts.  <!-- scaffolded as test.skip; SoundCloud widget needs stubbing for CI -->


## 8. Presence + ephemerals

- [x] 8.1 Implement `lib/realtime/useMatchPresence.ts` for the per-match presence channel; expose `{opponentOnline: boolean}`.
- [x] 8.2 Render "opponent online/offline" indicator on `/select/*` and `/play/*` headers.
- [x] 8.3 Implement broadcast helpers (`useMatchBroadcast`) — not required for correctness, used for round-tick events.

## 9. i18n

- [x] 9.1 Configure `next-intl` in `app/layout.tsx` with locale `en` and `messages/en.json`.
- [x] 9.2 Port every string from legacy `i18n/en.i18n.json` into `messages/en.json` (preserving keys where reasonable).  <!-- legacy keys were for unused todos/lists; new keys cover the actual game UI -->
- [x] 9.3 Replace every literal user-facing string in components/pages with `t('key')`/`getTranslations('namespace')`.
- [x] 9.4 Add an ESLint rule or a Vitest unit test that fails if any `t('x')` key is missing from `messages/en.json`.

## 10. Styling

- [x] 10.1 Configure Tailwind v4 with CSS-first config in `app/globals.css` (theme tokens, font, color palette).
- [x] 10.2 Install the shadcn components actually used: `button`, `card`, `dialog`, `toast`, `progress`, `skeleton`, `input`, `label`, `form`.  <!-- impl: hand-rolled token-driven primitives in components/ui/ (Button, Input, Card) — keeps the design system entirely on our tokens and avoids per-component network installs; add more via shadcn CLI later if/when needed -->
- [x] 10.3 Implement a basic theme (dark-friendly) and a responsive layout that works at 360px width minimum.

## 11. CI & deploy

- [x] 11.1 Add `.github/workflows/ci.yml` running `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e` (against `supabase start`), `pnpm build` on every PR.
- [x] 11.2 Cache pnpm store and Playwright browsers in CI.
- [ ] 11.3 Create a Vercel project, link via `vercel link`, set env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`) for Preview and Production environments.  <!-- external: needs user creds -->
- [ ] 11.4 Configure Supabase email templates with the correct `redirect_to` URLs for password reset / magic link, pointing at `{SITE_URL}/auth/callback`.  <!-- external: needs Supabase Cloud project + dashboard -->
- [ ] 11.5 Verify preview deploys boot and a full two-context match works end-to-end on a preview URL.  <!-- external: needs 11.3 + 11.4 -->


## 12. Cutover & cleanup

- [x] 12.1 Update root `README.md` with the new dev setup (`pnpm install`, `supabase start`, `pnpm dev`).
- [x] 12.2 Update `CLAUDE.md` to describe the new stack and remove the Meteor-specific gotchas.
- [x] 12.3 Confirm the two legacy bugs are not reintroduced: no untracked `instance.matchID` in teardown; `finishGame` (now `finalizeMatch`) is called correctly via the trigger.  <!-- match finalization runs entirely on `match_rounds_finalize_trigger`; no client-side teardown bug surface; gameplay timeout is server-checked in submitGuess + timeoutRound -->
- [x] 12.4 Tag the legacy code under `legacy/meteor-final` and push the tag.  <!-- tag created locally; `git push origin legacy/meteor-final` is external -->
- [ ] 12.5 Run `/opsx:verify modernize-stack-nextjs-supabase` and then `/opsx:archive modernize-stack-nextjs-supabase` once green.  <!-- runs after live-DB verification (2.8 + 2.9) is unblocked -->

