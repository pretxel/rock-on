-- Optional: pair-queue safety-net via pg_cron.
-- Some Supabase tiers do not include pg_cron; wrap so this migration no-ops there.

do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron not available on this tier; skipping cron schedule.';
    return;
  end;

  -- Idempotent schedule: remove any prior version then create.
  begin
    perform cron.unschedule('rock_on_pair_waiters');
  exception when others then
    null;
  end;

  perform cron.schedule(
    'rock_on_pair_waiters',
    '10 seconds',
    $sql$ select public.pair_waiting_users(); $sql$
  );
end $$;
