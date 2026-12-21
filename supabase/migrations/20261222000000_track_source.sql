-- S0.5: how each job's track was decided, so the AI step only sees jobs the rules weren't sure about.
--   rules       the title/department rules decided it
--   pending-ai  the rules guessed; waiting for the AI step (retried on every run until done)
--   ai          the AI step decided it; daily re-saves keep this answer
alter table public.jobs
  add column track_source text not null default 'rules',
  add column track_rule text,
  add column departments text[] not null default '{}';

alter table public.jobs
  add constraint jobs_track_source_check check (track_source in ('rules', 'pending-ai', 'ai'));

create index jobs_pending_ai_idx on public.jobs (first_seen_at)
  where status = 'open' and track_source = 'pending-ai';
