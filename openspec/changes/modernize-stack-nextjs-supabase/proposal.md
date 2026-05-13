## Why

Rock On runs on Meteor 1.7.0.4 + Blaze + Node 8 — all end-of-life with no security patches, broken on modern macOS/Linux toolchains, and unhirable for contributors. The realtime music-guessing game concept is sound, but the stack blocks every future change: dependency upgrades, deploys, auth, mobile, and onboarding. Replatforming now preserves the gameplay while moving onto a stack that will still be supported in 5 years.

## What Changes

- **BREAKING**: Replace entire backend. Drop Meteor server, Mongo, `accounts-password`, `useraccounts:flow-routing`, `peppelg:random-opponent-matcher`, `mizzao:user-status`, `simple:rest`, `alanning:roles`, `tap:i18n`, `semantic:ui`.
- **BREAKING**: Replace entire frontend. Drop Blaze templates, FlowRouter, BlazeLayout, Session, ReactiveDict/Var. Move to Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + shadcn/ui.
- **BREAKING**: Replace data layer. Move from Mongo collections to Supabase Postgres with Row Level Security. Tables: `profiles`, `tracks`, `matches`, `match_tracks`, `match_rounds`, `presence`.
- **BREAKING**: Replace auth. Supabase Auth (email/password + magic link) replaces Meteor accounts. New `/sign-in`, `/sign-up`, `/reset-password` flows via `@supabase/ssr`.
- **BREAKING**: Replace realtime. Supabase Realtime (Postgres Changes + Presence + Broadcast channels) replaces Meteor pub/sub.
- **BREAKING**: Replace matchmaking. Server-side FIFO queue backed by Postgres + a `pg_cron` (or Edge Function) pairing job replaces the in-memory `RandomOpponentMatcher`.
- **BREAKING**: Replace seed/fixture path. `tracks` seeded via a Supabase migration, not server boot code.
- Fix two latent bugs from the legacy code while rewriting: `Template.main.onDestroyed` undefined `instance.matchID`, and `finishGame.call` missing parentheses.
- Add a test layer (Vitest + Playwright) — the old project had none.
- Add CI (GitHub Actions) — lint, typecheck, test, build.
- Deploy target: Vercel for the Next.js app, Supabase Cloud for the database/auth/realtime.

## Capabilities

### New Capabilities
- `auth`: Email/password and magic-link sign-up, sign-in, sign-out, password reset, session management via Supabase Auth + `@supabase/ssr` cookies.
- `track-catalog`: Read-only catalog of SoundCloud tracks (title, author, url) seeded via migration and exposed through a Postgres table with public read RLS.
- `matchmaking`: FIFO queue that pairs exactly two waiting users into a `matches` row, with idempotent enqueue and cancel.
- `match-setup`: Each of the two paired users picks exactly 3 tracks from the catalog; enforcement of the per-user 3-track limit; transition to "ready" when both users have 3 picks (total 6).
- `gameplay`: Round-based guessing. Player hears a 10-second clip (offset 50s) of opponent's chosen track via the SoundCloud Widget, picks correct title from 3 options against a clock, loops through 3 tracks, then finalizes scores.
- `realtime-sync`: Both players see queue state, opponent picks, ready state, current round, scores, and game end in real time via Supabase Realtime channels.
- `presence`: Online/offline indicator and active-user count via Supabase Realtime Presence.
- `i18n`: English-only at launch with extraction-ready translation layer (next-intl or similar) so additional locales can be added later.

### Modified Capabilities
<!-- None — no existing specs in openspec/specs/. -->

## Impact

- **Code**: Entire `client/`, `server/`, `imports/`, `.meteor/`, `public/`, `i18n/` trees are replaced. New layout under `app/`, `components/`, `lib/`, `supabase/migrations/`, `tests/`.
- **Dependencies**: Remove `package.json` Meteor dependencies. Add `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `tailwindcss@4`, `typescript`, `vitest`, `@playwright/test`, `zod`, `clsx`, `lucide-react`, shadcn registry.
- **Tooling**: Node 8 → Node 22 LTS. `meteor run` → `pnpm dev`. Add ESLint + Prettier + tsconfig.
- **Infra**: New Supabase project (Postgres + Auth + Realtime). New Vercel project. Two sets of env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- **External services**: SoundCloud Widget script still loaded client-side; no SoundCloud API key needed.
- **Data migration**: No production data to migrate — Meteor instance was dev-only. Seed catalog re-imported from `fixtures.js` into the SQL migration.
- **Risk**: Total rewrite — every code path is new. Gameplay parity is the acceptance bar. Realtime correctness (two clients agreeing on state) is the highest-risk area.
