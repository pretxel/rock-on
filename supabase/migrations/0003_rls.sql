-- Row Level Security

alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.match_queue enable row level security;
alter table public.matches enable row level security;
alter table public.match_tracks enable row level security;
alter table public.match_rounds enable row level security;

-- profiles
create policy "profiles_self_read"
  on public.profiles for select
  to authenticated
  using (true);

create policy "profiles_self_update"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- tracks: authenticated read, no client write
create policy "tracks_authenticated_read"
  on public.tracks for select
  to authenticated
  using (true);

-- match_queue: own row only
create policy "match_queue_self_select"
  on public.match_queue for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "match_queue_self_insert"
  on public.match_queue for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "match_queue_self_delete"
  on public.match_queue for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- matches: only participants can read
create policy "matches_participant_read"
  on public.matches for select
  to authenticated
  using (
    (select auth.uid()) in (user1_id, user2_id)
  );

-- (no client insert/update policy on matches — service role or trigger only)

-- match_tracks
-- Always allow the picker to read their own picks.
-- Opponent picks are visible only once the match reaches >= 'ready'.
create policy "match_tracks_own_read"
  on public.match_tracks for select
  to authenticated
  using (picker_id = (select auth.uid()));

create policy "match_tracks_opponent_read_after_ready"
  on public.match_tracks for select
  to authenticated
  using (
    exists (
      select 1
      from public.matches m
      where m.id = match_tracks.match_id
        and (select auth.uid()) in (m.user1_id, m.user2_id)
        and m.status in ('ready', 'playing', 'finished', 'abandoned')
    )
  );

create policy "match_tracks_self_insert"
  on public.match_tracks for insert
  to authenticated
  with check (
    picker_id = (select auth.uid())
    and exists (
      select 1
      from public.matches m
      where m.id = match_tracks.match_id
        and (select auth.uid()) in (m.user1_id, m.user2_id)
        and m.status = 'selecting'
    )
  );

create policy "match_tracks_self_delete"
  on public.match_tracks for delete
  to authenticated
  using (
    picker_id = (select auth.uid())
    and exists (
      select 1
      from public.matches m
      where m.id = match_tracks.match_id
        and m.status = 'selecting'
    )
  );

-- match_rounds: participants read only; writes only via service role
create policy "match_rounds_participant_read"
  on public.match_rounds for select
  to authenticated
  using (
    exists (
      select 1
      from public.matches m
      where m.id = match_rounds.match_id
        and (select auth.uid()) in (m.user1_id, m.user2_id)
    )
  );

-- Realtime publication
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.match_tracks;
alter publication supabase_realtime add table public.match_rounds;
