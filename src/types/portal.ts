export type CategorySlug =
  | "software-cloud-security"
  | "ai-ml-data"
  | "product-design"
  | "marketing-sales-growth"
  | "consulting-ops-hr"
  | "finance-banking";

export type WorkMode = "On-site" | "Hybrid" | "Remote";

export type ExperienceBand =
  | "Intern / Fresher"
  | "0–2 yrs"
  | "2–5 yrs"
  | "5–8 yrs"
  | "8+ yrs";

export type CompanyStage =
  | "Early Startup"
  | "Growth / Unicorn"
  | "Indian Enterprise"
  | "MNC / GCC";

export type NoticePeriodPolicy =
  | "Immediate"
  | "Up to 30 days"
  | "60–90 days accepted";

export type IndiaCity =
  | "Bengaluru"
  | "Hyderabad"
  | "Mumbai"
  | "Gurugram / NCR"
  | "Pune"
  | "Chennai"
  | "Noida"
  | "Remote (India)";

export interface CategoryDefinition {
  slug: CategorySlug;
  code: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  subRoles: string[];
  topSkills: string[];
  typicalCtcLabel: string;
}

export interface JobListing {
  id: string;
  slug: string;
  title: string;
  company: string;
  companyStage: CompanyStage;
  category: CategorySlug;
  subRole: string;
  city: IndiaCity;
  workMode: WorkMode;
  experienceBand: ExperienceBand;
  minYears: number;
  maxYears: number;
  ctcMinLpa: number;
  ctcMaxLpa: number;
  compStructure: string;
  noticePeriod: NoticePeriodPolicy;
  postedDaysAgo: number;
  featured?: boolean;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  preferredSkills: string[];
  skills: string[];
  hiringProcess: string[];
  applyUrl: string;
}

export interface JobFilterParams {
  q?: string;
  category?: CategorySlug | "all";
  subRole?: string;
  city?: IndiaCity | "all";
  workMode?: WorkMode | "all";
  experience?: ExperienceBand | "all";
  companyStage?: CompanyStage | "all";
  noticePeriod?: NoticePeriodPolicy | "all";
  postedWithin?: "all" | "1" | "7" | "30";
  sort?: "relevance" | "newest" | "ctc-desc" | "ats-match";
}

export interface RoleJdTemplate {
  id: string;
  title: string;
  category: CategorySlug;
  subRole: string;
  experienceHint: string;
  ctcHint: string;
  jdText: string;
}

export interface AtsCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  impact: "High" | "Medium" | "Low";
}

export interface AtsScanResult {
  overallScore: number;
  verdict: "Strong match" | "Competitive" | "Needs tailoring" | "Low ATS fit";
  pillars: {
    keywordMatch: { score: number; max: 40; ratio: number };
    formatting: { score: number; max: 25 };
    impactQuality: { score: number; max: 20 };
    roleAlignment: { score: number; max: 15 };
  };
  matchedKeywords: string[];
  missingCriticalKeywords: string[];
  missingSecondaryKeywords: string[];
  extractedResumeSkills: string[];
  detectedSections: string[];
  missingSections: string[];
  checks: AtsCheckItem[];
  stats: {
    wordCount: number;
    estimatedPages: number;
    bulletCount: number;
    quantifiedBulletCount: number;
    actionVerbCount: number;
    detectedYearsExp: number | null;
  };
  recommendations: {
    priority: "High" | "Medium" | "Low";
    title: string;
    action: string;
  }[];
}
