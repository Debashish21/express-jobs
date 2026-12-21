import type {
  CityTier,
  CompanyStage,
  ExperienceBand,
  IndiaCity,
  NoticePeriodPolicy,
  WorkMode,
} from "@/types/portal";

export interface CityEntry {
  city: IndiaCity;
  tier: CityTier;
  /** Other names and nearby localities that listings use, lowercase. */
  aliases: string[];
}

/**
 * Every city a job can be filed under, metros first. A job whose India location matches none of
 * these goes under "Other cities"; India-wide remote jobs under "Remote (India)".
 */
export const INDIA_CITY_DIRECTORY: CityEntry[] = [
  { city: "Bengaluru", tier: "metro", aliases: ["bengaluru", "bangalore", "bengalooru", "whitefield", "electronic city", "bidadi", "bannikuppe", "koramangala", "hosur road"] },
  { city: "Hyderabad", tier: "metro", aliases: ["hyderabad", "secunderabad", "hitec city", "gachibowli", "telangana", "telengana"] },
  { city: "Mumbai", tier: "metro", aliases: ["mumbai", "bombay", "navi mumbai", "thane", "powai", "andheri"] },
  { city: "Gurugram / NCR", tier: "metro", aliases: ["gurugram", "gurgaon", "delhi", "new delhi", "ncr", "delhi ncr", "faridabad", "ghaziabad", "manesar"] },
  { city: "Noida", tier: "metro", aliases: ["noida", "greater noida"] },
  { city: "Pune", tier: "metro", aliases: ["pune", "hinjewadi", "pimpri", "chakan"] },
  { city: "Chennai", tier: "metro", aliases: ["chennai", "madras", "sriperumbudur", "oragadam"] },
  { city: "Kolkata", tier: "metro", aliases: ["kolkata", "calcutta"] },
  { city: "Ahmedabad", tier: "tier-2", aliases: ["ahmedabad", "gandhinagar", "sanand", "gift city"] },
  { city: "Jaipur", tier: "tier-2", aliases: ["jaipur"] },
  { city: "Kochi", tier: "tier-2", aliases: ["kochi", "cochin", "ernakulam"] },
  { city: "Thiruvananthapuram", tier: "tier-2", aliases: ["thiruvananthapuram", "trivandrum", "technopark"] },
  { city: "Coimbatore", tier: "tier-2", aliases: ["coimbatore"] },
  { city: "Indore", tier: "tier-2", aliases: ["indore"] },
  { city: "Chandigarh", tier: "tier-2", aliases: ["chandigarh", "mohali", "panchkula"] },
  { city: "Bhubaneswar", tier: "tier-2", aliases: ["bhubaneswar", "bhubaneshwar"] },
  { city: "Nagpur", tier: "tier-2", aliases: ["nagpur"] },
  { city: "Lucknow", tier: "tier-2", aliases: ["lucknow"] },
  { city: "Vadodara", tier: "tier-2", aliases: ["vadodara", "baroda"] },
  { city: "Mysuru", tier: "tier-2", aliases: ["mysuru", "mysore"] },
  { city: "Visakhapatnam", tier: "tier-2", aliases: ["visakhapatnam", "vizag"] },
  { city: "Nashik", tier: "tier-3", aliases: ["nashik", "nasik"] },
  { city: "Goa", tier: "tier-3", aliases: ["goa", "panaji", "verna"] },
  { city: "Mangaluru", tier: "tier-3", aliases: ["mangaluru", "mangalore"] },
  { city: "Surat", tier: "tier-3", aliases: ["surat"] },
  { city: "Hosur", tier: "tier-3", aliases: ["hosur"] },
  { city: "Other cities", tier: "other", aliases: [] },
  { city: "Remote (India)", tier: "remote", aliases: [] },
];

export const INDIA_CITIES: IndiaCity[] = INDIA_CITY_DIRECTORY.map((c) => c.city);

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
