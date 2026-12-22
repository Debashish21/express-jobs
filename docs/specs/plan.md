# Express Jobs: Stage 0 plan

The board view of `README.md` and `01-stage0-private-beta.md`. Run `npm run plan` and open http://localhost:4321.

Each card is one line: `- ID Title · key: value · key: value`. Move a card by moving its line to another column heading, or with the menu on the board. Indented `  - ` lines under a card are notes.

## Milestones

- Prep: Research and planning · goal: Research closed, specs approved, PR merged
- A: Foundations · goal: Data model, database, daily run, first 100 companies
- B: First real jobs · goal: ~2,000 real Greenhouse, Lever and Ashby jobs searchable
- C: Trustworthy · goal: Every job checked within 24 h; dead links and duplicates measured
- D: Breadth · goal: ≥10,000 jobs from ≥400 companies; salary and notice labelled
- E: Beta ready · goal: Sample data removed, lawyer sign-off, 50–100 beta users invited

## To do

- S0.8b Freshness ladder and Fresh stamp · milestone: C · size: S · features: M2, M8 · owner: Claude · needs: S0.6, S0.8
  - Fresh (0–7 days and live today) gets the stamp; Active 8–45; Open a while 46–90; Long-running 90+. No stamp for reposts. Never "Verified".
  - Concepts: https://claude.ai/artifact/N1etPTWu3TFAZ6B4SHfY81 Decided 2026-12-20: concept A, the rubber stamp, wording "FRESH" · "Posted N days ago • Live today"; small "FRESH · Nd" pill in lists.
- S0.6 Liveness and freshness · milestone: C · size: S · features: M2 · owner: Claude · needs: S0.4
- S0.7 Deduplication · milestone: C · size: S · features: M3 · owner: Claude · needs: S0.5
- S0.12 Quality report (internal page) · milestone: C · size: S · owner: Claude · needs: S0.6, S0.7
- S0.10 Connectors wave 2: Keka, Zoho, careers pages · milestone: D · size: L · features: M1 · owner: Claude · needs: S0.4
- S0.9 Salary and notice extraction with labels · milestone: D · size: M · features: M5 · owner: Claude · needs: S0.5
- S0.3b Company registry to 400+ · milestone: D · size: M · features: M1 · owner: Claude · needs: S0.3
- S0.11 Fit check and MCP on real listings · milestone: E · size: S · features: M7 · owner: Claude · needs: S0.8
- S0.14 Beta programme: invites, feedback, trust survey · milestone: E · size: S · owner: You · needs: S0.8
- T2 Track accuracy v2: a stronger model · milestone: E · size: S · owner: Claude · needs: S0.8
  - Once there are users: try a stronger (paid) model for all jobs, label a fresh batch and aim for 90%+. No "wrong track?" link on the site (decided 2026-12-22: it would make the site look unsure).
- E1 Remove the 60 sample jobs · milestone: E · size: S · owner: Claude · needs: S0.8, S0.10

## In progress

- S0.8 Site on real data: search, filters, job page, trust badge · milestone: B · size: M · features: M4, M6, M8 · owner: Claude · needs: S0.5, S0.6
  - Started 2026-12-22: /jobs, track pages and job pages read the real open jobs when `JOBS_SOURCE=live` (publishable key, open jobs only). Checked in Chrome against the first real run.
  - Fixed from that check: job page hides empty sections and links to the company's listing when a section is missing; "About the role" picks the role paragraph, not the company blurb (weak summaries 338 → 245 of 1,971); bullets no longer split mid-sentence (120 → 57 jobs); "no duties found" 1,142 → 571; a skill is never both required and nice to have; median CTC "Not stated" instead of ₹0; no sample pay range in track titles; long underscore titles wrap; the track bar wraps on wide screens so Finance shows.
  - The text fixes reach the site on the next daily run (fingerprints rewrite changed rows; AI track answers are kept).
  - Paging: the server filters and sends one page of 15 (/jobs 4.77 MB → ~230 KB in dev). Lists carry slim jobs; the quick view fetches duties and requirements from /api/jobs/[slug]. "Best resume match" fetches the filtered list from /api/jobs and ranks it in the browser, so the resume never leaves it.
  - Company type and notice filters (and the "Immediate joiners" links) are hidden until some job has that data (S0.9); old links with those filters are ignored.
  - Still open: duplicates (S0.7); 618 jobs first posted 90+ days ago look new (S0.6, S0.8b); the server reads every open job per request, so cache it or move filtering into the database before ~10,000 jobs (milestone D).
- S0.4 Connectors wave 1: Greenhouse, Lever, Ashby, SmartRecruiters · milestone: B · size: M · features: M1 · owner: Claude · needs: S0.1, S0.2, S0.3
  - All four built with contract tests on saved real responses (20 tests). Live check: `npm run connectors:check`.
  - Live run 2026-12-20: 60/60 boards read, 7,522 jobs, 1,976 in India (matches the registry for every company), 100% with description and date. SmartRecruiters took ~13 of the run's 15 min (one description request per job, 1 a second).
  - Open: only 8 Lever and 7 Ashby companies so far, short of 10 each; closes when S0.3 adds companies. Merged to initial-app on 2026-12-22 (PR #2) with all migrations applied; the daily ingest now runs at 06:00 IST.
- P2 Faster daily run · milestone: B · size: S · owner: Claude · needs: S0.4, S0.5
  - First real run 2026-12-22: 60/60 companies, 1,984 India jobs, 15 min (SmartRecruiters ~13), AI step 268 s (half of it waiting on a busy model).
  - Built: SmartRecruiters reuses saved descriptions (weekly refresh spread over the days); fingerprints so unchanged jobs are only marked as seen; separate track fingerprint so the AI's answer resets only when title, departments or description change; per-minute AI limit instead of a fixed gap, Google's own wait times on rate limits, backup model gemini-3.1-flash-lite when busy (scored level with the main model, 90.0% vs 86.3% on fresh-80b); repeated postings reuse an earlier AI answer; fetch and save timings per company.
  - Merged 2026-12-22 (PR #3); migration 20261223000000 applied. First run with fingerprints: 60/60, 0 unchanged (expected, every row got its first fingerprint). Check the saving on the 2026-12-23 run.
  - Later (with S0.7): one embedding per job in pgvector for duplicates, nearest-match tracks and search; prompt few-shot examples and bigger batches, kept only if the eval improves.
- S0.3 Company registry: first 100 companies · milestone: A · size: M · features: M1 · owner: Claude
  - 60 companies with 1,976 India jobs verified and synced to Supabase (27 Greenhouse, 18 SmartRecruiters, 8 Lever, 7 Ashby).
  - Name guessing finds about 1 in 6. Careers-page check (fixed to 8 at a time) finds the rest: Razorpay on Greenhouse under a long board name; 7 on Keka, 3 on Zoho Recruit for wave 2; Darwinbox 14 (parked), Workday 12 (waiting on legal).
  - Next: add Razorpay and other finds, grow candidates from public startup and GCC lists.

## Blocked

## Done

- S0.5 Normaliser: track, experience, city, work mode · milestone: B · size: M · features: M3 · owner: Claude · needs: S0.4 · done: 2026-12-22
  - Rules plus a Gemini free-tier step for the ~16% of jobs the rules guess at (waiting for AI, retried each run). Experience 96–100%. Track on three honest sets: rules + AI ~86% (85 / 87.5 / 86%); target lowered to 85% on 2026-12-22.
  - Merged in PR #2; migrations 20261221000000 and 20261222000000 applied 2026-12-22. Score changes with `npm run tracks:eval`.
- R1 Market research, phases 1–6 · milestone: Prep · owner: Claude · done: 2026-12-19
- R2 Market research presentation · milestone: Prep · owner: Claude · done: 2026-12-19
- R3 Specs roadmap and Stage 0 PRD · milestone: Prep · owner: Claude · done: 2026-12-19
- P1 Review and merge the market-research PR · milestone: Prep · owner: You · done: 2026-12-19
- D1 Choose the database: Supabase (Postgres) · milestone: A · owner: You · done: 2026-12-19
- D2 Create the stage-0 branch from initial-app · milestone: A · owner: Claude · needs: P1 · done: 2026-12-19
- S0.1 Data model v2: real jobs with provenance · milestone: A · size: S · features: M3, M5 · owner: Claude · needs: D2 · done: 2026-12-19
- S0.2 Storage and daily scheduler · milestone: A · size: M · features: M1, M2 · owner: Claude · needs: S0.1, D1 · done: 2026-12-20
  - Database live (Supabase, Mumbai). Run logic, Supabase store and daily GitHub Actions schedule built and smoke-tested on the live database.
  - The 100-company proof happens once S0.3 and S0.4 add companies and connectors.
- S0.13 Legal basics and lawyer review · milestone: A · features: M9 · owner: You · done: 2026-12-21
  - Longest lead time. Blocks the beta.
