import type { RoleJdTemplate } from "@/types/portal";

/**
 * Canonical skill catalog with unambiguous lowercase synonym sets for Indian ATS engines
 * (Naukri, LinkedIn, Greenhouse, Workday, Lever, Darwinbox).
 *
 * Ambiguous English words (Go, Excel, Swift, CA) are handled via case-sensitive
 * context matchers in SKILL_CONTEXT_PATTERNS below to prevent false positives.
 */
export const SKILL_SYNONYMS: Record<string, string[]> = {
  // Software, Cloud & Security
  JavaScript: ["js", "javascript", "es6", "ecmascript"],
  TypeScript: ["ts", "typescript"],
  React: ["react", "reactjs", "react.js", "react 18", "react 19"],
  "Next.js": ["next.js", "nextjs", "next js"],
  "Node.js": ["node.js", "nodejs", "node js"],
  Java: ["java", "java 17", "java 21", "jdk", "jvm"],
  "Spring Boot": ["spring boot", "springboot"],
  Go: ["golang", "go lang", "go (golang)"],
  Python: ["python", "python3"],
  "React Native": ["react native", "react-native"],
  Kotlin: ["kotlin", "android kotlin"],
  Swift: ["swiftui", "ios swift", "xcode", "uikit"],
  "REST APIs": ["rest", "rest api", "rest apis", "restful"],
  GraphQL: ["graphql"],
  PostgreSQL: ["postgresql", "postgres", "psql"],
  MongoDB: ["mongodb", "mongo"],
  Redis: ["redis"],
  Kafka: ["kafka", "apache kafka"],
  "System Design": [
    "system design",
    "distributed systems",
    "microservices",
    "high level design",
    "hld",
  ],
  DSA: ["dsa", "data structures", "algorithms"],
  Git: ["git", "github", "gitlab"],
  AWS: ["aws", "amazon web services", "ec2", "s3", "eks", "lambda"],
  GCP: ["gcp", "google cloud", "google cloud platform"],
  Azure: ["azure", "microsoft azure"],
  Docker: ["docker", "containers", "containerization"],
  Kubernetes: ["kubernetes", "k8s", "helm"],
  Terraform: ["terraform", "iac", "infrastructure as code"],
  "CI/CD": ["ci/cd", "cicd", "github actions", "jenkins", "argo cd"],
  Linux: ["linux", "ubuntu", "bash", "shell scripting"],
  Cybersecurity: ["cybersecurity", "infosec", "information security"],
  "SIEM / SOC": ["siem", "soc", "splunk", "qradar", "sentinel", "incident response"],
  AppSec: ["appsec", "owasp", "owasp top 10", "burp suite", "vapt", "penetration testing"],
  "Cloud Security": ["cloud security", "iam", "cspm", "devsecops"],

  // AI, ML & Data
  LLMs: ["llm", "llms", "large language models", "openai", "gemini", "claude", "llama"],
  "Generative AI": ["genai", "gen ai", "generative ai"],
  RAG: [
    "rag",
    "retrieval augmented generation",
    "vector database",
    "pinecone",
    "pgvector",
    "faiss",
  ],
  "Prompt Engineering": [
    "prompt engineering",
    "prompt optimization",
    "evals",
    "llm evaluation",
  ],
  LangChain: ["langchain", "langgraph", "llamaindex"],
  PyTorch: ["pytorch", "torch"],
  TensorFlow: ["tensorflow", "keras"],
  "Scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
  "Machine Learning": ["machine learning", "ml", "deep learning", "nlp", "computer vision"],
  MLOps: ["mlops", "mlflow", "kubeflow", "sagemaker", "model deployment"],
  FastAPI: ["fastapi"],
  SQL: ["sql", "mysql", "t-sql", "bigquery", "snowflake"],
  "Power BI": ["power bi", "powerbi", "dax", "power query"],
  Tableau: ["tableau"],
  Excel: [
    "ms excel",
    "microsoft excel",
    "advanced excel",
    "vlookup",
    "pivot tables",
    "xlookup",
  ],
  Pandas: ["pandas", "numpy"],
  "Apache Spark": ["spark", "pyspark", "apache spark", "databricks"],
  dbt: ["dbt", "data build tool"],
  "A/B Testing": ["a/b testing", "ab testing", "experimentation", "hypothesis testing"],
  Statistics: ["statistics", "statistical analysis", "regression", "probability"],

  // Product & Design
  "Product Strategy": ["product strategy", "roadmap", "product vision", "go-to-market"],
  PRDs: ["prd", "prds", "product requirements", "user stories"],
  "Product Analytics": [
    "product analytics",
    "mixpanel",
    "amplitude",
    "clevertap",
    "funnel analysis",
  ],
  "Agile / Scrum": ["agile", "scrum", "jira", "sprint planning"],
  Figma: ["figma", "auto layout", "figjam"],
  "UI/UX Design": ["ui/ux", "ui design", "ux design", "interaction design", "wireframing"],
  "Design Systems": [
    "design systems",
    "design system",
    "component library",
    "design tokens",
  ],
  "User Research": ["user research", "ux research", "usability testing", "user interviews"],
  Prototyping: ["prototyping", "interactive prototypes"],
  Accessibility: ["accessibility", "wcag", "a11y"],
  "Product Operations": ["product operations", "product ops", "release management"],

  // Marketing, Sales & Growth
  "Google Ads": ["google ads", "sem", "ppc", "adwords", "search ads"],
  "Meta Ads": ["meta ads", "facebook ads", "instagram ads", "paid social"],
  SEO: ["seo", "search engine optimization", "ahrefs", "semrush", "technical seo"],
  "Performance Marketing": [
    "performance marketing",
    "roas",
    "cac",
    "ltv",
    "paid acquisition",
  ],
  GA4: ["ga4", "google analytics", "google tag manager", "gtm"],
  "Content Strategy": [
    "content strategy",
    "copywriting",
    "content marketing",
    "editorial calendar",
  ],
  "Social Media Marketing": [
    "social media",
    "reels",
    "youtube growth",
    "community management",
  ],
  "Influencer Marketing": [
    "influencer marketing",
    "creator partnerships",
    "brand collaborations",
    "ugc",
  ],
  "Growth Marketing": [
    "growth marketing",
    "lifecycle marketing",
    "retention",
    "whatsapp marketing",
  ],
  "B2B Sales": [
    "b2b sales",
    "enterprise sales",
    "saas sales",
    "outbound sales",
    "account executive",
  ],
  "Business Development": [
    "business development",
    "lead generation",
    "cold outreach",
    "pipeline management",
  ],
  "CRM / HubSpot": ["hubspot", "salesforce", "zoho crm", "crm"],

  // Consulting, Ops & HR
  "Management Consulting": [
    "management consulting",
    "strategy consulting",
    "case structuring",
    "mece",
  ],
  "Business Analysis": [
    "business analysis",
    "business analyst",
    "requirements gathering",
    "brd",
    "frd",
  ],
  "Stakeholder Management": [
    "stakeholder management",
    "cxo communication",
    "executive presentations",
  ],
  PowerPoint: ["powerpoint", "ppt", "pitch decks", "slide decks", "keynote"],
  "Supply Chain": [
    "supply chain",
    "inventory management",
    "demand forecasting",
    "s&op",
  ],
  "Operations Management": [
    "operations management",
    "process improvement",
    "sla",
    "fulfillment",
    "dark store",
  ],
  "Lean / Six Sigma": ["six sigma", "lean", "kaizen", "root cause analysis"],
  "SAP / ERP": ["sap", "erp", "oracle netsuite", "wms"],
  "Talent Acquisition": [
    "talent acquisition",
    "technical recruiting",
    "sourcing",
    "naukri",
    "linkedin recruiter",
  ],
  "HR Operations": [
    "hrbp",
    "hr operations",
    "employee engagement",
    "payroll",
    "darwinbox",
    "keka",
  ],

  // Finance & Banking
  "Financial Modeling": [
    "financial modeling",
    "3-statement model",
    "three statement",
    "forecasting",
  ],
  "DCF Valuation": [
    "dcf",
    "valuation",
    "comparable company",
    "comps",
    "lbo",
    "precedent transactions",
  ],
  "Investment Banking": [
    "investment banking",
    "m&a",
    "capital raising",
    "ipo",
    "pitchbook",
    "cim",
  ],
  "Equity Research": [
    "equity research",
    "stock coverage",
    "earnings model",
    "initiating coverage",
    "sebi",
  ],
  "FP&A": [
    "fp&a",
    "financial planning",
    "budgeting",
    "variance analysis",
    "p&l",
    "mis reporting",
  ],
  "Risk Analysis": [
    "risk analysis",
    "credit risk",
    "market risk",
    "var",
    "basel",
    "stress testing",
  ],
  Accounting: [
    "accounting",
    "ind as",
    "ifrs",
    "gaap",
    "balance sheet",
    "chartered accountant",
  ],
  Bloomberg: ["bloomberg", "capital iq", "cap iq", "factset", "screener"],
  "CFA / Finance Certs": ["cfa", "frm", "nism", "mba finance"],
};

/**
 * Case-sensitive contextual matchers for skills whose names collide with common English words
 * or abbreviations (Go, Excel, Swift, CA). Tested against original-case text.
 */
export const SKILL_CONTEXT_PATTERNS: Record<string, RegExp> = {
  Go: /(?:^|[^a-zA-Z0-9+#-])Go(?=$|[^a-zA-Z0-9+#-])(?!\s+(?:to|live|beyond|through|into|from|ahead|fast|further|deep|out|in|on|up|back|down|for|with|about|after|against|around|away|by|off|over|under)\b)/,
  Excel: /(?:^|[^a-zA-Z0-9+#-])Excel(?=$|[^a-zA-Z0-9+#-])(?!\s+(?:in|at|as|on|within|beyond)\b)/,
  Swift: /(?:^|[^a-zA-Z0-9+#-])Swift(?=$|[^a-zA-Z0-9+#-])(?!\s+(?:resolution|delivery|response|execution|turnaround|decision|action|transition|growth)\b)/,
  Accounting: /(?:^|[\s(/|•])CA(?=$|[\s/)|,;.])(?!\s+\d{5}\b)/,
};

export const STRONG_ACTION_VERBS = [
  "architected",
  "accelerated",
  "automated",
  "built",
  "closed",
  "consolidated",
  "created",
  "decreased",
  "delivered",
  "designed",
  "developed",
  "drove",
  "engineered",
  "established",
  "executed",
  "expanded",
  "generated",
  "grew",
  "identified",
  "implemented",
  "improved",
  "increased",
  "launched",
  "led",
  "managed",
  "migrated",
  "modeled",
  "negotiated",
  "optimized",
  "orchestrated",
  "owned",
  "piloted",
  "produced",
  "reduced",
  "redesigned",
  "refactored",
  "resolved",
  "scaled",
  "shipped",
  "spearheaded",
  "standardized",
  "structured",
  "transformed",
];

export const WEAK_PHRASES = [
  "responsible for",
  "worked on",
  "helped with",
  "assisted in",
  "duties included",
  "hardworking",
  "team player",
  "go-getter",
  "self-starter",
  "references available upon request",
  "proven track record",
  "results-driven",
  "detail-oriented",
  "fast-paced environment",
  "synergy",
  "passionate about",
];

export const ROLE_JD_TEMPLATES: RoleJdTemplate[] = [
  {
    id: "tpl-sde",
    title: "Software Engineer (Full-Stack / Backend)",
    category: "software-cloud-security",
    subRole: "Software Engineer",
    experienceHint: "1–4 yrs",
    ctcHint: "₹14–28 LPA",
    jdText: `Software Engineer — Bengaluru (Hybrid)
Build and maintain consumer web applications and API services supporting high daily traffic across India.

Responsibilities:
- Design, implement, and ship web interfaces and backend services using TypeScript, React, Next.js, and Node.js.
- Build reliable REST APIs backed by PostgreSQL and Redis with predictable p99 latency.
- Contribute to system design reviews, code reviews, CI/CD pipelines, and service observability on AWS.

Requirements:
- 1–4 years of experience in full-stack or backend software engineering.
- Solid grounding in data structures, algorithms, TypeScript, React, Node.js, PostgreSQL, and Git.
- Working experience with Docker, AWS, system design, and automated testing.
- Good to have: Kafka, Kubernetes, GraphQL.`,
  },
  {
    id: "tpl-genai",
    title: "AI / GenAI Engineer",
    category: "ai-ml-data",
    subRole: "AI / GenAI Engineer",
    experienceHint: "1–4 yrs",
    ctcHint: "₹18–38 LPA",
    jdText: `AI / GenAI Engineer — Bengaluru / Remote (India)
Develop production generative AI workflows, document retrieval pipelines, and LLM evaluation suites for enterprise products.

Responsibilities:
- Build and deploy retrieval augmented generation pipelines using Python, FastAPI, LangChain, and vector databases (pgvector or FAISS).
- Run prompt engineering benchmarks, offline LLM evaluation suites, and latency or token-cost reductions.
- Partner with ML engineers to fine-tune open-weight models in PyTorch and package services on AWS or GCP using Docker.

Requirements:
- Strong proficiency in Python, LLMs, generative AI, RAG, prompt engineering, and REST APIs.
- Hands-on experience with LangChain, FastAPI, SQL, and Git.
- Good to have: PyTorch, MLOps, Kubernetes, TypeScript.`,
  },
  {
    id: "tpl-data-analyst",
    title: "Data Analyst / Business Intelligence",
    category: "ai-ml-data",
    subRole: "Data Analyst",
    experienceHint: "0–3 yrs",
    ctcHint: "₹8–16 LPA",
    jdText: `Data Analyst — Gurugram / Bengaluru (Hybrid)
Translate product, growth, and revenue datasets into clear reporting and experiment readouts for business teams.

Responsibilities:
- Write performant SQL queries on BigQuery and PostgreSQL to measure funnel conversion, retention, and cohort LTV.
- Maintain automated Power BI and Excel reporting for weekly leadership reviews.
- Partner with product managers on a/b testing design, statistical analysis, and Python (Pandas) reporting scripts.

Requirements:
- 0–3 years of experience in data analytics or business intelligence.
- Practical command of SQL, Excel, Power BI, Python, and statistics.
- Good to have: Tableau, Pandas, a/b testing, dbt.`,
  },
  {
    id: "tpl-pm",
    title: "Product Manager (APM / PM)",
    category: "product-design",
    subRole: "Product Manager",
    experienceHint: "1–4 yrs",
    ctcHint: "₹16–32 LPA",
    jdText: `Product Manager — Bengaluru (Hybrid)
Own user onboarding, activation, and retention journeys across our mobile and web products.

Responsibilities:
- Define product strategy, quarterly roadmaps, and clear PRDs tied to measurable business outcomes.
- Diagnose funnel drop-offs using SQL and product analytics tools (Mixpanel or Amplitude) and evaluate a/b testing experiments.
- Work directly with UI/UX design, engineering, and growth teams across agile sprint cycles.

Requirements:
- 1–4 years of product management or APM experience in consumer internet, fintech, or SaaS.
- History of shipping features with measurable conversion or retention gains.
- Practical grounding in product strategy, PRDs, SQL, product analytics, a/b testing, and user research.
- Good to have: Figma, scrum, product operations.`,
  },
  {
    id: "tpl-perf-marketing",
    title: "Digital & Performance Marketer",
    category: "marketing-sales-growth",
    subRole: "Performance Marketing",
    experienceHint: "1–4 yrs",
    ctcHint: "₹7–16 LPA",
    jdText: `Performance Marketing Specialist — Mumbai / Gurugram (Hybrid)
Manage customer acquisition across Meta Ads, Google Ads, and organic SEO channels for a consumer D2C brand.

Responsibilities:
- Manage monthly paid media spend across Google Ads and Meta Ads while tracking CAC, ROAS, and checkout conversion.
- Configure GA4 attribution, funnel tracking, and landing page experimentation.
- Coordinate with creative and brand teams on ad iterations, SEO initiatives, and influencer marketing campaigns.

Requirements:
- 1–4 years of hands-on work in performance marketing, Google Ads, Meta Ads, GA4, and Excel.
- Analytical approach with documented ROAS and CAC improvements.
- Good to have: SEO, content strategy, growth marketing, HubSpot CRM.`,
  },
  {
    id: "tpl-consulting",
    title: "Management Consultant / Business Analyst",
    category: "consulting-ops-hr",
    subRole: "Management Consulting",
    experienceHint: "0–3 yrs",
    ctcHint: "₹12–24 LPA",
    jdText: `Business Analyst — Management Consulting — Gurugram / Mumbai
Support client engagements across market entry, pricing structure, and operational turnaround in India and APAC.

Responsibilities:
- Break down ambiguous commercial questions using MECE structuring, market sizing, and financial modeling in Excel.
- Gather primary and secondary research, query datasets in SQL and Excel, and prepare client PowerPoint decks.
- Coordinate stakeholder management across client working groups and internal workstreams.

Requirements:
- 0–3 years in management consulting, business analysis, or strategy and operations roles.
- Strong command of Excel, PowerPoint, business analysis, and stakeholder management.
- Good to have: SQL, financial modeling, supply chain, operations management.`,
  },
  {
    id: "tpl-ib-finance",
    title: "Financial / Investment Banking Analyst",
    category: "finance-banking",
    subRole: "Investment Banking",
    experienceHint: "0–3 yrs",
    ctcHint: "₹12–26 LPA",
    jdText: `Investment Banking & Financial Analyst — Mumbai (On-site)
Support live M&A, private equity advisory, and IPO transactions across Indian technology, consumer, and industrial sectors.

Responsibilities:
- Build 3-statement financial modeling, DCF valuation, and comparable company schedules in Excel.
- Assemble investor pitchbooks, information memoranda, and client presentations in PowerPoint using Bloomberg and Capital IQ data.
- Review Ind AS and IFRS financial statements, working capital schedules, and credit ratios.

Requirements:
- 0–3 years in investment banking, equity research, corporate finance, or FP&A (CA, CFA, or MBA Finance preferred).
- Strong grounding in financial modeling, DCF valuation, accounting, Excel, and PowerPoint.
- Good to have: Bloomberg, equity research, FP&A, risk analysis.`,
  },
];

export const SAMPLE_RESUME_TEXT = `AARAV SHARMA
Bengaluru, India | +91 98765 43210 | aarav.sharma@email.com | linkedin.com/in/aaravsharma | github.com/aaravsharma

SUMMARY
Full-Stack Software Engineer with 2.5 years of experience building React, Next.js, TypeScript, and Node.js applications for Indian fintech and SaaS products.

EXPERIENCE
Software Engineer | FinPulse Technologies, Bengaluru | Jul 2024 – Present
- Engineered merchant onboarding and UPI payout dashboards in React, TypeScript, and Next.js serving 45,000+ monthly active SMEs.
- Reduced p95 checkout API latency by 38% (from 420ms to 260ms) by refactoring PostgreSQL queries and adding Redis caching in Node.js.
- Responsible for maintaining staging deployments on AWS and GitHub Actions CI/CD workflows across sprint releases.
- Collaborated with product managers and designers to refine onboarding form flows and validation states across web screens.

Junior Software Developer | CloudKite Labs, Pune | Jun 2023 – Jun 2024
- Built 18 REST APIs in Node.js and Express backed by PostgreSQL and MongoDB with 92% automated unit test coverage.
- Migrated legacy dashboard pages to reusable React components, improving Lighthouse performance score from 61 to 93.
- Resolved 60+ production issues across on-call rotations and documented incident runbooks for the backend team.

PROJECTS
RAG Resume Assistant (Python, FastAPI, OpenAI LLMs)
- Built a document Q&A prototype using vector search and prompt evaluation across 500 sample PDFs.

SKILLS
Languages & Frameworks: TypeScript, JavaScript, React, Next.js, Node.js, Python, SQL, DSA
Databases & Cloud: PostgreSQL, Redis, MongoDB, AWS, Git, REST APIs, CI/CD

EDUCATION
B.Tech in Computer Science & Engineering — VIT Vellore | 2019 – 2023 | CGPA: 8.7/10`;
