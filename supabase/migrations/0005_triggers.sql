-- Status-transition triggers

-- 1. When match_tracks reaches 6 rows for a match, flip status to 'ready'.
create or replace function public.match_tracks_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.match_tracks
  where match_id = new.match_id;

  if v_count >= 6 then
    update public.matches
    set status = 'ready'
    where id = new.match_id and status = 'selecting';
  end if;

  return new;
end;
$$;

drop trigger if exists match_tracks_ready_trigger on public.match_tracks;
create trigger match_tracks_ready_trigger
  after insert on public.match_tracks
  for each row execute function public.match_tracks_after_insert();

-- 2. When the 6th match_round.answered_at is set, mark match finished
--    and update scores from the round data.
create or replace function public.match_rounds_after_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_unanswered int;
  v_user1 uuid;
  v_user2 uuid;
  v_score1 int;
  v_score2 int;
begin
  if new.answered_at is null then
    return new;
  end if;

  select count(*)
  into v_unanswered
  from public.match_rounds
  where match_id = new.match_id and answered_at is null;

  if v_unanswered = 0 then
    select user1_id, user2_id
    into v_user1, v_user2
    from public.matches
    where id = new.match_id;

    select
      coalesce(sum(case when guesser_id = v_user1 and correct then 1 else 0 end), 0),
      coalesce(sum(case when guesser_id = v_user2 and correct then 1 else 0 end), 0)
    into v_score1, v_score2
    from public.match_rounds
    where match_id = new.match_id;

    update public.matches
    set status = 'finished',
        finished_at = now(),
        user1_score = v_score1,
        user2_score = v_score2
    where id = new.match_id and status = 'playing';
  end if;

  return new;
end;
$$;

drop trigger if exists match_rounds_finalize_trigger on public.match_rounds;
create trigger match_rounds_finalize_trigger
  after update of answered_at on public.match_rounds
  for each row execute function public.match_rounds_after_update();
