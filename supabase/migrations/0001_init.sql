-- Rock On: initial schema
-- Domain: profiles, tracks, match_queue, matches, match_tracks, match_rounds

set search_path to public;

create extension if not exists pgcrypto;

-- profiles: app-level user record linked 1:1 with auth.users
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create index profiles_created_at_idx on public.profiles (created_at desc);

-- tracks: SoundCloud catalog
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  url text not null unique,
  created_at timestamptz not null default now()
);

create index tracks_title_idx on public.tracks (title);

-- match_queue: FIFO waiting room (at most one row per user)
create table public.match_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enqueued_at timestamptz not null default now()
);

create index match_queue_enqueued_at_idx on public.match_queue (enqueued_at asc);

-- matches: a single game between two users
create type public.match_status as enum (
  'selecting',
  'ready',
  'playing',
  'finished',
  'abandoned'
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid not null references auth.users(id) on delete cascade,
  user2_id uuid not null references auth.users(id) on delete cascade,
  status public.match_status not null default 'selecting',
  user1_score int not null default 0,
  user2_score int not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint matches_distinct_users check (user1_id <> user2_id)
);

create index matches_user1_idx on public.matches (user1_id, status);
create index matches_user2_idx on public.matches (user2_id, status);
create index matches_status_created_idx on public.matches (status, created_at desc);

-- match_tracks: each player's 3 picks per match
create table public.match_tracks (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  picker_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete restrict,
  slot smallint not null,
  created_at timestamptz not null default now(),
  constraint match_tracks_slot_range check (slot between 1 and 3),
  constraint match_tracks_unique_slot unique (match_id, picker_id, slot),
  constraint match_tracks_unique_track unique (match_id, picker_id, track_id)
);

create index match_tracks_match_idx on public.match_tracks (match_id);
create index match_tracks_picker_idx on public.match_tracks (match_id, picker_id);

-- match_rounds: gameplay round records (6 per match)
create table public.match_rounds (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  round_no smallint not null,
  guesser_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete restrict,
  options jsonb not null,
  chosen_title text,
  correct boolean,
  started_at timestamptz,
  answered_at timestamptz,
  constraint match_rounds_round_range check (round_no between 1 and 6),
  constraint match_rounds_unique_no unique (match_id, round_no)
);

create index match_rounds_match_idx on public.match_rounds (match_id, round_no);
create index match_rounds_active_idx on public.match_rounds (match_id) where answered_at is null;
