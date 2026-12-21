import type { JobListing, SourceSystem } from "@/types/portal";

/** A hiring system we can read from (everything except our own sample data). */
export type AtsSystem = Exclude<SourceSystem, "sample">;

/** One row of the company registry (S0.3). */
export interface CompanyRecord {
  id: string;
  name: string;
  domain: string;
  atsSystem: AtsSystem;
  /** The company's id on that system, e.g. a Greenhouse board token. */
  boardId: string;
  careersUrl: string | null;
}

/** A job as a connector reads it, before we tidy it up (S0.5). */
export interface RawJob {
  sourceJobId: string;
  title: string;
  /** The official listing page. */
  url: string;
  /** Where to apply, when different from `url`. */
  applyUrl?: string;
  /** Main location exactly as the source wrote it. */
  location: string;
  /** Further locations the same posting covers, as written. */
  otherLocations?: string[];
  /** Country as the source gives it: a code ("IN") or a name ("India"). */
  country?: string;
  /** Work mode, when the system has a field for it. */
  workplace?: "onsite" | "hybrid" | "remote";
  /** Seniority label, when the system has one (e.g. SmartRecruiters "Entry Level"). */
  experienceLevel?: string;
  /** e.g. "Full-time", "Internship". */
  employmentType?: string;
  postedAt?: string | null;
  descriptionHtml?: string;
  departments?: string[];
  /** Structured pay text, when the system has a field for it. */
  compensationText?: string;
}

export interface ConnectorContext {
  /** Polite fetch: identifies us, rate-limits per host, times out. */
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
}

export interface Connector {
  system: AtsSystem;
  fetchBoard(company: CompanyRecord, ctx: ConnectorContext): Promise<RawJob[]>;
}

/**
 * A tidied job ready to save: `JobListing` without the fields the store owns
 * (ids, slug, dates and status).
 */
export type IngestedJob = Omit<
  JobListing,
  "id" | "slug" | "firstSeenAt" | "lastSeenAt" | "status" | "featured"
> & {
  /** Departments as the source wrote them. */
  departments?: string[];
  /** Which track rule decided `category`, for checking. */
  trackRule?: string;
  /** "pending-ai" when the rules only guessed and the AI step should decide. */
  trackSource?: TrackSource;
};

/** How a job's track was decided. The store keeps an "ai" answer on later re-saves. */
export type TrackSource = "rules" | "pending-ai" | "ai";

/** Turns a raw job into an `IngestedJob`, or null to skip it (e.g. not in India). */
export type Normaliser = (raw: RawJob, company: CompanyRecord) => IngestedJob | null;

export interface RunRecord {
  runId: string;
  companyId: string;
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  fetched: number;
  created: number;
  updated: number;
  closed: number;
  error: string | null;
}

/** Everything the run needs from the database. Supabase in production, in memory in tests. */
export interface IngestStore {
  listCompanies(): Promise<CompanyRecord[]>;
  /** Insert new jobs and refresh existing ones; every saved job gets `lastSeenAt = seenAt` and is reopened. */
  saveJobs(company: CompanyRecord, jobs: IngestedJob[], seenAt: string): Promise<{ created: number; updated: number }>;
  /** Close the company's open jobs not seen in this run (`lastSeenAt < seenAt`). */
  closeMissing(company: CompanyRecord, seenAt: string): Promise<number>;
  recordRun(run: RunRecord): Promise<void>;
}
