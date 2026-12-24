-- Duplicates (S0.7). Some companies list the same job several times at once (Bosch, one per opening).
-- After each run every such copy points at the newest one; lists show only that one, with the count.
-- Copies stay open and readable, so saved jobs and old links keep working. Null: shown as itself.
alter table public.jobs
  add column duplicate_of uuid references public.jobs (id) on delete set null;

create index jobs_duplicate_of_idx on public.jobs (duplicate_of) where duplicate_of is not null;
