import type { CategoryDefinition, CategorySlug } from "@/types/portal";

export const CATEGORIES: CategoryDefinition[] = [
  {
    slug: "software-cloud-security",
    code: "ENG",
    name: "Software, Cloud & Security",
    shortName: "Software & Cloud",
    tagline: "Web, mobile, backend services, cloud infrastructure, and AppSec.",
    description:
      "Full-stack, backend, mobile, DevOps/SRE, and security engineering positions at Indian product companies, unicorns, and global engineering centres.",
    subRoles: [
      "Software Engineer",
      "Frontend / Full-Stack",
      "Backend / Mobile",
      "Cloud / DevOps",
      "Cybersecurity Analyst",
    ],
    topSkills: [
      "TypeScript",
      "React",
      "Node.js",
      "Java",
      "Go",
      "AWS",
      "Kubernetes",
      "System Design",
      "AppSec",
    ],
    typicalCtcLabel: "₹6–48 LPA",
  },
  {
    slug: "ai-ml-data",
    code: "AI / DATA",
    name: "AI, ML & Data",
    shortName: "AI, ML & Data",
    tagline: "Applied GenAI, ML ranking, prompt evaluation, and business intelligence.",
    description:
      "Applied LLM engineering, retrieval pipelines, neural ranking, SQL/Python analytics, and Power BI reporting roles across Bengaluru, Hyderabad, and NCR.",
    subRoles: [
      "AI / GenAI Engineer",
      "ML Engineer",
      "Prompt / AI App Dev",
      "Data Analyst",
      "BI / Analytics",
    ],
    topSkills: [
      "Python",
      "LLMs",
      "RAG",
      "PyTorch",
      "SQL",
      "Power BI",
      "Excel",
      "LangChain",
      "Apache Spark",
    ],
    typicalCtcLabel: "₹7–55 LPA",
  },
  {
    slug: "product-design",
    code: "PROD",
    name: "Product & Design",
    shortName: "Product & Design",
    tagline: "APM/PM tracks, mobile and SaaS design, design systems, and research.",
    description:
      "Product management, UI/UX design, design systems, user research, and product operations roles in Indian fintech, commerce, and B2B software.",
    subRoles: [
      "Product Manager",
      "UI/UX Designer",
      "Product Designer",
      "UX Researcher",
      "Product Operations",
    ],
    topSkills: [
      "Product Strategy",
      "PRDs",
      "SQL",
      "A/B Testing",
      "Figma",
      "Design Systems",
      "User Research",
      "Product Analytics",
    ],
    typicalCtcLabel: "₹8–52 LPA",
  },
  {
    slug: "marketing-sales-growth",
    code: "GTM",
    name: "Marketing, Sales & Growth",
    shortName: "Marketing & Sales",
    tagline: "Paid acquisition, technical SEO, creator partnerships, and SaaS sales.",
    description:
      "Performance marketing, organic search, creator campaigns, lifecycle retention, and B2B/inside sales positions across D2C and SaaS companies.",
    subRoles: [
      "Performance Marketing",
      "SEO & Content Strategy",
      "Influencer / Creator",
      "Sales & Business Dev",
      "Growth Marketing",
    ],
    topSkills: [
      "Google Ads",
      "Meta Ads",
      "SEO",
      "GA4",
      "Content Strategy",
      "CRM / HubSpot",
      "B2B Sales",
      "Influencer Marketing",
    ],
    typicalCtcLabel: "₹5–30 LPA",
  },
  {
    slug: "consulting-ops-hr",
    code: "OPS",
    name: "Consulting, Ops & HR",
    shortName: "Consulting & Ops",
    tagline: "Strategy consulting, business analysis, logistics, and talent teams.",
    description:
      "Management consulting, business analysis, rotational management trainee tracks, supply-chain planning, quick-commerce operations, and technical recruiting.",
    subRoles: [
      "Management Consulting",
      "Business Analyst",
      "Management Trainee",
      "Supply Chain & Ops",
      "HR / Talent Acquisition",
    ],
    topSkills: [
      "Management Consulting",
      "Business Analysis",
      "Excel",
      "SQL",
      "Supply Chain",
      "Operations Management",
      "Stakeholder Management",
      "Talent Acquisition",
    ],
    typicalCtcLabel: "₹6–28 LPA",
  },
  {
    slug: "finance-banking",
    code: "FIN",
    name: "Finance & Banking",
    shortName: "Finance & Banking",
    tagline: "Investment banking, equity coverage, corporate FP&A, and risk desks.",
    description:
      "M&A and capital markets analyst desks, institutional equity research, startup business finance, and credit/market risk teams in Mumbai, NCR, and Bengaluru.",
    subRoles: [
      "Financial Analyst",
      "Investment Banking",
      "Equity Research",
      "FP&A",
      "Risk Analyst",
    ],
    topSkills: [
      "Financial Modeling",
      "DCF Valuation",
      "Excel",
      "Accounting",
      "Equity Research",
      "FP&A",
      "Bloomberg",
      "Risk Analysis",
    ],
    typicalCtcLabel: "₹7–28 LPA",
  },
];

/**
 * Real jobs outside the six tracks (hardware, plant, legal…). Kept searchable and counted, but not
 * listed as a track in navigation (CATEGORIES stays the six we market).
 */
export const OTHER_CATEGORY: CategoryDefinition = {
  slug: "other",
  code: "OTH",
  name: "Other roles",
  shortName: "Other",
  tagline: "Hardware, manufacturing, legal and other roles outside our six tracks.",
  description:
    "Roles at the companies we track that fall outside our six career tracks, such as hardware and electronics engineering, plant and manufacturing, and legal.",
  subRoles: ["Hardware & Electronics", "Manufacturing & Quality", "Legal", "Other"],
  topSkills: [],
  typicalCtcLabel: "Varies",
};

export const CATEGORY_MAP: Record<CategorySlug, CategoryDefinition> =
  [...CATEGORIES, OTHER_CATEGORY].reduce(
    (acc, category) => {
      acc[category.slug] = category;
      return acc;
    },
    {} as Record<CategorySlug, CategoryDefinition>,
  );

export function isCategorySlug(value: string): value is CategorySlug {
  return value in CATEGORY_MAP;
}
