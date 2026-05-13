-- Matchmaking helpers
-- 1. Pair the two oldest waiters into a new match (atomic, concurrency-safe).
-- 2. Auto-create a profile row on signup.

create or replace function public.pair_waiting_users()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user1 uuid;
  v_user2 uuid;
  v_match_id uuid;
begin
  -- Lock and remove the two oldest queue rows in a single statement.
  with claimed as (
    select user_id
    from public.match_queue
    order by enqueued_at asc
    limit 2
    for update skip locked
  )
  delete from public.match_queue q
  using claimed c
  where q.user_id = c.user_id
  returning q.user_id, q.enqueued_at into v_user1, v_user2;
  -- The returning above only captures one row; do it properly with a cte:

  -- (rewrite using array_agg to capture both rows)
  -- The CTE above is replaced below.
  return null;
end;
$$;

-- Replace with a correct implementation that captures both rows.
create or replace function public.pair_waiting_users()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids uuid[];
  v_user1 uuid;
  v_user2 uuid;
  v_match_id uuid;
begin
  with claimed as (
    select user_id
    from public.match_queue
    order by enqueued_at asc
    limit 2
    for update skip locked
  ),
  deleted as (
    delete from public.match_queue q
    using claimed c
    where q.user_id = c.user_id
    returning q.user_id, q.enqueued_at
  )
  select array_agg(user_id order by enqueued_at asc)
  from deleted
  into v_ids;

  if v_ids is null or array_length(v_ids, 1) < 2 then
    -- Not enough waiters; put any single claimed row back is unnecessary because
    -- we only delete after the select-for-update; but to be safe, exit cleanly.
    if v_ids is not null and array_length(v_ids, 1) = 1 then
      -- Reinsert the lone claimant so they keep waiting.
      insert into public.match_queue (user_id, enqueued_at)
      values (v_ids[1], now())
      on conflict (user_id) do nothing;
    end if;
    return null;
  end if;

  v_user1 := v_ids[1];
  v_user2 := v_ids[2];

  insert into public.matches (user1_id, user2_id, status)
  values (v_user1, v_user2, 'selecting')
  returning id into v_match_id;

  return v_match_id;
end;
$$;

revoke all on function public.pair_waiting_users() from public;
grant execute on function public.pair_waiting_users() to authenticated, service_role;

-- Auto-create a profile when an auth.users row is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(split_part(new.email, '@', 1), 'player')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
