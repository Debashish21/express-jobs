import { ALL_JOBS } from "@/data/jobs";
import type { JobListing } from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

/**
 * Interview prep for the MCP server: "I have a Bain interview" or "prep me for Razorpay".
 *
 * When the company is hiring here, the rounds come from the listing's own hiring process and the
 * skills from its requirements. When it isn't, we fall back to the usual shape of interviews for
 * that kind of employer and role. Either way the questions are practice questions written for the
 * kind of round, never presented as questions reported from real interviews.
 */

export type RoundKind =
  | "coding"
  | "system-design"
  | "ml"
  | "security"
  | "finance"
  | "analytics"
  | "case"
  | "product"
  | "design"
  | "sales"
  | "marketing"
  | "people"
  | "behavioural";

// Order matters: the first pattern that matches a round's name decides its kind.
const ROUND_PATTERNS: [RegExp, RoundKind][] = [
  [/security|soc\b|threat/i, "security"],
  [/valuation|accounting|financ|stock pitch|deal|fp&a|risk|quantitative/i, "finance"],
  [/dsa|coding|take-home engineering|technical interview|python scripting|online assessment/i, "coding"],
  [/system design|architecture|rag\b/i, "system-design"],
  [/\bml\b|machine learning|eval|prompt/i, "ml"],
  [/sql|data|analytics|power bi|aptitude|metrics|funnel/i, "analytics"],
  [/case|guesstimate|problem-solving|\bpei\b|scoping|s&op|simulation/i, "case"],
  [/product|prd|teardown/i, "product"],
  [/portfolio|whiteboard|critique|study design|research/i, "design"],
  [/sales|pitch|objection|roleplay|discovery|sdr/i, "sales"],
  [/seo|paid media|campaign|marketing|content|ua math|growth/i, "marketing"],
  [/people|ta lead|talent|\bhr\b/i, "people"],
];

export function roundKind(round: string): RoundKind {
  return ROUND_PATTERNS.find(([re]) => re.test(round))?.[1] ?? "behavioural";
}

export const ROUND_GUIDE: Record<RoundKind, { tests: string; questions: string[] }> = {
  coding: {
    tests: "Problem solving in code: a clean approach, complexity, edge cases, talking while you type.",
    questions: [
      "Given an array of integers and a target, return the indices of two numbers that add up to it. Then do it in one pass.",
      "Find the length of the longest substring without repeating characters.",
      "Merge overlapping intervals, then explain the time and space cost.",
      "Return the k most frequent elements in a list. Can you beat O(n log n)?",
      "Detect a cycle in a linked list and return the node where it starts.",
    ],
  },
  "system-design": {
    tests: "Designing a service end to end: requirements, data model, scaling, trade-offs.",
    questions: [
      "Design a URL shortener that handles 10,000 writes a second. Where does it break first?",
      "Design the payments status page for a UPI app: how do you show a pending payment honestly?",
      "Design a rate limiter for a public API. Where does it live and what happens when it's down?",
      "Design a notification service that sends push, SMS and email without double-sending.",
      "How would you add retrieval-augmented answers to a support bot, and how would you measure quality?",
    ],
  },
  ml: {
    tests: "Modelling judgement: problem framing, data, metrics, failure modes and evaluation.",
    questions: [
      "How would you evaluate an LLM feature before and after launch? Name the metrics and the test set.",
      "Precision or recall: which matters more for fraud detection, and how would you pick the threshold?",
      "Your model is great offline and flat in an A/B test. List the likely causes in order.",
      "Explain overfitting to a product manager, then explain how you'd detect it.",
      "Design a recommendation model for a grocery app's home screen. What's the cold-start plan?",
    ],
  },
  security: {
    tests: "Security thinking under pressure: triage, threat models and clear write-ups.",
    questions: [
      "An alert says a service account logged in from a new country at 3am. Walk through your triage.",
      "Threat-model a login flow with OTP. What would an attacker try first?",
      "How would you detect and contain leaked cloud keys in a public repo?",
      "Explain the difference between authentication and authorisation with a real bug example.",
    ],
  },
  finance: {
    tests: "Technical finance: accounting links, valuation, modelling and a view you can defend.",
    questions: [
      "Walk me through how a ₹100 increase in depreciation flows through the three statements.",
      "Walk me through a DCF. Which assumption moves the answer most?",
      "When would you use EV/EBITDA over P/E to value a company?",
      "Pitch me one stock in two minutes: thesis, risks and what would change your mind.",
      "How would you build a monthly cash-flow forecast for a fast-growing startup?",
    ],
  },
  analytics: {
    tests: "Working with data: SQL fluency, metric sense and turning numbers into a decision.",
    questions: [
      "Write a query for the top 3 products by revenue in each city for last month.",
      "Daily orders dropped 12% yesterday. How do you find out why in the first hour?",
      "Define a north-star metric for a food-delivery app and two guardrail metrics.",
      "How would you tell if an A/B test result is real and not noise?",
      "Explain a window function and when you'd use one over a GROUP BY.",
    ],
  },
  case: {
    tests: "Structured problem solving: a clear framework, quick maths, and a recommendation.",
    questions: [
      "Estimate the market size for electric two-wheelers in India over the next five years.",
      "A quick-commerce client's profits fell 20% while orders grew. Diagnose why.",
      "Should a premium coffee chain launch in tier-2 cities? Build the case.",
      "A private equity client is looking at a regional hospital chain. What would you look at first?",
      "How many ATMs are there in Mumbai? Talk through your assumptions.",
    ],
  },
  product: {
    tests: "Product sense and execution: users, problems, prioritisation and how you'd measure success.",
    questions: [
      "Pick a product you use daily. What would you change first, and how would you know it worked?",
      "Design a feature to help first-time investors on a trading app avoid panic selling.",
      "Engagement on a feature is down 15% week over week. Walk through your investigation.",
      "You have one engineer for a quarter. How do you choose between three requests from sales?",
      "Write the one-paragraph problem statement for a feature you shipped.",
    ],
  },
  design: {
    tests: "Craft and process: how you frame problems, explore, decide and work with evidence.",
    questions: [
      "Walk us through one project: the problem, what you tried, what you threw away and why.",
      "Critique the checkout flow of an app you use. What would you fix first?",
      "Design an onboarding flow for a payments app used by first-time smartphone users.",
      "How do you decide when a design-system component should change versus a one-off?",
      "Tell us about research that changed your mind.",
    ],
  },
  sales: {
    tests: "Selling: discovery, handling objections, and knowing your numbers.",
    questions: [
      "Sell me this product in 60 seconds, then ask me three discovery questions.",
      "A prospect says your price is 30% higher than a competitor's. Respond.",
      "Walk me through your pipeline last quarter: conversion at each stage and where it leaked.",
      "How would you break into an account where nobody replies to email?",
    ],
  },
  marketing: {
    tests: "Growth judgement: channels, funnels, budgets and reading campaign data.",
    questions: [
      "You have ₹10 lakh for a month to grow sign-ups. How do you split it and why?",
      "CAC doubled while CTR stayed flat. Where do you look?",
      "Audit our homepage for SEO in five minutes. What are the first three fixes?",
      "Plan a launch campaign for a new D2C product for college students.",
    ],
  },
  people: {
    tests: "People judgement: hiring process, stakeholder management and handling hard conversations.",
    questions: [
      "A hiring manager rejects every candidate you send. What do you do?",
      "How would you cut time-to-hire for engineering roles without lowering the bar?",
      "Walk through how you'd handle an offer that a candidate is about to decline.",
      "What would you measure to know if onboarding is working?",
    ],
  },
  behavioural: {
    tests: "Fit and judgement: real stories, told with the situation, your action and the result.",
    questions: [
      "Tell me about a time you disagreed with your manager. What happened?",
      "Describe a project that failed. What would you do differently?",
      "Why this company, and why now?",
      "Tell me about the hardest trade-off you made in the last year.",
      "What will your references say you need to work on?",
    ],
  },
};

const SKILL_QUESTIONS: Record<string, string> = {
  sql: "Write a query that finds users who ordered in each of the last three months.",
  python: "In Python, how would you deduplicate a list of dicts by one key while keeping order?",
  excel: "Build a quick lookup between two sheets, then explain why INDEX/MATCH or XLOOKUP beats VLOOKUP.",
  "power bi": "How would you model a sales dashboard so filters stay fast as data grows?",
  "financial modeling": "Build a three-statement model from scratch: which schedule do you start with?",
  accounting: "What's the difference between deferred revenue and accrued revenue?",
  "dcf valuation": "What terminal growth rate would you use for an Indian consumer company, and why?",
  "a/b testing": "How long should this A/B test run, and what would make you stop it early?",
  "product analytics": "Which funnel would you build first for a new feature, and what's the drop-off you'd worry about?",
  "stakeholder management": "Tell me about a stakeholder who kept changing the brief. How did you handle it?",
  figma: "Show how you'd structure components and variants for a button set in Figma.",
  "user research": "How would you recruit and run five interviews in a week with no budget?",
  prototyping: "When is a clickable prototype the wrong tool?",
  "design systems": "How would you roll out a new colour token without breaking every screen?",
  react: "When does a React component re-render, and how would you stop needless re-renders?",
  typescript: "Explain the difference between an interface and a type alias, and when it matters.",
  "node.js": "How does the Node event loop handle a slow database call?",
  "system design": "Sketch the data model for a booking system that can't double-book a slot.",
  dsa: "Explain when you'd reach for a heap over a sorted array.",
  aws: "Pick three AWS services to host a small web app and say what each one does.",
  kubernetes: "What happens, step by step, when a pod crashes in Kubernetes?",
  "machine learning": "How do you handle a heavily imbalanced training set?",
  llms: "How would you stop an LLM feature from making up facts?",
  "prompt engineering": "Write a prompt that returns valid JSON every time. How do you test it?",
  "generative ai": "How would you choose between fine-tuning and retrieval for a support assistant?",
  pytorch: "Walk through a minimal PyTorch training loop and where bugs usually hide.",
  ga4: "How would you set up GA4 events to measure a sign-up funnel?",
  "google ads": "Your search campaign's CPA rose 40%. What do you check first?",
  "meta ads": "How do you structure Meta campaigns for testing creatives?",
  "content strategy": "How would you plan a quarter of content for a B2B fintech?",
  "crm / hubspot": "How would you set up lead scoring in a CRM?",
  "b2b sales": "Walk through a deal you closed: who decided, who blocked, how long it took.",
  "business development": "How would you find the first ten partners for a new product?",
  "business analysis": "Turn a vague request, 'we need a dashboard', into requirements.",
  powerpoint: "Turn a 20-slide analysis into one slide for a CEO.",
  prds: "What goes in a PRD, and what do you leave out?",
  "product strategy": "Where should this product be in two years, and what do you say no to?",
  "risk analysis": "How would you build an early-warning signal for loan defaults?",
  statistics: "Explain a p-value without using the word 'probability' wrong.",
  "operations management": "A warehouse's dispatch times slipped by a day. Find the bottleneck.",
  "supply chain": "How would you set safety stock for a product with seasonal demand?",
  "talent acquisition": "How do you build a sourcing pipeline for a hard-to-fill role?",
  "management consulting": "Structure a profitability case in under a minute.",
  "investment banking": "Walk me through an M&A process from mandate to close.",
  bloomberg: "Which Bloomberg functions would you use to build a comps table?",
  "fp&a": "How do you run a budget-versus-actual review that leads to decisions?",
};

// For companies not hiring here: the usual interview shape for that kind of employer.
const ARCHETYPES: { kind: "consulting" | "tech" | "bank"; names: RegExp; rounds: string[] }[] = [
  {
    kind: "consulting",
    names: /\b(bain|mckinsey|bcg|boston consulting|kearney|oliver wyman|roland berger|strategy&|accenture strategy|deloitte|ey|pwc|kpmg)\b/i,
    rounds: ["Problem-solving test", "Case interview", "Case interview with a partner", "Fit interview"],
  },
  {
    kind: "bank",
    names: /\b(goldman|jp ?morgan|morgan stanley|citi|barclays|hsbc|deutsche|kotak|ubs|nomura|jefferies|avendus)\b/i,
    rounds: ["Technical finance screen", "Valuation and modelling test", "Deal discussion", "Superday fit interview"],
  },
  {
    kind: "tech",
    names: /\b(google|microsoft|amazon|meta|facebook|apple|netflix|uber|adobe|salesforce|atlassian|linkedin|flipkart|swiggy|zomato|razorpay|phonepe|cred|meesho|zepto|paytm|ola|oracle|intuit|walmart)\b/i,
    rounds: ["Online coding assessment", "Coding interview", "System design", "Hiring manager interview"],
  },
];

// The role, when given, decides the rounds for a company we don't list.
const ROLE_ROUNDS: [RegExp, string[]][] = [
  [/invest|bank|equity|fp&a|finance|risk|credit/i, ["Technical finance screen", "Valuation and modelling test", "Hiring manager interview"]],
  [/product manager|\bpm\b|\bapm\b|product owner/i, ["Product sense round", "Product metrics and analytics", "Product execution case", "Hiring manager interview"]],
  [/design|\bux\b|\bui\b/i, ["Portfolio walkthrough", "Whiteboard design challenge", "Hiring manager interview"]],
  [/data scien|machine learning|\bml\b|\bai\b|llm/i, ["Coding round (Python)", "ML case and evaluation", "System design for ML", "Hiring manager interview"]],
  [/engineer|developer|\bsde\b|\bswe\b|software|backend|frontend|full.?stack|devops/i, ["Online coding assessment", "Coding interview", "System design", "Hiring manager interview"]],
  [/consult|strategy/i, ["Problem-solving test", "Case interview", "Case interview with a partner", "Fit interview"]],
  [/analyst|analytics|\bbi\b|data/i, ["SQL and data test", "Analytics case", "Hiring manager interview"]],
  [/market|seo|growth|brand|content/i, ["Campaign case study", "Marketing metrics round", "Hiring manager interview"]],
  [/sales|business development|account/i, ["Sales roleplay", "Pipeline and numbers round", "Hiring manager interview"]],
  [/\bhr\b|talent|recruit|people/i, ["Talent acquisition case", "People team panel", "Hiring manager interview"]],
  [/security|soc/i, ["Security scenario test", "Threat modelling round", "Hiring manager interview"]],
];

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\b(india|corporation|company|labs|lifestyle|products|institutional equities|usi|idc|capability network)\b/g, "")
    .replace(/[^a-z0-9&]+/g, " ")
    .trim();

/** Listings at a company, matched loosely ("goldman" finds "Goldman Sachs India"). */
export function listingsAt(company: string, jobs: JobListing[] = ALL_JOBS) {
  const want = normalise(company);
  if (!want) return [];
  return jobs.filter((j) => {
    const have = normalise(j.company);
    return have === want || have.startsWith(`${want} `) || want.startsWith(`${have} `) || have.split(" ")[0] === want;
  });
}

const words = (s: string) => normalise(s).split(" ").filter((w) => w.length > 2);

export interface PrepRound {
  name: string;
  kind: RoundKind;
  tests: string;
  practice: string[];
}

export interface InterviewPrep {
  company: string;
  role: string | null;
  basis: "listing" | "employer-type" | "role" | "general";
  basisNote: string;
  job: JobListing | null;
  openRoles: JobListing[];
  rounds: PrepRound[];
  skills: { skill: string; question: string }[];
}

export function buildInterviewPrep({
  company,
  role,
  job: pinned,
  jobs,
}: {
  company?: string;
  role?: string;
  job?: JobListing;
  /** The listings to look for the company in. */
  jobs?: JobListing[];
}): InterviewPrep {
  const companyName = pinned?.company ?? company?.trim() ?? "";
  const openRoles = pinned ? [pinned] : companyName ? listingsAt(companyName, jobs) : [];

  // Prefer the listing whose title best matches the role asked about.
  let job = pinned ?? null;
  if (!job && openRoles.length > 0) {
    const want = role ? words(role) : [];
    job =
      [...openRoles].sort(
        (a, b) =>
          want.filter((w) => normalise(b.title).includes(w)).length -
            want.filter((w) => normalise(a.title).includes(w)).length || jobAgeDays(a) - jobAgeDays(b),
      )[0] ?? null;
  }

  let roundNames: string[];
  let basis: InterviewPrep["basis"];
  let basisNote: string;
  if (job) {
    roundNames = [...job.hiringProcess];
    if (!roundNames.some((r) => roundKind(r) === "behavioural")) roundNames.push("Behavioural and fit");
    basis = "listing";
    basisNote = `Rounds from the ${job.company} listing for ${job.title}, as the employer describes its hiring process.`;
  } else {
    const fromRole = role ? ROLE_ROUNDS.find(([re]) => re.test(role))?.[1] : undefined;
    const archetype = companyName ? ARCHETYPES.find((a) => a.names.test(companyName)) : undefined;
    if (fromRole) {
      roundNames = fromRole;
      basis = "role";
      basisNote = `${companyName || "This company"} isn't hiring on Express Jobs right now, so these follow the usual shape of ${role} interviews.`;
    } else if (archetype) {
      roundNames = archetype.rounds;
      basis = "employer-type";
      const label = { consulting: "consulting firms", tech: "tech companies", bank: "investment banks" }[archetype.kind];
      basisNote = `${companyName} isn't hiring on Express Jobs right now, so these follow the usual shape of interviews at ${label}. Tell me the role for a closer fit.`;
    } else {
      roundNames = ["Recruiter screen", "Hiring manager interview", "Behavioural and fit"];
      basis = "general";
      basisNote = `${companyName ? `${companyName} isn't hiring on Express Jobs right now. ` : ""}Tell me the role and I can tailor the rounds.`;
    }
  }

  const rounds = roundNames.map((name, i): PrepRound => {
    const kind = roundKind(name);
    const guide = ROUND_GUIDE[kind];
    // Rotate through the bank so two rounds of the same kind don't repeat questions.
    const offset = roundNames.slice(0, i).filter((n) => roundKind(n) === kind).length * 2;
    const practice = [0, 1, 2].map((k) => guide.questions[(offset + k) % guide.questions.length]);
    return { name, kind, tests: guide.tests, practice };
  });

  const skillSource = job ? [...job.skills, ...job.preferredSkills] : [];
  const skills = [...new Set(skillSource.map((s) => s.toLowerCase()))]
    .filter((s) => SKILL_QUESTIONS[s])
    .slice(0, 5)
    .map((s) => ({ skill: skillSource.find((x) => x.toLowerCase() === s) ?? s, question: SKILL_QUESTIONS[s] }));

  return {
    company: job?.company ?? companyName,
    role: job?.title ?? role?.trim() ?? null,
    basis,
    basisNote,
    job,
    openRoles,
    rounds,
    skills,
  };
}
