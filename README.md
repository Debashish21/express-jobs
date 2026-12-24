# Express Jobs

Real jobs in India, straight from the company. Express Jobs collects open jobs from the hiring systems companies publish them on (Greenhouse, Lever, Ashby, SmartRecruiters and more), checks every day that each one is still open, and sends people to apply on the company's own site. Job seekers are the only customers: no recruiter accounts, no paid listings.

- **Job board** with filters for track, city, work mode, experience, notice period and posting date, plus a quick-view panel for each listing.
- **Resume check**: scores a resume against a listing the way an applicant tracking system would, entirely in the browser. Nothing is uploaded.
- **Use with AI**: an MCP server at `/api/mcp`, so Claude, ChatGPT, Cursor and other MCP clients can search listings, score a resume and prepare for interviews.

**Status (Stage 0, private beta in progress):** the site still shows 60 sample listings. The database, the daily job run and a list of 60 verified companies are in place; the connectors that read their job boards come next. The plan and progress are in [`docs/specs/`](docs/specs/README.md); the research behind it is in [`docs/market-research/`](docs/market-research/README.md).

## Getting started

Requires Node.js 22.15 or later; 24 recommended (the daily run uses 24).

```bash
npm install
cp .env.example .env.local   # then fill in the Supabase values
npm run dev
```

Then open http://localhost:3000. The site runs without the Supabase values; the job run and registry scripts need them.

On a company network that inspects HTTPS traffic, the scripts pass `--use-system-ca` so Node trusts the Mac's certificates.

## How the job pipeline works

```
data/companies.csv ──registry:sync──► Supabase: companies
                                            │
                     every day, 06:00 IST   ▼
GitHub Actions ──► npm run ingest ──► for each company:
                                        1. read its public job board   (connector, S0.4; saved details reused)
                                        2. keep India jobs, tidy them  (normaliser, S0.5)
                                        3. save new and changed jobs   (Supabase: jobs; unchanged ones
                                                                        only marked as seen)
                                        4. close jobs no longer listed
                                        5. log the result and timings  (Supabase: ingest_runs)
                                     then: Gemini decides the unclear tracks (main model, backup when
                                           busy; repeats of an answered job reuse its answer)
                                            │
                                            ▼
                               website and MCP read open jobs (S0.8)
```

- **Only public job boards.** Each company's own board on its hiring system, read through the system's public API or, for Kula, its public job feed, or, for Keka, Workday and Darwinbox, the calls its public careers page makes. No job portals, no logins, no beating bot protection.
- **Polite:** a generic bot name, at most one request per second to each host.
- **A job stays listed while the company lists it.** When it disappears from the company's board, the next run marks it closed. If a company's board can't be read, nothing of theirs is closed.
- **Nothing is guessed.** Salary and notice period are shown only when the company states them, labelled "Stated by company".

## Before launch

The project runs locally for now. Settle these before anyone else can use it:

- **Workday: ask a lawyer.** Workday's site terms ban automated reading of "our Sites", and it's unclear whether that covers the companies' own career sites (`*.myworkdayjobs.com`), whose robots.txt allows bots. Until that's answered, don't publish Workday jobs. To switch them off, remove the `workday` rows from `data/companies.csv` and run `npm run registry:sync`; also check that their saved jobs no longer show.
- **Keka salaries: decide whether to show them.** Keka's public job list includes the pay range the company entered, but the company's own job page may not show it (none of the three we checked did). We show it as "Stated by company". To stop, remove `salary` from `src/lib/ingest/connectors/keka.ts`; the next run clears the saved ones.
- **Keka careers pages** ask search engines not to index them (`noindex`). Ask the lawyer whether that matters for us.
- **Darwinbox** has no public API and no robots.txt for its careers sites. We read only its job list, which answers our bot by name. Its firewall refuses us on single jobs, so those listings have no description and we don't try to get past it. Ask the lawyer about it with Workday.
- **Kula:** its general terms ban crawling its "Services" without saying whether companies' public job feeds (`careers.kula.ai/<company>/feed`) count. robots.txt allows them. Ask the lawyer with Workday.

## Credits

Some company job boards in `data/companies.csv` were found through the [Employer registry by the career-ops contributors](https://github.com/career-ops-hq/career-ops), CC BY 4.0. We checked each one live and changed the format.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Run the unit tests (Vitest) |
| `npm run typecheck` | Type-check with TypeScript |
| `npm run ingest` | The daily job run (also runs on GitHub Actions) |
| `npm run ingest:already-ran` | Has a run already worked today? GitHub's backup run around noon uses it to skip itself. Read-only |
| `npm run registry:verify` | Check `data/registry-candidates.csv` against public job boards; write verified companies to `data/companies.csv` |
| `npm run registry:detect -- <url>` | Find which hiring system a careers page uses (`--misses` checks every unverified candidate) |
| `npm run registry:sync` | Copy `data/companies.csv` into Supabase (`--dry-run` to preview) |
| `npm run connectors:check` | Read every registry board live through its connector and report jobs, India jobs, descriptions and pay. Read-only (`--system=lever`, `--limit=10`, `--save=raw.json`) |
| `npm run tracks:eval` | Score track accuracy on the hand-labelled sets: rules alone, rules + Gemini for unclear jobs, and Gemini for every job. Needs `GEMINI_API_KEY` for the AI modes (`--set=fresh-60`, `--mode=rules`, `--misses`) |
| `npm run plan` | Open the plan board at http://localhost:4321 (reads `docs/specs/plan.md`) |

## Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local`, GitHub secret | The Supabase project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Read-only key; can read open jobs only |
| `SUPABASE_SECRET_KEY` | `.env.local`, GitHub secret | Server-only key the job run writes with. Never in the browser, never committed |

The database schema is in `supabase/migrations/`. Changes are added there as new files and applied after merging.

## Project layout

```
src/
  app/            Routes (Next.js App Router): home, /jobs, /ats-scanner, /mcp, /api/mcp
  components/     UI, grouped by area: home, jobs, ats, mcp, layout, ui
  data/           Sample listings, tracks, cities and the skills taxonomy
  lib/
    ingest/       The daily job run: types, run loop, Supabase store, polite fetch, India check
    db/           Supabase client for the server
                  …plus search and filters, the ATS engine, resume parsing, hiring patterns,
                  interview prep and the MCP server
  types/          Shared types (JobListing: labelled salary and notice, source, dates, status)
scripts/          The job run, the company registry tools and the plan board
data/             Company registry: candidates, verified companies, detection results
supabase/         Database migrations
docs/             Market research, specs and the plan
tests/            Vitest suites
.github/workflows Daily job run
```

## MCP server

`POST /api/mcp` speaks MCP over streamable HTTP (JSON-RPC 2.0). It is read-only and needs no key. Tools:

| Tool | Purpose |
| --- | --- |
| `search_jobs` | Search listings by text, track, city, work mode, experience, notice and posting date |
| `get_job` | Full details of one listing |
| `check_resume_fit` | Score a resume against a listing or a pasted job description |
| `interview_prep` | Interview rounds, what each tests, practice questions and skills to revise |
| `hiring_patterns` | Postings over the last 30 days by week, track and city |

To try it with Claude Code:

```bash
claude mcp add --transport http express-jobs http://localhost:3000/api/mcp
```

## Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres), GitHub Actions, lucide-react, pdf.js and mammoth for reading resumes, Vitest.
