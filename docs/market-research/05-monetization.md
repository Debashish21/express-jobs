# Phase 5: Monetization without employers

Researched 2026-12-19. Status: **closed 2026-12-19.** Approved: Model 1 (free search plus Pro at ₹499/month or ₹1,199/quarter, ₹149 week pass, ~₹99 resume pack for freshers) and Model 2 (labelled upskilling affiliates). No charging for referrals, no ads for now, no financial products, never selling data.

**How to read the evidence.** Prices come from third-party price checks and roundups unless marked as official. Nobody publishes job-seeker conversion rates for India except Info Edge, so conversion figures are benchmarks, not forecasts. Revenue numbers for startups (Jobright) come from trackers and founder posts.

---

## Answers to the Phase 5 questions

### 1. What Indian seekers pay today

| Product | Price | Notes |
|---|---|---|
| **Naukri paid services** | Resume Display from ₹1,050/mo; Priority Applicant from ₹1,146 for 3 mo; Resume Writing ₹1,950; Jobs For You ₹1,848 for 3 mo (incl. GST, checked Dec 2026 by a third party) | Product names are changing (Naukri360 Pro, Expert Power Profile). Reviews: "views only", "no calls". |
| **Naukri AI Resume Maker** | ₹999/mo, ₹2,999 for 6 mo | From Phase 2 |
| **LinkedIn Premium Career** | ~₹1,400–1,900/mo (no official 2026 India price found; 18% GST from Apr 2026); US $29.99/mo | |
| **Vage** | ₹99/week, ₹299/mo, ₹999 lifetime | Paywalls the first 48 h of new jobs, match score and AI tailoring |
| **HuntYourTribe** | $2.99/mo | |
| **India resume tools** | ResumeGyani ₹499/mo; ResumeLevelUp ₹19; CV Prime ₹999 lifetime | From Phase 4 |
| **Internshala Trainings** | ₹1,300–1,500 per course (2022) | About 25% of Internshala's revenue in 2022; FY25 revenue ~₹44 Cr total |
| **Jobright (US, auto-apply and matching)** | Turbo $39.99/mo, $17.99/week, ~$30/mo quarterly | Claimed $7–10M a year in recurring revenue with <10 staff (unverified). Shows people pay for "apply for me" help. |

**How many seekers pay:**

- **Naukri** is the only real benchmark. Its job-seeker business billed **₹176 Cr in FY26 (+19%)** at a 57% operating margin. That is only **6–7% of Info Edge's billings**; the rest comes from recruiters. **Paid subscribers are 2.7% of monthly active users**, up from 1.3% in Jan 2025 (company statement).
- **General freemium** converts 2–4%. Indian edtech is around 2–3%.
- **Payment habits:** UPI Autopay handles weekly and monthly debits up to ₹15,000, so small weekly plans are technically easy. One Razorpay-linked blog says Indians lean towards quarterly and yearly plans because of mandate failures and trust.

**Takeaway:** seekers do pay, mostly ₹300–2,000/month, and mostly for **visibility to recruiters and resume help**. Naukri's paid plans sell visibility in a recruiter database, which we won't have. Our paid offer has to sell **time saved and better applications**, not visibility.

### 2. The options

| Option | Fits "seekers only"? | Money potential | Trust risk | Verdict |
|---|---|---|---|---|
| **A. Free core plus a paid plan** (auto-apply ~20/day, resume improvement; Phase 4 decision) | Yes | Highest. Switchers have income and little time | Medium. Auto-apply must not become spam (caps, quality rules) | **Recommend: main model** |
| **B. Upskilling affiliates tied to skill gaps** ("you're missing SQL: here are 3 courses") | Yes | Medium. upGrad pays per enrolment (aggregators claim $120+; unverified); Coursera ~4% per subscription | Low if disclosed and relevant. Internshala and upGrad already sell courses | **Recommend: second stream** |
| **C. Paid referral matching** (the "Referrals · Premium, coming soon" card) | Grey | Medium | **High.** Paying for a referral looks like paying for a job, which is exactly the scam pattern we fight. Employees selling referrals may break their employer's rules. | **Don't charge.** Maybe a free community feature later |
| **D. Ads** | Yes | Low until we have big traffic | Medium. Ad networks bring "earn from home" and course spam | **Not now** |
| **E. Loans, credit cards, other financial products** | Yes | Medium | **High.** Pushing loans at unemployed people hurts trust | **No** |
| **F. Selling seeker data or resume access** | No (this is the employer model) | High | Breaks the "no spam" promise | **Never** |
| **G. Partner deals with job sources** (paid placement for companies) | No (employer money) | — | Out of thesis | **No for now** |

### 3. What keeps the product trustworthy

**Never behind the paywall:**

- **Every job, from the moment it's found.** Unlike Vage's 48-hour paywall, freshness is our promise, so it stays free.
- **The scam check.**
- **Salary and notice information,** stated and estimated.
- **The basic resume fit check and interview prep.**
- **The MCP server.**

**Rules for paid features:**

- **No dark patterns:** a clear price, cancel in one tap, a reminder before renewal, and refunds for unused weeks.
- **Auto-apply limits:** about 20 applications a day, a minimum match score, never applying to the same company twice, and the seeker can review each batch. We report what was sent.
- **Affiliate links:** always labelled, only shown for real skill gaps, and never ranked by commission.
- **No selling or sharing seeker data, ever.**

---

## Recommended models (approved 2026-12-19)

### Model 1 (main): free job search plus a paid "Pro" plan for busy switchers

| | Free | Pro |
|---|---|---|
| All jobs, live, with salary and notice info | ✓ | ✓ |
| Scam check, basic fit check, interview prep, MCP | ✓ | ✓ |
| **Auto-apply** (~20/day, rules above) | — | ✓ |
| **Resume improvement** (never invents skills) | — | ✓ |
| Instant alerts and a daily ranked "jobs that fit me" shortlist | Weekly | Daily |

**Suggested price (assumption to test):**

- **₹499/month,** or **₹1,199 per quarter** (~₹400/month) to suit the quarterly preference.
- Optional **₹149 one-week pass** for an urgent search.
- **Why this price:** below Naukri (₹1,050+) and LinkedIn (₹1,400+), and above Vage (₹299). Auto-apply has real running costs per application (browser automation and AI calls), so it shouldn't be priced like a job list.
- **Freshers:** they have less money. Consider a cheaper resume-only pack (~₹99) rather than full Pro.

### Model 2 (second stream): upskilling affiliates in the skill-gap features

- **Where they appear:** in resume fit results and skill bridges, only when a real gap is found, clearly labelled.
- **Partners:** start with upGrad, Coursera and similar programmes; check live terms before signing up.
- **Side benefit:** it helps freshers, who are less likely to pay for Pro.

### What has to be true for each

**Model 1:**

1. **Auto-apply must be technically and legally possible** on enough hiring systems. This is the biggest unknown: CAPTCHAs, Workday's separate accounts per company, and each system's terms. Phase 6 must check this before we promise it. If it fails, Pro falls back to resume improvement plus alerts, which is a much weaker offer.
2. **The cost per application must stay well under the price.** At 20/day, that's ~600 applications a month for ₹499, so under ~₹0.50 each after payment fees (assumption to measure).
3. **Conversion near Naukri's 2.7% of active users.** Rough sense of scale: ₹1 lakh a month needs ~200 Pro users, which means ~7,500–10,000 monthly active users at 2–3%.
4. **Auto-apply must get replies.** If companies' filters reject it, people cancel.

**Model 2:**

1. **Real skill-gap detection,** not generic course ads.
2. **Partner terms that allow contextual links,** with reliable tracking.
3. **Enough traffic.** Affiliate money is small per person, so it only matters at scale.

---

## Sources

- Naukri seeker business: [Info Edge Q4 FY26 call transcript](https://www.infoedge.in/pdfs/financial_pdfs/f_Earnings/investor-concall-transcript-28May2026.pdf), [AlphaStreet Q4 FY26 summary](https://alphastreet.com/india/info-edge-india-limited-naukri-q4-2026-earnings-call-transcript/), [Info Edge Q3 FY26 call](https://www.infoedge.in/announcements/investor-concall-transcript-19feb2026.pdf), [Multibagg Q4 FY26](https://www.multibagg.ai/market-pulse/articles/info-edge-q4fy26-billings-targets-cmrbt3rf03sryo70j62toa06p)
- Naukri prices and model: [gravity.fast price check](https://gravity.fast/blog/naukri-fastforward-vs-job-scout/), [GoodSpace review](https://goodspace.ai/guides/naukri-paid-services-worth-it), [Naukri paid-member FAQ](https://resume.naukri.com/frequently-asked-questions-faq/what-are-the-additional-benefits-i-get-by-becoming-a-paid-member/), [Naukri Resdex guide](https://www.naukri.com/recruit/learning-center/guides/resdex), [Naukri analysis (compilation)](https://deepaksood619.github.io/education/competitors/job-platforms/naukri-analysis)
- LinkedIn: [Analytics Insight](https://www.analyticsinsight.net/career/is-linkedin-premium-worth-it-for-job-seekers-in-2025-lets-break-it-down), [LinkedIn GST help](https://www.linkedin.com/help/linkedin/answer/a1456938), [tech.co](https://tech.co/news/how-much-linkedin-premium-cost-worth-it)
- Internshala and upGrad: [Indian Startup Times](https://www.indianstartuptimes.com/startup-deep-dive/internshala-deep-dive/), [YourStory 2022](https://yourstory.com/2022/07/internshala-blog-profitable-intership-skilling-career-tech-startup), [StartupFeed](https://startupfeed.in/upgrad-acquires-internshala-for-%E2%82%B9100-crore-ronnie-screwvala-builds-indias-career-super-platform/)
- Jobright: [Jobstrack review](https://jobstrack.io/blog/jobright-review-2026), [ARR Club](https://www.arr.club/jobright/jobright-arr-hit-7m-with-fewer-than-10-employees-and-2m-job-seekers-globally), [Latka](https://getlatka.com/companies/jobrightai)
- Conversion benchmarks: [Adapty](https://adapty.io/blog/freemium-to-premium-conversion-techniques), [Inc42](https://inc42.com/?p=21954), [IRE Journals study (abstract)](https://www.irejournals.com/paper-details/1713780)
- Affiliates: [upGrad refer and earn](https://www.upgrad.com/refer-and-earn), [vCommission upGrad](https://www.vcommission.com/blog/affiliate-marketing/earn-from-your-education-content-with-the-upgrad-affiliate-program/), [Cuelinks education programmes](https://www.cuelinks.com/blog/top-education-affiliate-programs/)
- Payments: [Cashfree UPI Autopay](https://www.cashfree.com/upi-autopay/), [Razorpay subscription psychology](https://rizevault.razorpay.com/p/the-psychology-of-subscriptions-in)
- Pay-for-job concerns: [ePeople placement fees](https://epeopleindia.com/placement-fees-india-jobseeker-rights), [Internshala job scams 2026](https://internshala.com/blog/job-scams/)
- Seeker context: [Business Today: 7 in 10 plan a switch](https://www.businesstoday.in/jobs/story/7-in-10-indian-professionals-plan-job-switch-in-2027-half-seek-over-30-salary-hike-survey-565650-2026-11-04), [Business Standard: rising costs](https://www.business-standard.com/india-news/rising-living-costs-indian-workers-side-gigs-smaller-cities-126060900551_1.html)
