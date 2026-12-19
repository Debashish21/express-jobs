# Phase 6: Product roadmap and feature requirements

Written 2026-12-19. Status: **closed 2026-12-19.** Approved: assisted apply instead of unattended auto-apply, the Stage 0 target of 10,000 jobs from 400+ companies, and the feature priorities as listed.

Built from Phases 1–5. Every feature is tied to a pain from `01-segments.md` (P1 = pain #1) and a segment: **F** = freshers and early career (0–3 yrs, tier-2/3), **S** = employed switchers (2–8 yrs, tech and business).

---

## 1. Positioning and segments

**Positioning** (working draft from Phase 2; Phases 3–5 confirmed it):

> **For freshers and job switchers in India: every job is real, still open and straight from the company, with salary and notice terms shown wherever they exist, and no recruiter spam, ever.**
>
> *Real jobs. Straight from the company. No spam.*

**What we compete on.** The careers-page method and the MCP server alone don't set us apart; Vage, HuntYourTribe, Indeed and Naukri already use them.

1. **Trust by design:** official sources only, a daily check that each job is still live, and no recruiter access to seekers.
2. **Salary and notice on listings:** stated where the company gives them, labelled estimates otherwise. Nobody in the careers-page segment does this.
3. **Free honest tools:** scam check, a resume fit check that never invents skills, interview prep from the real listing.
4. **Breadth:** more companies than Vage (~315), and the full freshness free (no 48-hour paywall).
5. **Pro for busy switchers:** we do the application legwork (see section 3).

**Segments:** F and S first. Women returners come later (career-break filter). Senior and 40+ are out for now.

## 2. Parking lot: what happened to each item

| Item | Decision |
|---|---|
| "Verified and live" as the core promise | **Adopted.** It is the top line of the positioning and drives MVP metrics. |
| Darwinbox | **Stays parked.** Pull it in only if coverage falls short, after checking its terms or getting permission. |
| AI tool prices | Used in Phase 5. |
| Listing in the ChatGPT and Claude app directories | **Launch stage** (L7) |
| WhatsApp and Telegram groups | **Growth stage:** an official alerts channel for F (G4). Not a job source, because scams spread there. |
| Remote jobs shrinking | Keep a remote filter (cheap) but don't market around it. |
| Salary estimates vs stated salaries | **Must-have labelling rule** (M5) |
| Career-break and flexible-hours flags | **Later** (G6), when we add women returners |
| AmbitionBox ChatGPT app | Noted as competition; nothing to do |

---

## 3. Auto-apply: feasibility check (decided: assisted apply)

Phase 5 said Pro depends on auto-apply working. Checked 2026-12-19:

| Hiring system | Can we submit for the seeker, automatically? |
|---|---|
| **Greenhouse** | The submit-application API needs the **company's** private key, so we can't use it. The hosted form uses an invisible reCAPTCHA and shows a CAPTCHA if that fails. It also flags unusual application patterns. |
| **Lever** | The apply API also needs a key created by the company's admin. The hosted form can show an hCaptcha at submit; one developer project reported 28 of 36 Lever attempts blocked. |
| **Ashby, SmartRecruiters** | Same pattern: submission APIs are for the employer's own integrations. |
| **Workday** | Needs a separate candidate account **per company** before the form appears. |
| **Keka, Zoho, careers pages** | Forms differ by company. Not tested. |
| **Terms** | No job-seeker terms were found for Greenhouse, Lever or Ashby (their contracts are with employers). Workday's own site terms forbid scraping. |

**Conclusion:** fully automatic, unattended applying from our servers is **not workable without beating CAPTCHAs and bot detection.** We won't do that: it goes against the companies' wishes and our trust promise, and it gets accounts flagged.

**Recommended instead: "Assisted apply"** (keeps the same paid value, ~20 jobs a day):

1. **Every morning** we pick up to 20 strong matches (minimum fit score, no repeat companies), with a tailored resume version and pre-written answers to common questions. Answers come only from the user's real profile.
2. **The seeker opens each one** and our **browser extension fills in the company's form** in their own browser, signed in as themselves.
3. **The seeker reviews and clicks Submit.** CAPTCHAs are solved by the human, as intended.
4. **We track what was sent,** follow-up dates and replies.

**What this means:** about 1–2 minutes per application instead of 10–20, so roughly 30–40 minutes for 20 jobs. It also keeps applications good quality, so they don't add to the spam problem. **Pro pricing stays the same** (₹499/month, ₹1,199/quarter). The marketing changes from "we apply for you" to "we do the legwork, you click submit."

**Still to check before building:** Workday form filling (it needs an account per company; we could offer to save the seeker's login in the browser only, never on our servers), and whether any company's careers terms ban autofill tools.

---

## 4. Feature requirements

### Must-have: MVP (private beta)

| ID | Feature | Pain | Segment | Notes, and what exists today |
|---|---|---|---|---|
| M1 | **Job ingestion** from Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Keka, Zoho Recruit and careers pages with job markup | All | F, S | Replaces the 60 sample jobs (`ALL_JOBS`). Needs a company list mapped to each hiring system. |
| M2 | **Daily liveness check:** remove jobs that are gone at the source; show "checked today" | P2 ghost jobs, P1 scams | F, S | Core promise. Uses real posting dates, replacing the fixed `postedDaysAgo`. |
| M3 | **Deduplication and normalisation:** title, location, experience band, track, remote/hybrid | P2, irrelevant results | F, S | Maps onto the existing `Job` type and filters |
| M4 | **Search and filters** on real data: track, experience 0–3 and 2–8, location including tier-2/3, remote, posted date | P3 freshers | F, S | Built (`filterJobs`); point it at real data |
| M5 | **Salary and notice display** with a labelling rule: "Stated by company" vs "Estimate (source, range)"; hide it when we have nothing | P5 salary, P6 notice | F, S | Stated values from Keka/Zoho/Ashby fields and listing text. Our own notice table. Estimates are a stretch goal for MVP. |
| M6 | **Apply on the company's site:** every job has a working official apply link, and we never collect applications | P4 spam | F, S | Built (link-out) |
| M7 | **Honest resume fit check** against a real listing: in the browser, nothing uploaded, never invents skills | AI unreadiness | F, S | Built (rule-based ATS check) |
| M8 | **Source and trust badge** on each job: "From company's Greenhouse board", the company domain, last checked | P1 scams | F, S | New, small |
| M9 | **Legal basics:** privacy policy, terms, attribution and a takedown contact; **lawyer review** | Risk | — | Required before the beta goes public |

### Should-have: public launch

| ID | Feature | Pain | Segment | Notes |
|---|---|---|---|---|
| L1 | **"Jobs that fit me":** upload a resume and get live jobs ranked by fit, with reasons and gaps | P3, overwhelm | F, S | Partly built (`filterJobs` accepts resume skills) |
| L2 | **Scam check:** paste a recruiter message or offer letter and get red flags (fees, WhatsApp-only contact, domain mismatch, too-good pay) | P1 scams | F most | New. Free forever. |
| L3 | **Interview prep from the real listing** | AI unreadiness | F, S | Built (text) |
| L4 | **Skill bridges** for switchers | Switching | S | Built |
| L5 | **Salary estimates:** a labelled range by role, company and city | P5 | F, S | Needs a data licence (Levels.fyi) or our own user-reported salaries. Never AmbitionBox or Glassdoor. |
| L6 | **Job alerts** (email): weekly free, daily in Pro | Time | F, S | Needs a light account (email only) |
| L7 | **MCP server on real data, listed in the ChatGPT and Claude directories** with the privacy angle (no account, no chat sharing) | Distribution | F, S | MCP built; listing new |
| L8 | **Notice-period filter:** "accepts 60–90 days / buyout mentioned" where the data exists | P6 | S | Depends on how much notice data we have; label it as partial |

### Later: growth (Pro and more)

| ID | Feature | Pain | Segment | Notes |
|---|---|---|---|---|
| G1 | **Pro: assisted apply** (section 3): daily shortlist of 20, browser extension that fills forms, the seeker submits, plus an application tracker | Time (S) | S | Paid. ₹499/mo, ₹1,199/qtr, ₹149 week pass |
| G2 | **Pro: resume improvement:** suggested edits only from what the user has, a version per role | AI unreadiness | S, F | Paid. Fresher resume pack ~₹99. |
| G3 | **Labelled course links** in fit-check gaps and skill bridges | Skill gaps | F | Model 2 revenue. Never ranked by commission. |
| G4 | **Official WhatsApp or Telegram alerts channel** | Reach in tier-2/3 | F | Broadcast only, never take jobs from groups |
| G5 | **Company insight:** layoffs, how often a company posts, how long jobs stay open (from our own data) | Culture, stability | S | Builds on hiring trends (exists) |
| G6 | **Career-break friendly and flexible-hours flags** | Returners | Later segment | When the data allows |
| G7 | **Free referral community** (not paid) | Referrals | S | Replaces the "Referrals · Premium" card idea. Phase 5 decided no paid referrals. |

**Not building:** recruiter accounts or employer postings, selling or sharing seeker data, paid referrals, ads (for now), loans and credit cards, unattended server-side auto-apply, and AI that invents resume content.

---

## 5. Roadmap and success metrics

### Stage 0: MVP with real data (private beta)

**Scope:** M1–M9.

**Exit metrics:**

| Metric | Target |
|---|---|
| Live jobs | ≥ 10,000 from ≥ 400 companies in India |
| Dead apply links | < 2% (sampled daily) |
| Freshness | 100% checked within 24 h |
| Duplicates | < 3% |
| Stated salary shown | Measured (baseline; Phase 3 found it's rare) |
| Beta users | 50–100 F and S users; ≥ 60% say listings are more trustworthy than their main portal |
| Legal | Lawyer review done |

### Stage 1: public launch

**Scope:** L1–L8. Free only. Build an audience before charging.

**Exit metrics:**

| Metric | Target (assumptions to revisit) |
|---|---|
| Monthly active users | 7,500–10,000 (the base Pro needs at 2–3% conversion) |
| Apply clicks per active user per month | ≥ 3 |
| 4-week retention | ≥ 20% |
| Scam checks per week | Measured; a reason to come back |
| Traffic from MCP and AI assistants | Measured |

### Stage 2: growth and money

**Scope:** G1–G7.

**Exit metrics:**

| Metric | Target |
|---|---|
| Pro conversion | 2–3% of monthly active users (Naukri is at 2.7%) |
| Pro users | ~200, about ₹1 lakh a month |
| Assisted applications | Median under 2 minutes each; reply rate measured against the user's own past rate |
| Refunds | < 5% |
| Pro running cost | Under 20% of the price |
| Course links | Click-through and earnings measured; labelled 100% |

---

## 6. Risks and open questions

| # | Risk or question | Impact | What we do |
|---|---|---|---|
| 1 | **Coverage:** do enough Indian employers use open hiring systems? Many use Naukri RMS, Darwinbox or email. | Product exists or not | Build the company list early. Measure in Stage 0. Darwinbox is the fallback, with permission. |
| 2 | **Legal:** copyright on job description text, hiring systems' terms, the DPDP Act | Takedowns, liability | Show summaries plus a link where possible. Lawyer review (M9). Store no recruiter personal data. |
| 3 | **Salary and notice data is thin** at the source | Our key difference gets weaker | Label honestly. License estimates (Levels.fyi price unknown). Collect user reports. |
| 4 | **Assisted apply** may still hit limits (Workday accounts, autofill bans) | Pro value | Pilot it with a few users before charging. Resume improvement plus alerts is the fallback offer. |
| 5 | **Copycats:** Vage, HuntYourTribe or Naukri add salary, notice or free freshness | Edge erodes | Move fast on breadth and data quality. Build trust as a brand. |
| 6 | **Distribution costs:** reaching tier-2/3 freshers | Growth | MCP and AI directories, colleges, WhatsApp channel, SEO on job pages |
| 7 | **Hosting and running costs** at scale (daily checks of 10k+ jobs) | Margin | Phase 3 estimated hosting at ~₹0–4k/month (assumption). Measure in Stage 0. |

**Open questions for the owner:**

- Assisted apply instead of unattended auto-apply (section 3)?
- The Stage 0 targets: are 10,000 jobs from 400+ companies right for the beta?
- Who to ask for the lawyer review, and when?

---

## Sources (new in Phase 6)

- Greenhouse: [Job Board API: submitting applications needs the board's API key](https://developers.greenhouse.io/job-board.html), [Greenhouse support: reCAPTCHA on applications](https://support.greenhouse.io/hc/en-us/articles/10568627186203)
- Lever: [Lever API guide 2026 (100hires)](https://100hires.com/lever-api.html), [Lever postings API](https://apis.io/apis/lever/lever-postings-api/)
- Auto-apply in practice: [ApplyGoat: what works and gets blocked in 2026](https://applygoat.com/blogs/auto-apply-for-jobs-using-chatgpt-agents-and-operators-what-works-and-what-gets-blocked-in-2026), [GitHub: per-hiring-system terms check](https://github.com/bgoleno/opportun/issues/113), [GitHub: Lever CAPTCHA](https://github.com/Mayank-glitch-cpu/JobSync-Service/issues/36), [GitHub: job applier per-site results](https://github.com/arnavchawla26/job-applier-showcase), [CVJet: auto-apply backfires](https://cvjet.co/blog/ai-auto-apply-tools)
- Everything else: see the Phase 1–5 files.
