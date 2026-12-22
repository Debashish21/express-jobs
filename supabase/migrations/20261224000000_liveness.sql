-- Liveness (S0.6).

-- A closed job's page stays up for 7 days saying when it closed, with no apply button, so visitors may
-- read those too. Lists and search still ask for open jobs only.
drop policy "Anyone can read open jobs" on public.jobs;
create policy "Anyone can read open and recently closed jobs"
  on public.jobs for select
  to anon, authenticated
  using (status = 'open' or (status = 'closed' and closed_at > now() - interval '7 days'));

-- The daily link check: after each run, a random sample of open jobs has its listing opened the way a
-- visitor would, to measure how many of the links we show are dead. One row per link checked.
create table public.link_checks (
  id bigint generated always as identity primary key,
  checked_at timestamptz not null default now(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  source_system text not null,
  url text not null,
  -- live: the listing is up; dead: it's gone; unsure: we couldn't tell (blocked, timed out, server error).
  outcome text not null check (outcome in ('live', 'dead', 'unsure')),
  http_status integer,
  reason text not null default ''
);

create index link_checks_checked_at_idx on public.link_checks (checked_at desc);

-- Internal numbers for the quality report (S0.12): not readable from the browser.
alter table public.link_checks enable row level security;
