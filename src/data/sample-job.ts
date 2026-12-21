import type {
  CategorySlug,
  CompanyStage,
  ExperienceBand,
  IndiaCity,
  JobListing,
  NoticePeriodPolicy,
  WorkMode,
} from "@/types/portal";

/**
 * The shape of the 60 hand-written sample listings. Real jobs come from hiring systems
 * as `JobListing`; this exists only until the sample data is removed (plan card E1).
 */
export interface SampleJob {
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

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sample listings are dated relative to `now`, so they stay as fresh as they were written. */
export function sampleToListing(job: SampleJob, now: Date = new Date()): JobListing {
  const {
    ctcMinLpa,
    ctcMaxLpa,
    compStructure,
    noticePeriod,
    postedDaysAgo,
    ...rest
  } = job;
  const postedAt = new Date(now.getTime() - postedDaysAgo * DAY_MS).toISOString();
  let domain = "";
  try {
    domain = new URL(job.applyUrl).hostname.replace(/^www\./, "");
  } catch {
    // Leave blank: a bad sample URL is caught by the dataset check.
  }
  return {
    ...rest,
    salary: { minLpa: ctcMinLpa, maxLpa: ctcMaxLpa, structure: compStructure, label: "stated" },
    notice: { policy: noticePeriod, label: "stated" },
    postedAt,
    firstSeenAt: postedAt,
    lastSeenAt: now.toISOString(),
    status: "open",
    source: { system: "sample", boardId: "sample", sourceJobId: job.id, url: job.applyUrl, companyDomain: domain },
  };
}
