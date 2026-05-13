# Rock On

Multiplayer music-guessing game. Two players match up, each picks 3 SoundCloud tracks, then take turns guessing the other player's tracks against a clock.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Supabase (Postgres + Auth + Realtime) · Playwright + Vitest. Deployed on Vercel + Supabase Cloud.

> Migrated from a legacy Meteor 1.7 + Blaze + Node 8 implementation. The pre-migration tree is preserved on the `legacy/meteor-final` tag.

## Prerequisites

- Node 22+ (see `.nvmrc`)
- pnpm 10+
- Docker Desktop (for local Supabase)
- Supabase CLI (`brew install supabase/tap/supabase`)

## Setup

```bash
pnpm install
cp .env.local.example .env.local
pnpm supabase:start            # boots local Postgres + Auth + Realtime, applies migrations
pnpm supabase:gen-types        # generates lib/supabase/database.types.ts
```

`supabase start` prints the local anon and service-role keys — paste them into `.env.local`.

## Dev loop

```bash
pnpm dev                       # Next.js dev server on :3000 (Turbopack)
pnpm typecheck                 # tsc --noEmit
pnpm lint                      # next lint
pnpm test                      # Vitest (unit)
pnpm test:e2e                  # Playwright (needs local Supabase + dev server)
```

## Architecture

- `app/` — App Router routes. Route groups: `(auth)` (sign-in/up/reset), `(game)` (select/play). Plus `/` (lobby) and `/auth/callback`.
- `components/` — UI primitives (`ui/`) and feature components (`auth/`, `lobby/`, `select/`, `play/`).
- `lib/supabase/` — `server.ts` (Server Component/Action client, cookies adapter), `client.ts` (memoized browser client), `service.ts` (service-role, server-only), `middleware.ts` (session refresh + auth gates).
- `lib/actions/` — Server Actions: `auth`, `queue`, `match`, `round`.
- `lib/realtime/` — Hooks for Realtime channels: `useLobbyPresence`, `useMatchAnnouncement`, `useMatch`, `useMatchPresence`, `useMatchBroadcast`.
- `lib/validation/` — Zod schemas for action inputs.
- `messages/` — `next-intl` translation bundles (`en.json`).
- `supabase/migrations/` — Schema, seed catalog, RLS, `pair_waiting_users()`, status triggers, optional `pg_cron` schedule.
- `tests/unit/` — Vitest. `tests/e2e/` — Playwright (multi-context).

## Domain model

```
profiles      (auto-created on signup via on_auth_user_created trigger)
tracks        (~50 SoundCloud rows seeded by 0002_seed_tracks.sql)
match_queue   (1 row per waiting user — FOR UPDATE SKIP LOCKED pairing)
matches       (status: selecting → ready → playing → finished/abandoned)
match_tracks  (3 picks per player; trigger flips status to ready at 6 picks)
match_rounds  (6 rounds per match; trigger flips status to finished when all answered)
```

## Realtime channels

- `lobby:presence` — global online count
- `match-announce:<userId>` — postgres_changes INSERT on `matches`, navigates to setup
- `match:<id>` — postgres_changes on `matches`/`match_tracks`/`match_rounds`
- `match:<id>:presence` — opponent-online indicator
- `match:<id>:bcast` — ephemeral events (round ticks, hover indicator)

## Deploy

- **Vercel:** link via `vercel link`, set env vars per environment (preview + production). The CI workflow runs `pnpm build` so a successful push deploys via Vercel's Git integration.
- **Supabase Cloud:** push migrations with `supabase db push --linked` after `supabase link --project-ref <ref>`. Update the Auth email templates so the password-reset and magic-link redirects point at `${SITE_URL}/auth/callback`.

## Notes

- The SoundCloud Widget script is loaded client-side from `https://w.soundcloud.com/player/api.js`. No SoundCloud API key.
- Auth uses cookie-based sessions via `@supabase/ssr`. Server-side code validates with `getUser()`, not `getSession()`.
- The previous Meteor codebase had two latent bugs (undefined `instance.matchID` in teardown; `finishGame.call` missing parentheses). Both are absent here — the equivalent flows are server-driven (triggers + Server Actions).
