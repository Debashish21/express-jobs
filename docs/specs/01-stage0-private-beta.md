# Stage 0 PRD: private beta on real data

Written 2026-12-19. Status: **draft for owner review.** Covers features M1–M9 from `docs/market-research/06-roadmap.md`. Build order is in [`README.md`](README.md).

## Problem statement

Freshers (0–3 yrs, often tier-2/3) and employed switchers (2–8 yrs) in India waste time on fake, stale and duplicate listings. 93% have met suspicious or fraudulent offers and 46% have lost money (Phase 1). Today Express Jobs runs on 60 sample listings, so it can't help anyone yet. Without real, live, official listings there is no product, and we can't test whether "real jobs, straight from the company" wins users.

## Goals

1. **Real coverage:** ≥10,000 live jobs from ≥400 companies hiring in India.
2. **Trust you can check:** every job checked within 24 hours; dead apply links under 2%; duplicates under 3%.
3. **Honest salary and notice:** shown only when we have it, always labelled by source. Baseline measured.
4. **Validated promise:** 50–100 beta users from F and S; ≥60% say our listings are more trustworthy than their main portal.
5. **Legally ready:** privacy policy, terms, takedown contact and lawyer review done before any public link.

## Non-goals (Stage 0)

| Not doing | Why |
|---|---|
| Accounts, alerts, saved searches on the server | Stage 1. Beta users don't need an account to judge trust. |
| Scam check, "jobs that fit me" ranking | Stage 1 (L1, L2). Stage 0 proves the data first. |
| Salary *estimates* | Needs a licence or user reports (L5). We show stated values only. |
| Workday, Darwinbox, Naukri, LinkedIn, Indeed, foundit | Terms risk or excluded in Phase 3; Workday waits for the lawyer |
| Any apply-on-our-site, auto-apply or form filling | We only link out (M6). Assisted apply is Stage 2. |
| Payments, Pro | Stage 2 |

## Users and stories

**Fresher (F), tier-2/3, 0–2 yrs**

- As a fresher, I want to see only jobs that are still open, so that I stop applying to ghost posts.
- As a fresher, I want to filter for 0–2 year roles in my track and city, including remote, so that I don't scroll through senior jobs.
- As a fresher, I want to see that a job comes from the company's own hiring page, so that I know it's not a scam.
- As a fresher, I want to check my resume against a real listing without uploading it, so that I can fix gaps safely.

**Employed switcher (S), 2–8 yrs**

- As a switcher, I want to see the salary when the company states it, and know when it's missing, so that I don't waste interviews.
- As a switcher on a 60–90 day notice, I want to see what a listing says about notice, so that I apply where it's accepted.
- As a switcher, I want to apply directly on the company's site, so that no recruiter gets my details.

**Edge cases**

- As any user, if a job closed since this morning, I want the apply link to tell me it's closed, not send me to an error page.
- As any user, if a search returns nothing, I want to be told how to widen it, not see an empty page.

---

## Requirements by spec (all P0 unless marked)

### S0.1 Data model v2 — M3, M5

Today's `JobListing` (`src/types/portal.ts`) requires `ctcMinLpa`, `ctcMaxLpa`, `noticePeriod` and `postedDaysAgo`. Real listings rarely have the first three, and the fourth must come from a real date.

- New fields: `source` (system + board id), `sourceJobId`, `sourceUrl`, `companyDomain`, `firstSeenAt`, `lastSeenAt`, `postedAt` (if the source gives it), `status` (open/closed), `descriptionHtml` (stored, not shown in full), `rawLocation`.
- Salary and notice become **labelled values**: `{ value, label: "stated" | "estimate" | "unknown", evidence?: string }`. Nothing is required.
- `postedDaysAgo` is replaced by `jobAgeDays(job)`: days from `postedAt ?? firstSeenAt` to `lastSeenAt` (our last check), not to the clock, so server and browser render the same age.
- Existing UI and MCP tools keep working on the new type (sample data adapted, then removed in Milestone E).

**Done when:** types compile; all existing tests pass; a "stated" vs "unknown" salary renders differently in the job row.

### S0.2 Storage and daily scheduler — M1, M2

- Tables: `companies`, `jobs`, `ingest_runs` (per company per day: fetched, new, closed, errors, duration).
- One scheduled run a day processes all companies in batches; a failed company is retried next run and never deletes its jobs (a failed fetch ≠ closed jobs).
- Polite fetching: identify ourselves with a generic client name, respect robots rules on careers pages, at most 1 request per second per host.

**Done when:** a scheduled run completes for 100 companies and writes an `ingest_runs` row each; killing a run halfway leaves data consistent.

### S0.3 Company registry — M1

- A versioned file (e.g. `data/companies.csv`): name, domain, hiring system, board id/URL, India-hiring flag, segment fit (F/S), added date.
- **ATS detector script:** given a careers page URL, finds which system it uses (Greenhouse, Lever, Ashby, SmartRecruiters, Keka, Zoho, job markup) and the board id.
- Seed sources: Phase 3 sample companies, public lists of Indian startups and GCCs, companies seen in the 60 sample jobs.
- Each entry is verified once by fetching its feed and counting India jobs; entries with 0 India jobs are flagged, not deleted.

**Done when:** ≥100 companies at Milestone A, ≥400 with ≥1 India job at Milestone D. The report shows the split by hiring system (this measures risk #1).

### S0.4 Connectors, wave 1 — M1

- One connector per system with the same interface: `fetchBoard(company) → RawJob[]`.
- Greenhouse, Lever, Ashby and SmartRecruiters public job-board APIs (read-only, no keys). SmartRecruiters moved up from wave 2 because it carries Bosch and Swiggy, about 40% of the registry's India jobs. Its list has no descriptions, so each posting costs one more request, spaced 1 per second.
- Connectors return every job as written plus the location, country and work-mode fields the source has. The normaliser (S0.5) keeps India jobs only (location rules incl. "Remote – India"; global remote kept only if India is listed). SmartRecruiters is already filtered to India by the API.
- Contract tests with saved sample responses per system, so changes in their format are caught.

**Done when:** each connector passes its contract tests and a live run returns jobs for ≥10 real companies each.

### S0.5 Normaliser — M3

- Map raw jobs to: track (our 6 categories), sub-role, experience band, min/max years, city, work mode. `india-locations.ts` lists only 7 metros plus remote today, so `IndiaCity` becomes an open list with a tier tag (metro, tier-2, tier-3) and the main tier-2/3 hiring cities are added (e.g. Jaipur, Kochi, Indore, Coimbatore, Ahmedabad, Chandigarh, Bhubaneswar).
- Rule-based first (title and text keywords, "X+ years" patterns). Jobs we can't classify go to "Other" and are counted, not dropped.
- An AI classifier is **P1**: only if rules leave >15% of jobs unclassified.

**Done when:** on hand-labelled jobs never used for tuning, track is right ≥85% and experience band ≥80%. *(Target lowered from 90% on 2026-12-22, decided with the product owner: the main job families classify well, about half the remaining misses are judgement calls between two tracks, and further rule tuning had stopped moving the honest score. Revisit with a stronger model once there are users.)*

**Status 2026-12-21:** rules built (`src/lib/ingest/normalise/`). Experience passes: 96–100% on every labelled set, including jobs never seen while tuning. Track does not yet pass honestly: 97% on the 200-job tuning sample, but 82% and 78% on two fresh holdouts (50 and 60 jobs) before their misses were fixed. Rules leave only 3% unclassified, under the 15% AI-classifier trigger, so the open question is accuracy, not coverage. Experience is never guessed: 11% of real jobs are "Experience not stated". Unclassified jobs go to an `other` track that is searchable but not listed as a track.

**Status 2026-12-22: done.** Track uses rules plus an AI step (Gemini free tier, `gemini-3.5-flash-lite`) for the ~16% of jobs the rules only guess at; those are saved as "waiting for AI", decided after the daily save and retried on later runs if the free model is busy. On three sets labelled before scoring (fresh-60, fresh-80, fresh-80b) rules alone scored 83% / 85% / 80% and rules + AI 85% / 87.5% / 86%, a steady ~86%. Sending every job to the AI was no better (82.5–89%). Two definitions were settled: engineers whose main job is building LLM, agent or ML systems are AI, ML & Data; systems, V&V and test engineering for vehicles and machines is Other unless clearly software. Score any change with `npm run tracks:eval`; label a fresh batch before trusting a new number.

### S0.6 Liveness and freshness — M2

- Board-feed sources: a job missing from today's successful pull is marked `closed` with `lastSeenAt`.
- Careers-page sources: re-fetch each job URL daily; 404/410 or missing job markup → closed.
- Closed jobs leave search immediately; their page stays up for 7 days saying "Closed on <date>" with no apply button.
- Every job shows "Checked today" (or the hours since `lastSeenAt`).
- A daily sampler opens 50 random apply links and records the dead-link rate.

**Done when:** 100% of open jobs have `lastSeenAt` < 24 h; sampled dead-link rate < 2% for 7 days in a row.

### S0.7 Deduplication — M3

- Same `source + sourceJobId` → same job (update, never duplicate).
- On one board (built 2026-12-24): same company, title, exact location and years, with 90%+ the same wording → one job, however far apart they were posted; show the newest with "N openings".
- Across sources: same company domain + normalised title + city within 30 days → one job; keep the primary hiring-system record and list the others.
- Same title posted in many cities is **not** a duplicate; group it in the UI as "Hiring in 3 cities" (P1).

**Done when:** on a hand-checked sample of 300 jobs, duplicates < 3%.

### S0.8 Site on real data — M4, M6, M8

- Job board, category pages, job page and MCP `search_jobs`/`get_job` read from the database, not `ALL_JOBS`.
- Filters: track, experience (0–3 and 2–8 shortcuts), city incl. tier-2/3, remote/hybrid, posted within (1, 3, 7, 30 days).
- **Trust badge** on every job: "From <Company>'s Greenhouse board · <domain> · Checked 3 h ago".
- **Apply** opens the official listing in a new tab. We never collect applications.
- Job page shows our summary and key points plus "Read the full description on <company>'s site" (copyright rule, pending the lawyer).
- Empty results suggest the nearest widening (e.g. "Try 2–5 yrs" or "Include remote").
- Page speed: board loads in < 2 s on a mid-range phone over 4G (P1).

**Done when:** a beta tester can find, open and apply to a real job in a target track and city in under a minute.

### S0.9 Salary and notice extraction — M5

- **Stated salary** from structured fields (Ashby compensation, Keka/Zoho fields, job markup `baseSalary`) and from text patterns ("₹12–18 LPA", "CTC up to 20 lakh"). Convert to LPA.
- **Notice** from text patterns ("immediate joiners", "notice period up to 30 days", "buyout"). Map to our 3 notice values or "unknown".
- Labels: "Stated by company" with the quoted text on hover; nothing at all when unknown (never a guess).
- Precision over recall: a wrong salary hurts trust more than a missing one.

**Done when:** precision ≥95% on a 200-job hand-checked sample; the report shows the % of jobs with stated salary and notice (baseline).

### S0.10 Connectors, wave 2 — M1

- Keka (embedjobs), Zoho Recruit (embedded JSON or RSS), careers pages with schema.org `JobPosting`.
- Same interface and contract tests as S0.4.
- **Not** Darwinbox or Workday (parked / waiting on legal).

**Done when:** together with wave 1 we pass ≥10,000 live India jobs from ≥400 companies.

### S0.11 Fit check and MCP on real listings — M7

- Resume fit check works against any real job (skills pulled from the description by the existing `ats-engine`). Resume stays in the browser.
- MCP tools return real jobs with the trust badge fields and the apply link.
- `hiring_patterns` uses real counts, labelled "from N companies we track".

**Done when:** fit check and every MCP tool pass their tests on database data.

### S0.12 Quality report (internal) — all

One private page: live jobs, companies, jobs by system and track, new and closed today, unclassified %, dead-link rate, duplicate rate, stated salary %, stated notice %, failed companies. Seven-day trend for each.

**Done when:** every Stage 0 exit metric can be read from this page.

### S0.13 Legal basics — M9 (owner-led)

- Privacy policy (DPDP Act: what we store — beta emails and feedback only), terms, attribution of sources, takedown contact that removes a company within 48 h.
- Lawyer questions: (1) showing summaries vs full job text, (2) hiring-system and careers-page terms, (3) Workday, (4) DPDP for beta emails and resumes processed in the browser.

**Done when:** lawyer sign-off is written down; pages are live.

### S0.14 Beta programme

- Invite-only link; 50–100 users split roughly evenly F and S; sourced from college groups, LinkedIn and personal network.
- In-product feedback button and a 5-question survey after a week, including "Compared with your main job site, how trustworthy are these listings?".
- Basic anonymous usage counts (searches, job opens, apply clicks); no third-party trackers that sell data.

**Done when:** ≥50 users active in week 1; survey responses from ≥30.

---

## Success metrics

| Type | Metric | Target | Where measured |
|---|---|---|---|
| Leading | Live India jobs / companies | ≥10,000 / ≥400 | Quality report |
| Leading | Checked within 24 h | 100% | Quality report |
| Leading | Dead apply links (daily sample) | < 2% | Quality report |
| Leading | Duplicates (hand sample) | < 3% | Monthly check |
| Leading | Stated salary / notice shown | Baseline | Quality report |
| Lagging | Beta users active in week 1 | 50–100 | Usage counts |
| Lagging | "More trustworthy than my main portal" | ≥60% | Survey |
| Lagging | Apply clicks per active beta user | Baseline for Stage 1 | Usage counts |

## Open questions

| Question | Who | Blocking? |
|---|---|---|
| Postgres provider (Supabase vs Neon) and hosting budget | Owner + engineering | Yes, before S0.2 |
| Which lawyer, and when | Owner | Yes, before the beta |
| Can we show the full job description, or only a summary? | Legal | No (summary for now) |
| Workday: allowed at all? | Legal | No (excluded for now) |
| Where beta users come from (colleges, groups, network) | Owner | No, needed by Milestone E |
| Is 400 companies on open systems reachable? | Data (S0.3) | Answered by Milestone B; if not, revisit Darwinbox with permission |

## Timeline

- No hard deadlines. Milestones A–E are about 7–8 weeks of build, then a 3–4 week beta (assumption: one builder with Claude Code).
- Longest lead time: the lawyer review. Start it in Milestone A.
- Biggest unknown: coverage. The Milestone B review decides whether to continue, widen sources, or rethink.
