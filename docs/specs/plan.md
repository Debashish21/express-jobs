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

- S0.7b Quality tune-up after more companies · milestone: D · size: S · features: M2, M3 · owner: Claude · needs: S0.7, S0.12, S0.3b
  - New boards write listings in new ways. Once the registry has grown (at ~150 companies, then at 400), and after each new kind of board (S0.10), compare by company: no duties, no requirements, no summary, stray codes, test postings, duplicates.
  - Fix only patterns that affect many jobs, each with a test from a real listing. Recheck duplicates on a hand-checked sample of 300 (target under 3%).
- P4 One meaning vector (embedding) per job · milestone: C · size: M · owner: Claude · needs: P2
  - A small open model on the GitHub runner, stored in Supabase with pgvector; each job embedded once (the fingerprint says when it changed).
  - Not needed for S0.7 (2026-12-24 count: at most 7 reworded copies, some of them really different jobs). One vector serves: reposts with reworded titles; nearest-match tracks from our ~530 labelled jobs, so only unclear jobs go to Gemini; "jobs like this" and meaning-based search (S0.8); résumé matching (S0.11).
- P3 Tighter AI prompt · milestone: C · size: S · owner: Claude · needs: P2
  - Track list and guide as Gemini's fixed system instruction instead of repeated in every message; 8–10 hard labelled examples (Bosch V&V, solutions engineers, AI-company generalists); try 40 jobs per request instead of 20.
  - Each step stays only if it scores better on the labelled sets.
- S0.10 Connectors wave 2: Keka, Zoho, careers pages · milestone: D · size: L · features: M1 · owner: Claude · needs: S0.4
  - Keka built 2026-12-24: the careers page names its public job list, one more request returns every job. 12 companies, about 300 India jobs (Vyapar, Teachmint, Inc42, Eka Care, Kuku FM, Dhan, GoKwik, WebEngage, Niyo, Signzy, Zluri, Jupiter). Keka's robots.txt allows /careers and its terms cover paying subscribers, not careers pages (last third read as a summary only). Its careers pages carry a "noindex" tag for search engines: add to the lawyer questions (S0.13).
  - Keka pay is shown as stated salary (owner's decision, 2026-12-24): 110 India jobs at 6 companies. The companies' own pages may not show it, so it is on README's "Before launch" list.
  - CureBay (165 jobs on Keka) left out: mostly nurses and field staff, outside our six tracks. Owner to decide. A `registry:verify` rewrite would add it.
  - Darwinbox: correction, 2026-12-24. One plain request to Duroflex was refused by Cloudflare, but a later round got answers from 17 of 17 company addresses we could reach (Duroflex too), under our own name, no login or cookies. 14 have open jobs, about 380 in all: Treebo 106, Airtel 91, Porter 71, Duroflex 24, MobiKwik 18, Locus 16, KreditBee 12, BigBasket 11, Delhivery 7, Coding Ninjas 6, Vymo, Money View and Ninjacart 5 each, Perfios 4. Zepto's own board lists 0. No robots.txt (it redirects). Others read it too (career-ops, open source); one tool reports a Cloudflare block. Built 2026-12-24 from the job list only: 14 boards, 376 India jobs with title, place, date and usually years; 18 with pay; no descriptions. Cloudflare refuses our program on the single-job call (403 on all 14; plain curl got through, which means only a disguise would, so we don't). Not live yet: 33 titles are too vague without a description ("Manager"), 22 of them at Porter.
  - career-ops (open source, MIT code, CC BY 4.0 company list) studied 2026-12-24. Its list of 60,000 job boards pointed to 16 companies we can already read in full, about 1,374 India jobs, added 2026-12-24: Nagarro 185 (157 posted over a year ago), T-Systems 53, Sprinto 27, DoorDash 16, PayPay 12; on Workday: Maersk 277, Deutsche Bank 261, GE HealthCare 165, Salesforce 68, Wells Fargo 61, Philips 61, Morgan Stanley 55, PayPal 52, Gartner 43, First Citizens 21, Availity 16. Intuit left out: its board is abandoned (all 2015–2017). The list is credited in README.
  - Darwinbox companies' own careers pages checked 2026-12-24: all 14 only link to Darwinbox, so no descriptions there.
  - Kula built 2026-12-24: each company has a public job feed (`careers.kula.ai/<company>/feed`), one request with every description; robots.txt allows it, Kula's terms are unclear (README, "Before launch"). Slice, Cashfree Payments, MoEngage, Rocketlane, Plum, Acko.
  - Parked idea (2026-12-24): a second pipeline for difficult boards. Not needed: handle slow or very large boards with small retries and daily limits in the one we have. Boards that refuse us are left alone.
  - Not copying from career-ops: its fake-browser requests, and TurboHire's token call, which only works if we pretend to be the company's page.
  - Workday built 2026-12-24 for local use, at the owner's request: 14 companies, 549 India jobs (Visa, Barclays, Mastercard, Fractal, Target, Unilever, Quantiphi, Postman, BrowserStack, Zendesk, Expedia, Shell, Uniphore, Flexera). All 17 career sites' robots.txt allow bots; whether Workday's terms ban it is still a lawyer question (S0.13), and must be settled before launch (README).
  - Workday left out: Accenture (~2,000 India jobs) and Genpact (~1,800), which would outnumber everything else and hit Workday's 2,000-result limit; Adobe (57), which rate-limited us (429), try again another day.
  - For S0.7b: Barclays listings often have no duties (63%) or years (66%) after tidying.
  - Next candidates: Kula 6, TurboHire 5, Zwayam 5, MyNextHire 3, PyjamaHR 3 (check terms and robots.txt first). Workable has Cloudflare bot checks: skip.
- S0.9 Salary and notice extraction with labels · milestone: D · size: M · features: M5 · owner: Claude · needs: S0.5
  - One AI pass: extend the track request to return track, salary and notice together; a second pass would double our requests.
- S0.3b Company registry to 400+ · milestone: D · size: M · features: M1 · owner: Claude · needs: S0.3
  - For each company: open its careers page and read the calls it makes. A hiring system we support: add it. An unsupported one shared by many companies: a connector (S0.10). A private one-off API: skip.
  - To ~150 first, check `/admin/quality`, then on to 400.
  - Browser trial 2026-12-24 on five of the 175 "unknown" careers pages: PhonePe is on SmartRecruiters (board `PHONEPELIMITED`, 186 India jobs; our finder missed it because the links load after the page). ShareChat links to MyNextHire and smallcase redirects to PyjamaHR (neither supported; count how many companies use each). Urban Company and Juspay use their own private APIs (skip).
  - Scan built 2026-12-24 (`npm run registry:scan`, hidden Chrome, results in `data/registry-scanned.csv`), run on all 175. Added 2026-12-24, 64 companies now: PhonePe (186 India jobs), Razorpay (19), Twin Health (12), Carousell (3). Only PhonePe was a hidden board of its own; the last two came from Peak XV's portfolio job page, Razorpay from the older finder.
  - Unsupported systems, companies found so far (both finders): Darwinbox 21 (see S0.10), Workday 17 and Keka 11 (both built since, see S0.10), Kula 6, TurboHire 5, Zwayam 5, Workable 4, MyNextHire 3, PyjamaHR 3. Own private API: 29. Nothing found: 81.
  - Next (after Keka, see S0.10): investors' portfolio job pages as a source of new companies.
- P6 Board reads at scale · milestone: D · size: S · owner: Claude · needs: S0.8
  - The server reads every open job per request and filters in memory. Before ~10,000 jobs, cache that list or move filtering and paging into the database.
- S0.11 Fit check and MCP on real listings · milestone: E · size: S · features: M7 · owner: Claude · needs: S0.8
- S0.14 Beta programme: invites, feedback, trust survey · milestone: E · size: S · owner: You · needs: S0.8
- T2 Track accuracy v2: a stronger model · milestone: E · size: S · owner: Claude · needs: S0.8
  - Once there are users: try a stronger (paid) model for all jobs, label a fresh batch and aim for 90%+. No "wrong track?" link on the site (decided 2026-12-22: it would make the site look unsure).
- P5 Small local track model trained on the AI's answers · milestone: E · size: M · owner: Claude · needs: P4, T2
  - Every Gemini answer becomes training data; a tiny model on the runner handles most jobs instantly with no rate limits, and Gemini sees only the hard cases.
- A1 "What this application asks" · milestone: E · size: S · owner: Claude · needs: S0.8, S0.14
  - After the beta starts. Show an application's questions on the job page before the visitor clicks Apply. Greenhouse publishes them in its public API; check Lever, Ashby and SmartRecruiters.
- A2 Autofill for applications (browser extension) · milestone: E · size: L · owner: Claude · needs: A1, S0.13
  - Build on the owner's existing project, Magic Apply, instead of starting from scratch (owner's decision, 2026-12-24). First step: review what it already does.
  - After the beta starts. Fills the form on the company's own site; the person checks it and presses Submit. Details stay in their browser.
  - Decided 2026-12-24: we don't send applications to hiring systems' APIs ourselves (employer keys, CAPTCHAs, mistakes in the person's name, resume storage under the DPDP Act). Only through an official partnership, later.
- E1 Remove the 60 sample jobs · milestone: E · size: S · owner: Claude · needs: S0.8, S0.10

## In progress

- S0.12 Quality report (internal page) · milestone: C · size: S · owner: Claude · needs: S0.6, S0.7
  - Daily dead-link rate from `link_checks`; open jobs unseen in 24 h. Also flag junk postings: some SmartRecruiters boards list test jobs (Whatfix "test", Unacademy "test-jerin").
  - Merged 2026-12-24 (PR #15): `/admin/quality`, one page in the same project. No admin login yet, so it opens only under `npm run dev` on the same computer; a deployed site answers 404. Shows dead links, unseen jobs, good days towards S0.6, failed boards, copies, missing sections by company, seven days of runs. No database change.
  - Seven-day trends cover runs, open jobs and links; missing sections, copies and salary show today only (we don't save a daily history of those).
  - First finds: Headout (6 of 6 jobs with no duties) and Prefr (10 of 15 with no requirements), for S0.7b.
- S0.7 Deduplication · milestone: C · size: S · features: M3 · owner: Claude · needs: S0.5
  - Reposts: Bosch re-publishes jobs under a new number (the old one closes, the new one opens the same day, the old link opens the new posting). Treat as a repost, not a new job; S0.8b gives reposts no Fresh stamp.
  - Merged 2026-12-24 (PR #14), `duplicates` migration applied; the 2026-12-25 06:00 run marks the first copies. After each run, copies (same company, title, exact location, years, 90%+ same wording) point at the newest listing; lists show one, with "N openings". Copies stay readable for saved jobs and old links.
  - On 1,871 open jobs: 86 copies (4.6%), Bosch 62. All merges reviewed: 71 of 87 word for word the same; one wrong (different years in the text), now blocked by a rule.
  - Sample of 300 shown jobs: 5 clear twins left (1.7%), under the 3% goal; about 10 more are judgement calls (the same text under another title, or years written differently). P4 isn't needed for this.
- B1 Listing text: leftover clean-up · milestone: C · size: S · owner: Claude · needs: S0.5
  - Merged 2026-12-24 (PR #13). On the 1,944 open jobs: no duties 475 → 230, no requirements 206 → 101, no summary 225 → 128; codes such as "&quot;" gone. The next run rewrites saved listings from their stored text.
  - Test postings are dropped on clear signs only (6 today: Whatfix, Unacademy ×2, Instahyre ×2, Scaler). Swiggy "Test Employee - Executive" stays listed: it may be real.
  - What's left mostly has no such section, or runs everything together in one paragraph.
- P7 GitHub Actions on current versions · milestone: B · size: S · owner: Claude
  - Merged 2026-12-24 (PR #13): actions/checkout and actions/setup-node moved from v4 to v7 (Node 24).
- S0.8b Freshness ladder and Fresh stamp · milestone: C · size: S · features: M2, M8 · owner: Claude · needs: S0.6, S0.8
  - Fresh (0–7 days and live today) gets the stamp; Active 8–45; Open a while 46–90; Long-running 90+. No stamp for reposts. Never "Verified".
  - Concepts: https://claude.ai/artifact/N1etPTWu3TFAZ6B4SHfY81 Decided 2026-12-20: concept A, the rubber stamp, wording "FRESH" · "Posted N days ago • Live today"; small "FRESH · Nd" pill in lists.
  - Merged 2026-12-24 (PR #12): stamp on job pages, "FRESH · 2d" pill in lists, grey "Open 6+ weeks" (46–90 days) and amber "Open 4+ months" (90+) tags, with "May be a standing role" on the job page and quick view. Job ages now count calendar days in India. On the 2026-12-23 data: 156 of 1,944 jobs earn the stamp, 431 open a while, 611 long-running.
  - Reposts: same company, title and city as a job posted earlier that closed by the time this one appeared (5 of the 161 jobs under 8 days). Looks back 7 days, as far as visitors may read closed jobs, so no database change; older or reworded reposts wait for S0.7.
  - "Live today" is strict: no job has a stamp from midnight until the day's run, so stamps depend on the 06:00 start (S0.6).
  - From the concept, not built: "Fresh only" filter (the 7-day filter is close).
- S0.6 Liveness and freshness · milestone: C · size: S · features: M2 · owner: Claude · needs: S0.4
  - Built 2026-12-22: a closed job's page stays up 7 days ("This job closed on 22 Dec 2026", no apply or fit-check buttons, hidden from search engines), then it's gone; every job page and quick view says "From Stripe's Greenhouse board · stripe.com · Checked 5 h ago"; job pages re-render at most every 5 min (they were cached until the next deploy, so a closed job could look open).
  - Daily link check after the run (`npm run links:check`): 50 random open jobs opened the way a visitor would, saved to `link_checks`; the log prints the dead-link rate and how many open jobs weren't seen in 24 h. Measures only, never closes jobs or fails the run. Results show on each GitHub run's summary page and in the run log.
  - Checked on real links: of 45 jobs the run had just closed, all 39 really gone were caught (Greenhouse sends them back to the board, Lever and Ashby 404, SmartRecruiters says "This job has expired"); the other 6 were Bosch reposts under a new number. First check of 50 open jobs: 49 live, 0 dead, 1 unsure (Coinbase blocks automated checks); 0 of 1,959 open jobs unseen in 24 h.
  - Careers-page sources (re-fetch each job) come with S0.10. Done when: 7 days in a row under 2% dead and every open job seen within 24 h. Merged 2026-12-22 (PR #7), migration 20261224000000_liveness applied; visitors can read jobs closed in the last 7 days but not `link_checks`; a closed Bosch job's page checked in Chrome. First link check, 2026-12-23: 50 of 50 links live, all 1,944 open jobs seen within 24 h. Known issue: GitHub starts the 06:00 IST run about 6 h late (12:25 on 2026-12-22, 11:53 on 2026-12-23); both runs succeeded. Fix (PR #12): the database starts the run at 06:00 IST with a second try at 06:15 (`private.start_daily_ingest`, pg_cron); GitHub's schedule stays as a backup, so most days get a second check around noon. Needs the owner's GitHub key in Supabase Vault as `github_ingest_token`; added 2026-12-24, expires 2027-03-23, so renew it before then. First on-time run to check: 2026-12-24 06:00.
  - 2026-12-24: GitHub's backup run (around noon) skips itself when a run that day read at least 90% of the companies. Runs started by the database or by hand always go ahead.
- S0.8 Site on real data: search, filters, job page, trust badge · milestone: B · size: M · features: M4, M6, M8 · owner: Claude · needs: S0.5, S0.6
  - Started 2026-12-22: /jobs, track pages and job pages read the real open jobs when `JOBS_SOURCE=live` (publishable key, open jobs only). Checked in Chrome against the first real run.
  - Fixed from that check: job page hides empty sections and links to the company's listing when a section is missing; "About the role" picks the role paragraph, not the company blurb (weak summaries 338 → 245 of 1,971); bullets no longer split mid-sentence (120 → 57 jobs); "no duties found" 1,142 → 571; a skill is never both required and nice to have; median CTC "Not stated" instead of ₹0; no sample pay range in track titles; long underscore titles wrap; the track bar wraps on wide screens so Finance shows.
  - The text fixes reach the site on the next daily run (fingerprints rewrite changed rows; AI track answers are kept).
  - Paging: the server filters and sends one page of 15 (/jobs 4.77 MB → ~230 KB in dev). Lists carry slim jobs; the quick view fetches duties and requirements from /api/jobs/[slug]. "Best resume match" fetches the filtered list from /api/jobs and ranks it in the browser, so the resume never leaves it.
  - Company type and notice filters (and the "Immediate joiners" links) are hidden until some job has that data (S0.9); old links with those filters are ignored.
  - Run-together text (2026-12-22): some listings arrive with their line breaks stripped at the source (Bosch on SmartRecruiters mostly: "Location: BangaloreKey Tasks:Responsible … componentBuild …"). The normaliser splits them back into lines at glued words, leaving product names alone (ServiceNow, PowerPoint, CodeBuild, MSBuild). On the 1,959 open jobs: 163 change; glued summaries 19 → 0, glued list items 9 → 0, no duties found 570 → 478. Reaches the site on the next daily run.
  - Still open: duplicates (S0.7); the list already sorts and labels by the company's posted date, but whether a 90+ day job is still live waits on S0.6 and the Fresh stamp on S0.8b; board reads at scale (P6).
  - Home page and menu on real jobs (merged 2026-12-23, PR #10): the server works out what each section shows and sends only that, refreshed at most every 5 min. Short lists take one job per company first, so Bosch (a third of all jobs) can't fill them. Claims real listings can't back up are gone until the data exists: "best paid first" (no open job states pay, so newest first), "starting this month" (none states notice), sample pay ranges in the menu, "Salary, notice and experience on every listing". The Bain prep example shows the usual consulting rounds. If the database can't be read, the menu hides its numbers and pages that need no jobs still work. Logos added for every company we read.
  - Saved jobs on real jobs (merged 2026-12-23, PR #11): the drawer looks saved ids up on the server (sent in the request body, so they stay out of URLs). A job closed in the last 7 days shows its closing date; older or unknown ones are counted as "no longer listed" with one Remove and Undo.
  - Still on the 60 sample jobs: resume check with `?job=`, interview prep, and the MCP server (S0.11), so the home page's "use with AI" examples show real jobs the server can't return yet. Switching these over is the rest of S0.8.
  - Put off by choice 2026-12-23: resume check and interview prep. Plan when picked up: "Check my fit" fetches the real job; a search box replaces the job dropdown; "jobs that fit you" ranks real jobs in the browser (the resume never leaves it); listings with too little detail say so (274 of 1,944 have no skills). Interview prep: only 11 of 1,944 listings give a hiring process, so show the usual rounds for the role, labelled as typical; it reaches people through the MCP server (S0.11).
  - Offered, not built: `npm run dev:live` and `JOBS_SOURCE` documented in `.env.example`, so real data is one command locally (today: `JOBS_SOURCE=live NODE_OPTIONS=--use-system-ca npx next dev`).
- S0.4 Connectors wave 1: Greenhouse, Lever, Ashby, SmartRecruiters · milestone: B · size: M · features: M1 · owner: Claude · needs: S0.1, S0.2, S0.3
  - All four built with contract tests on saved real responses (20 tests). Live check: `npm run connectors:check`.
  - Live run 2026-12-20: 60/60 boards read, 7,522 jobs, 1,976 in India (matches the registry for every company), 100% with description and date. SmartRecruiters took ~13 of the run's 15 min (one description request per job, 1 a second).
  - Open: only 8 Lever and 7 Ashby companies so far, short of 10 each; closes when S0.3 adds companies. Merged to initial-app on 2026-12-22 (PR #2) with all migrations applied; the daily ingest now runs at 06:00 IST.
- P2 Faster daily run · milestone: B · size: S · owner: Claude · needs: S0.4, S0.5
  - First real run 2026-12-22: 60/60 companies, 1,984 India jobs, 15 min (SmartRecruiters ~13), AI step 268 s (half of it waiting on a busy model).
  - Built: SmartRecruiters reuses saved descriptions (weekly refresh spread over the days); fingerprints so unchanged jobs are only marked as seen; separate track fingerprint so the AI's answer resets only when title, departments or description change; per-minute AI limit instead of a fixed gap, Google's own wait times on rate limits, backup model gemini-3.1-flash-lite when busy (scored level with the main model, 90.0% vs 86.3% on fresh-80b); repeated postings reuse an earlier AI answer; fetch and save timings per company.
  - Merged 2026-12-22 (PR #3); migration 20261223000000 applied. First run with fingerprints: 60/60, 0 unchanged (expected, every row got its first fingerprint). Saving seen on the 2026-12-23 run: 1,778 of 1,944 jobs unchanged.
  - Fixed 2026-12-22: SmartRecruiters reuse never kicked in (saved dates come back from the database as "…+00:00", the source sends "…Z", and they were compared as text), so every description was still downloaded (Bosch 906 s). Now compared as moments; on 13 real boards, 7 of 62 descriptions downloaded (the weekly refresh). Expect ~125 a day instead of ~880.
  - Safety: closing is held when a board suddenly lists none, or under half of 20+, of a company's open jobs (likely a broken list); the run says so. Last run's real closings (Bosch 6, Swiggy 5) are well under it.
  - Manual run 2026-12-22 after PR #6: 60/60, 159 s in all (was 916 s); Bosch fetch 150 s (was 906 s), Swiggy 68 s; 1,473 rows rewritten once for the new description text, 475 unchanged, 24 closed, no closing held. AI: 3 waiting jobs, 48 s (3.5 busy, 3.1 answered). Site data now shows the text fixes. Next check: the 2026-12-23 run should be mostly unchanged.
  - Scheduled run 2026-12-23: 60/60 in 171 s; 11 new, 155 updated (131 Bosch, mostly the PR #8 text fix), 1,778 unchanged, 27 closed; 5 of 5 AI tracks decided.
  - Rest of the speed plan is on its own cards: P3 prompt, P4 embeddings, P5 local model, one AI pass (S0.9 note), P6 board reads at scale.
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
