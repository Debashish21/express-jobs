# Specs roadmap: how we start building

Written 2026-12-19. Source of truth for *what* to build: `docs/market-research/06-roadmap.md` (features M1–M9, L1–L8, G1–G7). This folder covers *how and in what order* we build it.

## How we work

- **Spec before code.** Every build item gets a short spec (problem, scope, acceptance criteria, done when) before work starts. Small items live inside a stage PRD; large ones get their own file.
- **Thin vertical slices.** Each milestone ends with something visible on the site, running on real data, not a finished back end with no screen.
- **One stage at a time.** We don't start Stage 1 specs in code until Stage 0's exit metrics are met. Ideas for later go in the Parking lot at the bottom.
- **Measure from day one.** Every data spec reports its own numbers (jobs, companies, dead links, duplicates) into one quality report.
- **Never break the trust rules:** official sources only, no beating CAPTCHAs or bot protection, no collecting applications, no seeker data sold or shared.

## The specs, by stage

### Stage 0: private beta (real data) — PRD: [`01-stage0-private-beta.md`](01-stage0-private-beta.md)

| Spec | What | Feature | Size | Depends on |
|---|---|---|---|---|
| **S0.1** | Data model v2: real jobs with provenance (stated vs estimated vs unknown) | M3, M5 | S | — |
| **S0.2** | Storage and daily scheduler | M1, M2 | M | S0.1 |
| **S0.3** | Company registry: 400+ Indian employers mapped to their hiring system | M1 | M (ongoing) | — |
| **S0.4** | Connectors, wave 1: Greenhouse, Lever, Ashby | M1 | M | S0.1–S0.3 |
| **S0.5** | Normaliser: track, experience band, city, work mode | M3 | M | S0.4 |
| **S0.6** | Liveness and freshness | M2 | S | S0.4 |
| **S0.7** | Deduplication | M3 | S | S0.5 |
| **S0.8** | Site on real data: search, filters, job page, trust badge | M4, M6, M8 | M | S0.5–S0.6 |
| **S0.9** | Salary and notice extraction with labels | M5 | M | S0.5 |
| **S0.10** | Connectors, wave 2: SmartRecruiters, Keka, Zoho Recruit, careers pages with job markup | M1 | L | S0.4 |
| **S0.11** | Resume fit check and MCP on real listings | M7 | S | S0.8 |
| **S0.12** | Quality report (internal page) | All | S | S0.6–S0.7 |
| **S0.13** | Legal basics and lawyer review | M9 | — (owner) | Start now |
| **S0.14** | Beta programme: invites, feedback, trust survey | Exit metrics | S | S0.8 |

**Workday** is not in wave 1 or 2. Phase 6 found that Workday's own site terms forbid scraping, so it waits for the lawyer review (S0.13).

### Stage 1: public launch (specs written when Stage 0 exits)

| Spec | Feature |
|---|---|
| S1.1 Light account (email only) and saved jobs | L6 prerequisite |
| S1.2 "Jobs that fit me" ranked by resume | L1 |
| S1.3 Scam check | L2 |
| S1.4 Interview prep and skill bridges on real listings | L3, L4 |
| S1.5 Email alerts (weekly) | L6 |
| S1.6 Notice-period filter | L8 |
| S1.7 Salary estimates (licence or user reports) | L5 |
| S1.8 MCP directory listings (ChatGPT, Claude) | L7 |
| S1.9 Analytics: active users, apply clicks, retention | Exit metrics |

### Stage 2: growth and Pro (specs written when Stage 1 exits)

| Spec | Feature |
|---|---|
| S2.1 Payments and Pro plan (UPI Autopay, refunds, cancel in one tap) | G1, G2 |
| S2.2 Assisted apply pilot: daily 20, browser extension, application tracker | G1 |
| S2.3 Resume improvement (never invents skills) | G2 |
| S2.4 Labelled course links | G3 |
| S2.5 WhatsApp or Telegram alerts channel | G4 |
| S2.6 Company insight from our own data | G5 |
| S2.7 Career-break and flexible-hours flags | G6 |
| S2.8 Free referral community | G7 |

## Build order for Stage 0

Each milestone ends with something we can see and measure. Sizes assume one builder working with Claude Code; treat them as rough.

```
Milestone A  Foundations         S0.1  S0.2  S0.3 (first 100 companies)  S0.13 starts
     │
Milestone B  First real jobs      S0.4  S0.5  S0.8 (behind a "real data" switch)
     │       → site shows ~2,000 live jobs from ~100 companies
     │
Milestone C  Trustworthy          S0.6  S0.7  S0.12  badge in S0.8
     │       → every job checked within 24 h, duplicates and dead links measured
     │
Milestone D  Breadth              S0.10  S0.3 (to 400+)  S0.9
     │       → ≥10,000 jobs from ≥400 companies; salary and notice labelled
     │
Milestone E  Beta ready           S0.11  S0.14  sample data removed  lawyer sign-off
             → invite 50–100 beta users; run 3–4 weeks; check exit metrics
```

| Milestone | Rough size | Demo at the end |
|---|---|---|
| A | ~1 week | Registry file with 100 companies; database tables; a scheduled job that runs |
| B | ~2 weeks | Real Greenhouse/Lever/Ashby jobs searchable on the site |
| C | ~1 week | Quality report: live jobs, checked today, dead-link and duplicate rates |
| D | ~2–3 weeks | 10k+ jobs; salary and notice shown with "Stated" labels |
| E | ~1 week, then the beta | Beta invite sent; feedback form live |

**Why this order:**

- **The registry (S0.3) starts first and never stops.** Coverage is risk #1. If we can't reach 400 companies on open hiring systems, we learn it in Milestone B, not after building features.
- **Wave 1 connectors first** because Greenhouse, Lever and Ashby have clean public JSON feeds. They prove the whole pipeline end to end at low effort.
- **Liveness comes almost free.** For hiring-system feeds we pull the company's full board each day, so a job missing from today's pull is closed. No per-job checks needed except for careers pages.
- **Salary and notice (S0.9) come after the pipeline works,** because they parse fields and text the connectors already store.
- **The lawyer review starts in Milestone A** because it has the longest lead time and blocks the public beta.

## Decisions to make before Milestone A

These block S0.1–S0.2. My recommendation comes first in each.

| Decision | Recommendation | Why |
|---|---|---|
| Database | **Decided 2026-12-19: Supabase** (Postgres, free tier). Project `express-jobs`, Mumbai (`ap-south-1`), org Express Jobs. Schema changes live in `supabase/migrations/` and are applied after merge; no GitHub integration for now | Relational data, full-text search is enough for 10k–50k jobs, generous free tiers |
| Where ingestion runs | **Decided 2026-12-20: a GitHub Actions schedule** running `npm run ingest` daily at 06:00 IST | The site isn't hosted yet; runs don't depend on hosting, have no 5-minute limit, and are free on a public repo |
| Search | **Postgres full-text plus the existing `filterJobs` rules** | No search service needed at this size |
| Job description text | **Store the full text for matching; show a summary plus a link** until the lawyer says otherwise | Copyright risk (Phase 6, risk #2) |
| Branch | Cut **`stage-0`** from `market-research` | Keeps research and build history separate |

## Parking lot

- (empty)
