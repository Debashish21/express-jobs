# Market research roadmap

Started 2026-12-19 on the `market-research` branch. This is the fixed path for the research. We work through the phases in order. Each one answers its own questions and ends with a findings file. Anything interesting that falls outside the current phase goes in the **Parking lot** at the bottom, not into the current phase.

## Product thesis (our starting point)

- **What it is:** an aggregator. We collect open jobs in India from many sources on the internet into one place, and people apply from there.
- **Who it's for:** job seekers. They are the only customer. Companies and agencies are not customers for now.
- **Out of scope for now:** employer or agency job postings, recruiter tools, paid listings.
- **What already exists:** search and filters, the rule-based resume (ATS) check, interview prep, hiring trends and an MCP server for AI assistants. All of it runs on 60 sample listings (see the repo README).

What follows from the thesis:

1. **Real job data decides whether the product can exist.** If we can't legally get fresh, accurate listings, there is no product.
2. **"Apply" means sending people to the original posting.** Every listing needs a real, working apply link.
3. **We can't charge employers.** Money has to come from seekers, partners or affiliates, or we stay free while we grow.

## How we work

- **One phase at a time,** in the order below. We move on only once a phase's "done when" is met.
- **Every phase has fixed questions.** If a finding doesn't answer one of them, it goes in the Parking lot.
- **Findings get written down.** Each phase produces `docs/market-research/0N-<name>.md`, with sources linked.
- **The current phase is marked** in the status table, so we always know where we are.
- **Facts are kept apart from guesses.** Anything we haven't confirmed is labelled as an assumption.

## Status

| # | Phase | Status | Findings file |
|---|---|---|---|
| 1 | Job seeker segments and pains | Done: freshers/early career and employed switchers first; women returners later | `01-segments.md` |
| 2 | Competitors (seeker side) | Done: positioning kept as a working draft | `02-competitors.md` |
| 3 | Getting real job data | Done: official hiring-system feeds plus Keka and Zoho; Darwinbox parked; big portals excluded | `03-data-sources.md` |
| 4 | AI job tools and AI distribution | Done: 7-feature shortlist approved; MCP is table stakes; auto-apply (~20/day) and resume improvement paid only | `04-ai-tools.md` |
| 5 | Monetization without employers | Done: free core plus Pro (₹499/mo, ₹1,199/qtr); labelled course affiliates; no paid referrals, ads, loans or data sales | `05-monetization.md` |
| 6 | Wrap-up: product roadmap and feature requirements | Done: 3-stage roadmap (private beta → free launch → Pro); assisted apply replaces unattended auto-apply | `06-roadmap.md` |

**Why this order:** segments come first, because every later phase is judged by "does this matter to which seeker?". Competitors come next, so we know the gaps before choosing data and features. Data comes before AI and money because without it there is no product.

---

## Phase 1: Job seeker segments and pains

**Goal:** know exactly who we serve and what hurts them. The aim is to rank the pains, not just list them.

**How we cut the segments.** A seeker usually belongs to one segment on each axis.

| Axis | Starting segments (to confirm or change) |
|---|---|
| Career stage | Students and interns, freshers (0–1 yr), early career (1–5), mid-level (5–10), senior (10+), returning after a break (e.g. women returning to work) |
| Intent | Actively searching, quietly looking while employed, career switchers, people who were laid off and need a job fast |
| Age group | Under 22, 22–28, 28–35, 35–45, 45+ (age bias, people changing careers later) |
| Role or track | The 6 tracks we have now; check whether the tracks need changing |
| Location | Metros, tier-2 and tier-3 cities, remote only, willing to relocate |
| College background | Tier-1 colleges vs tier-2 and tier-3 colleges (who gets access to which jobs) |

**Segments defined by a pain** (the ones that cut across all axes):

- **Notice period:** people stuck on a 60–90 day notice period who need employers that accept it or will buy it out.
- **Salary transparency:** people who want to see the salary before applying.
- **Company culture and stability:** people who care about work-life balance, layoff history, manager quality or reviews.
- **Flexibility:** people looking for remote, hybrid or flexible hours.
- **Ghosting fatigue:** people who apply and never hear back, and want to know a listing is live and the company actually replies.
- **Fake and scam listings:** people burned by fraud, payment-for-job scams or stale posts.

**Questions:**

1. What are the most painful parts of job hunting in India today, ranked by how often people mention them and how severe they are?
2. Which segments are large **and** badly served by current platforms?
3. Which filters and pieces of information do seekers ask for that most platforms don't show?
4. How do seekers search today (platforms, WhatsApp/Telegram groups, referrals, LinkedIn posts), and why?
5. What do seekers already pay for, or would pay for?

**Sources:** Reddit (r/developersIndia, r/IndianWorkplace, r/india jobs threads), LinkedIn posts, app store reviews of Naukri, LinkedIn and Indeed, published reports (Naukri JobSpeak, LinkedIn Workforce, TeamLease), and news.

**Done when:** we have a segment map, a top-10 list of pains with evidence, and the 2–3 segments we'll serve first.

## Phase 2: Competitors (seeker side)

**Goal:** see what seekers already get, where it's weak, and where we can win.

**Who:** Naukri, LinkedIn Jobs, Indeed, foundit, Instahyre, Cutshort, Wellfound, Hirist, Apna and Internshala. Also the review and salary sites (AmbitionBox, Glassdoor) and the existing aggregators (Google for Jobs, Jooble, Adzuna).

**Questions:**

1. For each one: who they're for, how many listings they have and how good those are, filters, salary visibility, AI features, and what they charge seekers.
2. What do users complain about most (app reviews, Reddit)?
3. Which of our Phase 1 pains are not solved by anyone?
4. Is anyone already an aggregator for India? How do they do it, and what's broken?

**Done when:** we have a comparison table, the top gaps tied to Phase 1 pains, and a one-line positioning statement.

## Phase 3: Getting real job data

**Goal:** a legal, sustainable way to get fresh listings with real apply links.

**Questions:**

1. **Public career-site systems that companies use (ATS):** which have open job feeds (Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Darwinbox, Keka, Zoho Recruit), and how many Indian employers use them?
2. **Job APIs and partner feeds:** Adzuna, Jooble, Careerjet, Indeed or LinkedIn partner programs. What are the terms, costs and coverage?
3. **Company careers pages and structured job data** (schema.org `JobPosting`): is crawling them practical?
4. **Legal side:** website terms of service, scraping case law, India's DPDP Act, copyright on job descriptions, rules on linking out.
5. **Estimated salary and notice period** for listings that don't state them (raised 2026-12-19). Could we build role-and-company estimates from public sources (Levels.fyi, AmbitionBox, Glassdoor, community threads) and show them labelled as estimates? Check:
   - Each source's terms and whether it offers an API or licence.
   - Coverage beyond tech and beyond senior roles.
   - That AmbitionBox belongs to Info Edge, Naukri's parent company.
   - How we would label estimates and stated figures differently.
6. **Quality:** removing duplicates, how fresh listings are, detecting expired posts, detecting scams, and filling in salary and notice details.

**Done when:** we have a shortlist of sources with coverage, cost, legal risk and effort for each, and a recommended first set.

## Phase 4: AI job tools and AI distribution

**Goal:** decide where AI makes a real difference, and whether "jobs inside your AI assistant" (our MCP server) is an edge.

**Questions:**

1. What AI tools for seekers exist (resume scoring and rewriting, auto-apply, interview practice, job matching), and what do they charge?
2. What do users love and hate about them (e.g. auto-apply spam, generic resume rewrites)?
3. Do other job platforms offer MCP servers, ChatGPT apps or AI-assistant plugins? How are those used?
4. Where does our existing engine (ATS check, interview prep, skill bridges) stand compared with these?

**Done when:** we have a short list of AI features worth building, ranked by value to our chosen segments, and a yes/no on AI distribution as a channel.

## Phase 5: Monetization without employers

**Goal:** a believable way to earn money that fits "job seekers only".

**Questions:**

1. What do Indian seekers pay today (Naukri FastForward and other premium plans, LinkedIn Premium, resume services, courses), at what prices, and how many convert?
2. **Options:** a free tier plus a premium tier for seekers, referral matching (the "Premium, coming soon" card), course and upskilling affiliates, financial product affiliates, ads, or partner deals with job sources.
3. Which of these keep the product trustworthy (no dark patterns, no selling seeker data)?

**Done when:** we have 1–2 recommended models, a rough price point, and what has to be true for each to work.

## Phase 6: Wrap-up into a product roadmap

**Goal:** turn the findings into a plan.

**Output:**

- Positioning and the segments we serve first.
- Feature requirements, each tied to a pain and a segment: must-have, should-have, later.
- The product roadmap: MVP with real data → launch → growth, with success metrics for each stage.
- Risks and open questions.

---

## Parking lot

Ideas and findings that fall outside the current phase. We look at these in Phase 6, or earlier if they turn out to block something.

- **Darwinbox as a source: possible, parked by choice (2026-12-19).** The job-list API works through the careers page (paged, no login), but it relies on Cloudflare's bot cookie, has no robots policy and its terms are unread. Pull it in later if coverage needs it, after a terms check or permission. Details in `03-data-sources.md`.
- **AI tool prices for Phase 5:** Naukri AI Resume Maker ₹999/mo, ResumeGyani ₹499/mo, Vage ₹99–999, US auto-apply tools $40–99/mo, ChatGPT Plus $20/mo. Seekers already pay for AI help.
- **Auto-apply and resume improvement, paid only (decided 2026-12-19).** Brief in `04-ai-tools.md`. In Phase 5, price it; in Phase 6, settle how it works on each hiring system (CAPTCHAs, Workday accounts, terms), the quality rules, and safe storage of resumes and logins.
- **Listing in ChatGPT and Claude app directories.** Indeed and Naukri are already listed in India (Phase 6 go-to-market).
- **"Verified and live" as the core promise.** Trust is the common thread in pains 1, 2 and 4. Check it against competitors in Phase 2 and decide in Phase 6.
- **WhatsApp and Telegram groups** are both a search channel and the place scams move to. A possible source or distribution channel (Phases 2 and 3).
- **Remote jobs are shrinking** (−21%, Xpheno). Matters for how much a remote filter is worth (Phase 6).
- **Do official sources actually include salary and notice period?** Careers pages may rarely state notice terms. This decides whether two of our key filters can work. *Moved into Phase 3, questions 3 and 5.*
- **AmbitionBox has a ChatGPT app (unverified).** Competitors are already distributing through AI assistants (Phase 4).
- **Salary estimates vs. salaries stated in the listing.** AmbitionBox and Wellfound show estimates; we would need to label clearly which is which (Phase 6).
- **Career-break and flexible-hours flags** for women returning to work. A cheap filter if listings carry the data (Phases 3 and 6).
