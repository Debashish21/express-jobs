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

- S0.13 Legal basics and lawyer review · milestone: A · features: M9 · owner: You
  - Longest lead time. Blocks the beta.
- S0.8 Site on real data: search, filters, job page, trust badge · milestone: B · size: M · features: M4, M6, M8 · owner: Claude · needs: S0.5, S0.6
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
- E1 Remove the 60 sample jobs · milestone: E · size: S · owner: Claude · needs: S0.8, S0.10

## In progress

- S0.5 Normaliser: track, experience, city, work mode · milestone: B · size: M · features: M3 · owner: Claude · needs: S0.4
  - Rules built for India filter, track and sub-role, experience, city (28 cities with tiers), work mode, summary, requirements and skills. 310 real jobs hand-labelled in tests/fixtures/normalise.
  - Experience passes (96–100%, also on unseen jobs). Track: 97% on the tuning sample but ~80% on unseen holdouts, below the 90% bar. Misses: Bosch internal titles and ambiguous roles.
  - Today's 1,990 India jobs: 12% Other (3% unclassified), 11% experience not stated, only 7% fresher or 0–2 years.
  - AI track step built (Gemini free tier, gemini-3.5-flash-lite): only jobs the rules guess at go to it, saved as "waiting for AI" and retried every run; fail-soft, 100 requests a run at most. Key in .env.local and GitHub secrets.
  - Three rounds of rule fixes (sales, HR and quality titles; pre-sales to AI; design and systems engineers; business systems; controls; customer service and engineering departments; AI-app builders), each reviewed against every changed job in the 1,990-job snapshot.
  - Definitions decided 2026-12-22: AI-app builders are AI, ML & Data when building LLM/agent/ML systems is the main job; Bosch systems, V&V and test engineering is Other unless clearly software. Five old labels updated to match, each noted in its fixture.
  - Honest tests (labelled before scoring): rules 83% / 85% / 80%, rules + AI for unclear 85% / 87.5% / 86% (fresh-60, fresh-80, fresh-80b). Rules + AI is a steady ~86%, below the 90% bar; tuned sets score 96–99%, so more rule tuning mostly fixes seen jobs.
  - Waiting on: decision on the 90% bar (accept ~86% for the beta with a "wrong track?" report, or a stronger model); apply migrations 20261221000000 and 20261222000000 after merge.
- S0.4 Connectors wave 1: Greenhouse, Lever, Ashby, SmartRecruiters · milestone: B · size: M · features: M1 · owner: Claude · needs: S0.1, S0.2, S0.3
  - All four built with contract tests on saved real responses (20 tests). Live check: `npm run connectors:check`.
  - Live run 2026-12-20: 60/60 boards read, 7,522 jobs, 1,976 in India (matches the registry for every company), 100% with description and date. SmartRecruiters takes ~15 min a day at 1 request per second.
  - Open: only 8 Lever and 7 Ashby companies so far, short of 10 each; closes when S0.3 adds companies. Daily ingest stays off until the S0.5 normaliser lands.
- S0.3 Company registry: first 100 companies · milestone: A · size: M · features: M1 · owner: Claude
  - 60 companies with 1,976 India jobs verified and synced to Supabase (27 Greenhouse, 18 SmartRecruiters, 8 Lever, 7 Ashby).
  - Name guessing finds about 1 in 6. Careers-page check (fixed to 8 at a time) finds the rest: Razorpay on Greenhouse under a long board name; 7 on Keka, 3 on Zoho Recruit for wave 2; Darwinbox 14 (parked), Workday 12 (waiting on legal).
  - Next: add Razorpay and other finds, grow candidates from public startup and GCC lists.

## Blocked

## Done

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
