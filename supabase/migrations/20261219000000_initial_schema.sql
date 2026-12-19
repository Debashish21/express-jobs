-- S0.2: storage for real jobs. See docs/specs/01-stage0-private-beta.md.
-- Tables: companies (the registry), jobs (one row per job at its source), ingest_runs (one row per company per run).

-- Companies we track, and which hiring system each uses (S0.3).
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  domain text not null unique,
  ats_system text not null check (ats_system in (
    'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'keka', 'zoho-recruit', 'careers-page'
  )),
  -- The company's id on that system, e.g. a Greenhouse board token; for careers pages, the page URL.
  board_id text not null,
  careers_url text,
  hires_in_india boolean not null default true,
  segments text[] not null default '{}', -- 'F' freshers, 'S' switchers
  active boolean not null default true,
  added_at timestamptz not null default now(),
  unique (ats_system, board_id)
);

-- One row per job at its source. Mirrors JobListing in src/types/portal.ts.
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,

  -- Where it came from (JobSource)
  source_system text not null,
  board_id text not null,
  source_job_id text not null,
  source_url text not null,
  company_domain text not null,

  slug text not null unique,
  title text not null,
  company text not null,
  company_stage text,
  category text not null,
  sub_role text not null default '',
  city text not null,
  raw_location text,
  work_mode text not null check (work_mode in ('On-site', 'Hybrid', 'Remote')),
  experience_band text not null,
  min_years smallint not null default 0,
  max_years smallint not null default 0,

  -- Labelled values: {minLpa, maxLpa, structure?, label: 'stated'|'estimate', evidence?} or null.
  salary jsonb check (salary is null or salary->>'label' in ('stated', 'estimate')),
  -- {policy, label, evidence?} or null.
  notice jsonb check (notice is null or notice->>'label' in ('stated', 'estimate')),

  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_at timestamptz,

  apply_url text not null,
  summary text not null default '',
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  skills text[] not null default '{}',
  hiring_process text[] not null default '{}',
  -- Stored for matching; the site shows a summary and links to the full text.
  description_html text,
  featured boolean not null default false,

  search tsvector generated always as (
    to_tsvector('english',
      coalesce(title, '') || ' ' || coalesce(company, '') || ' ' || coalesce(sub_role, '') || ' ' ||
      coalesce(city, '') || ' ' || coalesce(summary, ''))
  ) stored,
  updated_at timestamptz not null default now(),

  unique (source_system, board_id, source_job_id)
);

create index jobs_open_category_idx on public.jobs (category) where status = 'open';
create index jobs_open_city_idx on public.jobs (city) where status = 'open';
create index jobs_last_seen_idx on public.jobs (last_seen_at);
create index jobs_company_idx on public.jobs (company_id);
create index jobs_search_idx on public.jobs using gin (search);

-- One row per company per daily run: the raw numbers behind the quality report (S0.12).
create table public.ingest_runs (
  id bigint generated always as identity primary key,
  run_id uuid not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  fetched integer not null default 0,
  created integer not null default 0,
  updated integer not null default 0,
  closed integer not null default 0,
  error text
);

create index ingest_runs_run_idx on public.ingest_runs (run_id);
create index ingest_runs_company_idx on public.ingest_runs (company_id, started_at desc);

-- Security: nothing is writable from the browser. Ingestion uses the server-only secret key.
-- Visitors may read open jobs only; the registry and run logs stay private.
alter table public.companies enable row level security;
alter table public.jobs enable row level security;
alter table public.ingest_runs enable row level security;

create policy "Anyone can read open jobs"
  on public.jobs for select
  to anon, authenticated
  using (status = 'open');
