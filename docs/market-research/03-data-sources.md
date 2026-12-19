# Phase 3: Getting real job data

Researched 2026-12-19. Status: **closed 2026-12-19.** First set agreed: Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Keka, Zoho Recruit and careers pages with job markup, plus our own notice-period table and labelled salary estimates. Darwinbox is possible but parked. Indeed, LinkedIn, Naukri, foundit, AmbitionBox and Glassdoor are excluded.

**How to read the evidence.** The live tests below are our own, run on 2026-12-19 against public feeds. Claims about APIs mostly come from vendor docs or third-party scraper listings and are labelled. The legal notes are research, **not legal advice**. We need a lawyer's review before launch.

---

## How the competitors do it

| | Vage | HuntYourTribe |
|---|---|---|
| **Source** | "Directly from company career pages. We check every company daily, add new openings and remove jobs that have closed." ~315 companies, ~15.5k jobs | "Listings come from company career pages and are normalized with role, company, location, skills, work mode, and experience filters." 2,075 companies under 5,000 employees, ~28.7k jobs |
| **Apply link** | Hidden until you sign in ("Sign in free to apply on the company's site"). Jobs under 48 h old are paid early access. | Shown on the job page, pointing to the company's hiring-system page. Our sample went to `jobs.smartrecruiters.com/betsol/...` with `?ref=huntyourtribe` on the company link. |
| **Freshness** | Checked daily; reports ~3k jobs "closed in 24h" | Drops anything older than 60 days (by age, not a live check) |
| **Other ideas worth noting** | A "Request a company" form; public sitemaps for Google; robots.txt tells AI crawlers `ai-train=no`; paid early access | Says it "never reposts from other boards"; turns job text into tidy filters; adds a ref tag to outbound links |

**What we take from them:** both read jobs from companies' **public hiring-system pages and careers pages**. HuntYourTribe's apply link going to SmartRecruiters confirms it. Ideas worth reusing:

- a daily re-check that removes closed jobs (Vage)
- a "request a company" form, so users tell us whose jobs to add
- a ref tag on outbound links
- sitemaps so Google can find our listings

**What we don't do:** copy either site's listings. We go to the original sources ourselves.

---

## Answers to the Phase 3 questions

### 1. Public feeds from hiring systems (ATS): the best source

Many companies run their careers page on a hiring system (ATS) such as Greenhouse or Lever. Several of these systems publish a **free, public, read-only feed** of each company's open jobs, meant for showing those jobs elsewhere.

| System | How to read it | Auth | Notes |
|---|---|---|---|
| **Greenhouse** | `GET boards-api.greenhouse.io/v1/boards/{company}/jobs` | None (official docs; only *submitting* an application needs a key) | Official, documented |
| **Lever** | `GET api.lever.co/v0/postings/{company}?mode=json` | None | Widely used; has US and EU instances |
| **Ashby** | `GET api.ashbyhq.com/posting-api/job-board/{company}?includeCompensation=true` | None | Can return salary data |
| **SmartRecruiters** | Public postings API | None | Some company plans don't expose it (returns 404) |
| **Workday** | The careers page's own background JSON call (`.../wday/cxs/{tenant}/{site}/jobs`) | None | **Unofficial**: can change at any time. Big employers and global companies hiring in India use it. Salary is often missing. |
| **Keka** (checked 2026-12-19) | The careers page's own background call: `GET {company}.keka.com/careers/api/embedjobs/default/active/{company-id}`. The company ID is in the careers page's code. | None | **Works.** Keka's robots.txt allows `/careers`. Fields include title, department, locations, **experience range** (e.g. "0-2"), a salary field (filled in 1 of 41 Keka jobs), skills and published date. Unofficial and undocumented, so it could change. |
| **Darwinbox** (checked 2026-12-19, plus a browser network capture of Duroflex's careers page) | The careers page loads jobs from `POST {company}.darwinbox.in/ms/candidateapi/job/alljobs?companyId=main` (body: `{"companyId":"main","page":1,"sort_option":"new","limit":10}`) and job details from `GET .../ms/candidateapi/job/{id}` | **No login, but browser cookies are sent.** The saved HAR showed no cookies, but Chrome removes cookies from HAR exports. The full request (copied as cURL) carries a Cloudflare bot-management cookie (`__cf_bm`) and a `session` cookie. Paging works with `"page":2` etc. (Duroflex: 15 jobs, 10 per page). | **Technically reachable, but unclear whether allowed.** Fields include designation, department, locations, **experience range** (e.g. "2 - 5 Years"), salary min, max and period (empty in all 10 Duroflex jobs), remote flag and posted date. Warning signs: script visitors get an empty page, the page loads Cloudflare Turnstile (probably for login and apply, not the job list), and **robots.txt redirects to the login page, so there's no published crawling policy.** The terms haven't been read. Our one automated test call was stopped by this session's permission check. **Decision (2026-12-19): possible, parked by choice.** We can pull from it later if needed, after reading Darwinbox's terms or getting permission, and making sure we never get around Cloudflare's bot check. |
| **Zoho Recruit** (checked 2026-12-19) | The careers page `{company}.zohorecruit.com/jobs/Careers` (also `.in`) carries the job list as JSON inside the page. Some companies also turn on an RSS feed at `/jobs/Careers/rss`. | None | **Works.** Zoho's robots.txt explicitly allows `/jobs`, `/careers`, the RSS download and the sitemap feed. The captcha is only on the apply form. Fields: title, city, country, **work experience** (e.g. "2-3 years"), job type, remote, date opened, a **Salary** field (empty in our sample) and the description. The JSON-in-page format is undocumented; RSS, where enabled, is the more stable option. |
| **Naukri RMS** | Not checked | n/a | Naukri's own system, so likely off-limits |

**Live test (2026-12-19).** We called the public feeds for a handful of Indian companies. Most guesses at the company's feed name missed, so finding the right one is a real task:

| Company | System | Open jobs | India jobs |
|---|---|---|---|
| Paytm | Lever | 188 | — |
| Zeta | Lever | 32 | — |
| Razorpay | Greenhouse | 25 | 22 |
| CRED | Lever | 14 | — |
| Groww | Greenhouse | 10 | 10 |

**How many Indian employers use which system:** no data found. Since we can't buy it, we'll measure it ourselves: take the top ~500 employers our segments care about and check which system each careers page uses.

### 2. Job APIs and partner feeds

| Source | Terms | Fit |
|---|---|---|
| **Adzuna API** | Free for commercial use only during a 14-day trial; after that, a subscription may be needed. Every listing must be labelled "Adzuna" with a link back. | Weak. It mixes in ordinary job-board postings, which undermines the "straight from the company" promise. India coverage unknown. |
| **Careerjet** | A publisher API that pays per click (from a third-party blog, unverified) | Same problem: mixed sources |
| **Jooble** | No API terms found | Unknown |
| **Indeed** | Its public Publisher API for searching jobs has been retired: closed to new applicants from Oct 2022, shut down 2023–24 (third-party sources disagree on the date). Today's Indeed APIs are for employers posting jobs or are partner-only. | **Excluded** as a data source. A plain outbound "search this on Indeed" link (no data copied) is a possible coverage fallback. |
| **LinkedIn, Naukri, foundit** | No public job-search API that we know of (not checked this phase). LinkedIn's job APIs are for partners. Their terms prohibit scraping. | **Excluded.** Competitors, and a legal risk. Same outbound-link fallback possible. |

**Verdict:** at most a **fallback**, clearly labelled, and only for segments official feeds don't reach. Not part of the main supply.

### 3. Careers pages and structured job data

Google asks employers to mark up each posting with schema.org `JobPosting` data so it appears in Google's job search. That data includes `datePosted`, `validThrough`, `hiringOrganization`, `jobLocation` and, optionally, `baseSalary`. Careers pages with this markup can be read reliably. Pages without it need a custom reader per site, which is expensive and breaks easily. **Use this for companies with no public hiring-system feed.**

### 4. Legal side (research, not legal advice)

- **India has no specific law on web scraping.** Scraping isn't banned outright, but being public doesn't make a page free to take.
- **IT Act section 43 / 66:** penalties for "unauthorised access". This hasn't been clearly applied to scraping public pages. The risk rises if you get around logins, blocks or the site's terms.
- **DPDP Act 2023:** job posts sometimes name recruiters or list their emails and phone numbers. **Don't store personal data.** Keep only job fields.
- **Copyright** on job description text: lower risk if we show a summary, the key fields and a link back, and higher if we republish whole descriptions. Needs a lawyer's view.
- **Lowest-risk sources:** the official public feeds from hiring systems, which exist so other sites can show the jobs, plus careers pages that allow crawling in robots.txt. **Highest risk:** scraping other job boards and salary sites against their terms.

### 5. Salary and notice period, stated or estimated

**Do official sources include them?** Mostly no. Our live check on 2026-12-19:

| Feed | Jobs | Any mention of salary* | Structured salary field | Notice period mentioned |
|---|---|---|---|---|
| Paytm (Lever) | 188 | 10 (5%) | 2 | 5 (3%) |
| Zeta (Lever) | 32 | 0 | 0 | 0 |
| CRED (Lever) | 14 | 2 | 0 | 0 |
| Razorpay (Greenhouse) | 25 | 0 | 0 | 0 |
| Groww (Greenhouse) | 10 | 0 | 0 | 0 |

\*An upper bound: words like "compensation" can be false matches.

**So: under ~5% of official listings state salary, and under ~3% mention notice period.** Your idea of labelled estimates isn't an extra. **Without it, two of our key filters can't work.**

**Where estimates could come from:**

| Source | Coverage | Can we use it? |
|---|---|---|
| **Levels.fyi** | Strong for tech and mid-to-senior roles | Its terms say the salary data is its property, not users'. It offers **paid API access** (price on request) and a free MCP server. **Licence it, don't scrape it.** |
| **AmbitionBox** | Best India coverage, all roles | Owned by Info Edge, **Naukri's parent company**. Terms not checked. **Assume we can't use it.** |
| **Glassdoor** | Medium for India | Terms not checked; likely prohibit scraping. **Assume we can't use it.** |
| **Community sources** (Reddit, Blind, forums) | Patchy | Readable, but messy. Better for notice period than salary. |
| **Companies' own public statements** (careers FAQs, annual reports, news) | Notice period for big employers | Safe. Notice period is a **company-wide policy**, so one fact covers all of a company's jobs. |
| **Our own users** (anonymous salary and notice reports) | Grows with the product | **Long term, the best option.** Data we own. This is how AmbitionBox grew. |

**Proposed approach:**

- **Notice period:** keep our own table, one row per company, sourced from public statements and community reports. Show a "source" link, and a "reported by users" label once we have user reports.
- **Salary:** show the stated salary where the listing has one. Otherwise show an estimate labelled "Estimated from public reports", using a licensed source for tech roles and our users' reports over time.
- **Never show an estimate as if the company stated it.**

### 6. Quality

- **Duplicates:** the same job can appear on a company's careers page and in its hiring-system feed. Match on company, normalised title and city. Prefer the hiring-system copy.
- **Freshness:** re-check every job daily against its source; remove it when it disappears (Vage's method). Show "checked today" on each listing.
- **Scams:** close to zero by design, as long as we confirm the feed really belongs to the company. Check that the company's official website links to that careers page. This prevents a fake "company" board.
- **Turning text into filters:** experience, work mode, skills and freshers-welcome come from the title and description. Our existing rule-based extraction (the ATS taxonomy) is a starting point.

---

## Rough costs (assumptions, to check in the build phase)

| Item | Early stage (≤1k companies) | Notes |
|---|---|---|
| Reading public feeds | ~₹0 | Free endpoints. A few thousand requests a day. |
| Hosting, scheduled jobs, database | ~₹0–4k/month | Free or entry tiers of a hosting provider and a hosted Postgres. Not priced yet. |
| Careers-page readers | Developer time, not money | One reader per hiring system is cheap. One per company is expensive. |
| Salary data licence (Levels.fyi) | **Unknown** (price on request) | Only needed for tech-role estimates. |
| Job APIs (Adzuna etc.) | Trial, then a subscription | Optional fallback. |
| Proxies or anti-block tools | Avoid | Needing them is a sign we're scraping where we shouldn't. |
| Legal review | One-off fee | Before launch. |

**Bottom line:** a **low-cost** way to get data exists. The real costs are **developer time** (finding company feed names, building readers, cleaning data) and **salary data**.

---

## Recommended first set of sources (needs your decision)

1. **Public hiring-system feeds: Greenhouse, Lever, Ashby, SmartRecruiters.** Start here. Free, official, lowest legal risk, and they work today (Razorpay, Groww, Paytm, CRED, Zeta).
2. **Workday** for large employers and global companies hiring in India. High value, but the endpoint is unofficial, so expect it to break.
3. **Careers pages with `JobPosting` markup,** for companies not on those systems.
4. **Indian hiring systems (checked 2026-12-19):** **Keka works**: its careers pages load jobs from a public JSON call, including experience ranges, so add it to the first set. **Darwinbox: possible, parked by choice (2026-12-19).** The job-list call needs no login but relies on browser cookies, including Cloudflare's bot cookie. There's no robots policy and the terms are unread. We can pull from it later if required, after a terms check or permission. Fallbacks: Google job markup, a partnership, or companies sharing a feed. **Zoho Recruit works too** (jobs are embedded in its careers pages, its robots.txt allows `/jobs`, and some companies have an RSS feed), so add it to the first set.
5. **Salary and notice period:** our own per-company notice table, plus labelled salary estimates. Talk to Levels.fyi about a licence. User reports come later.
6. **Not using:** scraping Naukri, LinkedIn, Indeed, AmbitionBox, Glassdoor or competitor aggregators. Job APIs only as a labelled fallback, if at all.

**Coverage risk to keep in mind:** our segment 1 (freshers from tier-2 and tier-3 colleges) often applies to IT services companies, smaller firms and non-tech roles. Many of those may use Indian hiring systems or have no feed at all. That's why the Darwinbox, Keka and Zoho research matters before we commit.

---

## Sources

- Greenhouse: [official job board API docs](https://developers.greenhouse.io/job-board.html), [DEV guide](https://dev.to/zsevic/integration-with-greenhouse-public-jobs-api-1lj3)
- Lever, Ashby, SmartRecruiters (third-party listings): [Lever API guide (DEV)](https://dev.to/zsevic/integration-with-lever-public-jobs-api-2mnn), [multi-hiring-system API listing](https://apify.com/nordic-data/ats-jobs-api), [Ashby listing](https://apify.com/camiloop96/ashby-jobs.md)
- Workday (unofficial endpoint): [Apify listing](https://apify.com/bovi/workday-jobs-scraper.md), [Apify, endpoint caveats](https://apify.com/appdata-labs/workday-jobs.md)
- Indian hiring systems: [Keka's list](https://www.keka.com/best-applicant-tracking-system), [Capterra India](https://www.capterra.in/blog/4421/best-applicant-tracking-software)
- Job APIs: [Adzuna terms](https://developer.adzuna.com/docs/terms_of_service), [Adzuna overview](https://developer.adzuna.com/overview), [Careerjet (third-party blog)](https://jobspipe.dev/blog/careerjet-api.md)
- Structured data: [Google JobPosting docs](https://developers.google.com/search/docs/appearance/structured-data/job-posting), [schema.org JobPosting](https://schema.org/JobPosting)
- Legal: [law.asia on data scraping in India](https://law.asia/india-data-scraping-regulation/), [IAPP](https://iapp.org/news/a/scraping-public-data-in-india-innovation-enabler-or-privacy-threat-), [S.S. Rana](https://ssrana.in/articles/data-scraping-issues-india/)
- Salary data: [Levels.fyi terms](https://levels.fyi/about/terms.html), [Levels.fyi API access](https://levels.fyi/api-access)
- Competitors: [vage.in](https://vage.in/), [vage.in/jobs](https://vage.in/jobs), [huntyourtribe.com/jobs](https://huntyourtribe.com/jobs)
