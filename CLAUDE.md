# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Rock On — multiplayer music-guessing game. Two users get matched, each picks 3 SoundCloud tracks, then take turns guessing the other player's tracks against a clock.

Stack: **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4** on **Supabase (Postgres + Auth + Realtime)**. Deployed on Vercel + Supabase Cloud. Node 22 LTS, pnpm 10.

> The pre-migration Meteor 1.7 + Blaze + Node 8 tree is preserved on the `legacy/meteor-final` git tag. Do **not** restore or reference it.

## Commands

```bash
pnpm install              # one-time
pnpm supabase:start       # local Postgres + Auth + Realtime via Docker
pnpm supabase:gen-types   # regenerate lib/supabase/database.types.ts
pnpm dev                  # Next.js dev (Turbopack), http://localhost:3000
pnpm typecheck            # tsc --noEmit
pnpm lint                 # next lint
pnpm test                 # Vitest unit
pnpm test:e2e             # Playwright (needs dev server + local Supabase)
pnpm build                # production build
```

## Architecture

### Entry points
- `app/layout.tsx` — root layout, dark mode, `NextIntlClientProvider`.
- `app/page.tsx` — landing or lobby depending on auth.
- `middleware.ts` — refreshes Supabase session cookies on every request; redirects unauth users away from `/select/*` and `/play/*`, and signed-in users away from `/(auth)/*`.

### Domain (`supabase/migrations/`)
- `profiles` — auto-populated by `on_auth_user_created` trigger from `auth.users`.
- `tracks` — read-only catalog (~50 rows seeded by `0002_seed_tracks.sql`). RLS: authenticated read only.
- `match_queue` — FIFO waiters; `UNIQUE(user_id)` keeps the same user from queuing twice. Pairing is atomic via `pair_waiting_users()` using `FOR UPDATE SKIP LOCKED`.
- `matches` — one row per game. `status` enum: `selecting → ready → playing → finished/abandoned`. RLS: only participants can read.
- `match_tracks` — 3 picks per player. `UNIQUE(match_id, picker_id, slot)`. Trigger flips `matches.status` to `'ready'` at 6 picks. RLS hides opponent picks until status is at least `'ready'`.
- `match_rounds` — 6 rounds per match (3 per guesser). `options` is a JSONB array of the 3 title choices, precomputed at `startMatch` time. Trigger sets `matches.status='finished'` and writes final scores when all 6 are answered.

### Game flow
1. `/` (Lobby): `enqueueForMatch` Server Action → inserts into `match_queue` → calls `pair_waiting_users()` RPC. Match-found is delivered via Realtime `postgres_changes INSERT` on `matches`.
2. `/select/[matchId]`: each player calls `pickTrack` 3 times. Sixth insert trigger flips status to `'ready'`; either player can call `startMatch`.
3. `startMatch` (service-role): inserts 6 `match_rounds` rows with precomputed `options`, flips status to `'playing'`. Idempotent on the 23505 unique violation.
4. `/play/[matchId]`: `useMatch` subscribes to all three tables; UI advances to the next round when `answered_at` is set. The guesser hears 10s of audio starting at offset 50000ms via the SoundCloud Widget; `submitGuess` server-checks `now() - started_at <= 11s`.

### Realtime channels
- `lobby:presence` — global online count.
- `match-announce:<userId>` — match-found push.
- `match:<id>` — postgres_changes on `matches`/`match_tracks`/`match_rounds` for the match.
- `match:<id>:presence` — opponent-online indicator.
- `match:<id>:bcast` — ephemeral broadcast events.

### Server Actions (`lib/actions/`)
- `auth.ts` — sign-in/up/magic-link/reset/sign-out. All authorize via `supabase.auth.getUser()`, never `getSession()`.
- `queue.ts` — `enqueueForMatch`, `cancelEnqueue`.
- `match.ts` — `pickTrack` (translates `23505` to `TRACKS_EXCEEDED`), `removePick` (renumbers slots), `startMatch`, `exitMatch`.
- `round.ts` — `markRoundStarted` (idempotent first-call-wins), `submitGuess` (validates option ∈ round.options, server-checks deadline), `timeoutRound`.

### UI conventions
- `app/` route groups: `(auth)`, `(game)`. Server Components default; Client Components only when needed (forms, realtime hooks).
- `components/ui/` — token-driven Button, Input, Card (hand-rolled on Tailwind tokens; not shadcn-installed). Tokens live in `app/globals.css` via Tailwind v4's `@theme` block.
- Forms use `useActionState(action, initial)` for Server-Action-driven flows.
- All user-facing strings live in `messages/en.json` and are read via `useTranslations` / `getTranslations`. A Vitest in `tests/unit/i18n-keys.test.ts` fails if any `t('x')` key is missing.

### Cross-cutting things to know
- Cookie-based auth via `@supabase/ssr`. Server reads always go through `createSupabaseServerClient()`.
- Service-role client (`lib/supabase/service.ts`) is for Server Actions that must bypass RLS (e.g. `startMatch` writes to `match_rounds`). **Never import it from a Client Component.**
- The SoundCloud Widget global `window.SC` is loaded via `next/script` on the play page only. Autoplay requires a user gesture — the play screen shows a "tap to start" button before the first round.
- Match completion is computed by a trigger on `match_rounds.answered_at`. Don't try to write `matches.user1_score`/`user2_score` from client code; the trigger derives them.

## Gotchas

- `supabase start` needs Docker Desktop running. On first run it downloads ~2GB of images.
- `pnpm supabase:gen-types` overwrites `lib/supabase/database.types.ts`. The hand-typed shim in that file is kept in sync with `0001_init.sql` but is only a fallback for type-checking without a running DB.
- `pg_cron` is not on every Supabase tier. `0006_cron.sql` is wrapped in `DO $$ ... EXCEPTION WHEN OTHERS THEN ... $$` and no-ops gracefully; synchronous pairing in `enqueueForMatch` covers the common case anyway.
- Some seed SoundCloud URLs may be region-locked or removed by their uploaders; this is a content concern, not a code bug. Re-seeding is idempotent (`ON CONFLICT (url) DO NOTHING`).
- Realtime `postgres_changes` events respect RLS — non-participants never receive events for a match they don't belong to.

## Spec workflow

Active OpenSpec changes live under `openspec/changes/<name>/`. Use the `opsx:*` skills (e.g. `/opsx:propose`, `/opsx:apply`, `/opsx:verify`, `/opsx:archive`) for any non-trivial change.

# userEmail
The user's email address is pretxel100@gmail.com.
