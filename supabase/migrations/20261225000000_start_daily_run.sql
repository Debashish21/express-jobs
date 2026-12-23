-- Start the daily run on time (S0.6). GitHub starts scheduled workflows when it has room: about 6 hours
-- late on 2026-12-22 and 2026-12-23. The database asks GitHub to start it at 06:00 IST instead; the
-- workflow's own schedule stays as a backup.
--
-- Needs a GitHub key in Vault named github_ingest_token: a fine-grained token for this repository only,
-- with Actions read and write. Until it's there, each try fails with a message in cron.job_run_details.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Not in the API's schemas, so visitors can't reach it.
create schema if not exists private;
revoke all on schema private from public;

create function private.start_daily_ingest() returns bigint
language plpgsql
set search_path = ''
as $$
declare
  token text;
begin
  -- The second try does nothing when the first one worked.
  if exists (select 1 from public.ingest_runs where started_at > now() - interval '90 minutes') then
    return null;
  end if;

  select decrypted_secret into token from vault.decrypted_secrets where name = 'github_ingest_token';
  if coalesce(token, '') = '' then
    raise exception 'No github_ingest_token in Vault: the daily run waits for GitHub''s own schedule';
  end if;

  -- GitHub's answer lands in net._http_response for a few hours.
  return net.http_post(
    url := 'https://api.github.com/repos/Debashish21/express-jobs/actions/workflows/ingest.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || trim(token),
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'User-Agent', 'supabase-pg-net'
    ),
    body := jsonb_build_object('ref', 'initial-app'),
    timeout_milliseconds := 15000
  );
end;
$$;

revoke all on function private.start_daily_ingest() from public, anon, authenticated;

-- 00:30 and 00:45 UTC: 06:00 and 06:15 IST.
select cron.schedule('start-daily-ingest', '30,45 0 * * *', 'select private.start_daily_ingest()');
