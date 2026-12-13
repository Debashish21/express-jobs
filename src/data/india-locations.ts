import type {
  CompanyStage,
  ExperienceBand,
  IndiaCity,
  NoticePeriodPolicy,
  WorkMode,
} from "@/types/portal";

export const INDIA_CITIES: IndiaCity[] = [
  "Bengaluru",
  "Hyderabad",
  "Mumbai",
  "Gurugram / NCR",
  "Pune",
  "Chennai",
  "Noida",
  "Remote (India)",
];

export const WORK_MODES: WorkMode[] = ["On-site", "Hybrid", "Remote"];

export const EXPERIENCE_BANDS: ExperienceBand[] = [
  "Intern / Fresher",
  "0–2 yrs",
  "2–5 yrs",
  "5–8 yrs",
  "8+ yrs",
];

export const COMPANY_STAGES: CompanyStage[] = [
  "Early Startup",
  "Growth / Unicorn",
  "Indian Enterprise",
  "MNC / GCC",
];

export const NOTICE_PERIOD_POLICIES: NoticePeriodPolicy[] = [
  "Immediate",
  "Up to 30 days",
  "60–90 days accepted",
];

export const POSTED_WITHIN_OPTIONS = [
  { value: "all", label: "Any time" },
  { value: "1", label: "Last 24 hours" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
] as const;

export const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest first" },
  { value: "ctc-desc", label: "Highest salary" },
  { value: "ats-match", label: "Best resume match" },
] as const;
