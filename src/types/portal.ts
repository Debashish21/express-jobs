export type CategorySlug =
  | "software-cloud-security"
  | "ai-ml-data"
  | "product-design"
  | "marketing-sales-growth"
  | "consulting-ops-hr"
  | "finance-banking"
  /** Real jobs outside our six tracks (hardware, plant, legal…). Searchable, but not a track of its own. */
  | "other";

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

/** Metros, then the main tier-2 hiring cities; see INDIA_CITY_DIRECTORY for tiers and other names. */
export type IndiaCity =
  | "Bengaluru"
  | "Hyderabad"
  | "Mumbai"
  | "Gurugram / NCR"
  | "Pune"
  | "Chennai"
  | "Noida"
  | "Kolkata"
  | "Ahmedabad"
  | "Jaipur"
  | "Kochi"
  | "Thiruvananthapuram"
  | "Coimbatore"
  | "Indore"
  | "Chandigarh"
  | "Bhubaneswar"
  | "Nagpur"
  | "Lucknow"
  | "Vadodara"
  | "Mysuru"
  | "Visakhapatnam"
  | "Nashik"
  | "Goa"
  | "Mangaluru"
  | "Surat"
  | "Hosur"
  | "Other cities"
  | "Remote (India)";

export type CityTier = "metro" | "tier-2" | "tier-3" | "other" | "remote";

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

/** Where a value came from. "stated" = the company wrote it in the listing; "estimate" = our labelled estimate. */
export type ValueLabel = "stated" | "estimate";

export interface SalaryInfo {
  minLpa: number;
  maxLpa: number;
  /** e.g. "Fixed + ESOPs". Only when the listing says so. */
  structure?: string;
  label: ValueLabel;
  /** The words in the listing we read it from, shown on hover. */
  evidence?: string;
}

export interface NoticeInfo {
  policy: NoticePeriodPolicy;
  label: ValueLabel;
  evidence?: string;
}

export type SourceSystem =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "smartrecruiters"
  | "keka"
  | "zoho-recruit"
  | "workday"
  | "darwinbox"
  | "kula"
  | "careers-page"
  | "sample";

export interface JobSource {
  system: SourceSystem;
  /** The company's board id on that system (e.g. Greenhouse board token). */
  boardId: string;
  /** The job's id on that system; with system + boardId it identifies the job. */
  sourceJobId: string;
  /** The official listing page. */
  url: string;
  companyDomain: string;
}

export type JobStatus = "open" | "closed";

export interface JobListing {
  id: string;
  slug: string;
  title: string;
  company: string;
  /** Null when we don't know it (most real listings). */
  companyStage: CompanyStage | null;
  category: CategorySlug;
  subRole: string;
  city: IndiaCity;
  workMode: WorkMode;
  /** Null = the listing states no years and the title gives no clear level. Never guessed. */
  experienceBand: ExperienceBand | null;
  minYears: number | null;
  /** Null when open-ended ("5+ years") or not stated. */
  maxYears: number | null;
  /** Null = the listing doesn't state it. Never guessed. */
  salary: SalaryInfo | null;
  notice: NoticeInfo | null;
  /** ISO date the company says it posted the job, when the source gives one. */
  postedAt: string | null;
  /** ISO timestamps from our own checks. */
  firstSeenAt: string;
  lastSeenAt: string;
  status: JobStatus;
  /** When our run found the job gone from the company's board; its page stays up 7 days after. */
  closedAt?: string | null;
  /** A closed job put up again under a new number and date (see `repostFinder`). Set where jobs are read. */
  repost?: boolean;
  /** Identical listings the company has open, this one included; unset when it's the only one. */
  openings?: number;
  /** When the oldest of those listings went up. */
  openSince?: string;
  /** The main listing, when this one is a copy of it. Lists leave copies out. */
  duplicateOf?: string;
  /** When the server read this job, for "live today" before the visitor's clock is known. */
  readAt?: string;
  source: JobSource;
  /** The location exactly as the source wrote it. */
  rawLocation?: string;
  /** Full description from the source: stored for matching, not shown in full. */
  descriptionHtml?: string;
  featured?: boolean;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  preferredSkills: string[];
  skills: string[];
  hiringProcess: string[];
  applyUrl: string;
  /**
   * True on the slim copy the job lists send to the browser: responsibilities, requirements and
   * hiring process are left empty there and fetched from /api/jobs/[slug] when the job is opened.
   */
  listOnly?: boolean;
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
