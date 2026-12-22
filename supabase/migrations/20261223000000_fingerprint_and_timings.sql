-- Faster daily runs.
-- jobs.content_hash: a fingerprint of what the source says about a job. When it matches, the run only
-- marks the job as seen today instead of rewriting the whole row. Null for rows saved before this.
alter table public.jobs add column content_hash text;
-- jobs.track_hash: a fingerprint of what the AI reads (title, departments, description). The AI's track
-- is kept while it matches, so other changes to how we tidy jobs never send them back to the AI.
alter table public.jobs add column track_hash text;

-- ingest_runs: how much of each company's board was unchanged, and where the time went.
alter table public.ingest_runs
  add column unchanged integer not null default 0,
  add column fetch_ms integer,
  add column save_ms integer;
