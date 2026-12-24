import type { JobListing, SalaryInfo, SourceSystem } from "@/types/portal";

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
  /** Years of experience as written, when the system has a field for it (Keka: "2 - 4 Years", "3-5", "Fresher"). */
  experience?: string;
  /** e.g. "Full-time", "Internship". */
  employmentType?: string;
  postedAt?: string | null;
  descriptionHtml?: string;
  departments?: string[];
  /** Structured pay text, when the system has a field for it. */
  compensationText?: string;
  /** Pay the company entered in the system's own fields, already in lakh a year. */
  salary?: SalaryInfo;
}

export interface ConnectorContext {
  /** Polite fetch: identifies us, rate-limits per host, times out. */
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Today, for the weekly refresh of saved details. Defaults to the real date. */
  now?: () => Date;
  /** Report a board that was read, but not in full. Saved with the run and shown in the quality report. */
  note?: (message: string) => void;
}

/** What we saved for a job last time: lets a connector skip fetching details that haven't changed. */
export interface KnownJob {
  postedAt: string | null;
  url: string;
  applyUrl: string | null;
  descriptionHtml: string | null;
  /** All its locations as written, joined with "; ". */
  location?: string | null;
}

export interface Connector {
  system: AtsSystem;
  /** `known`: the company's saved jobs by source id, when the store provides them. */
  fetchBoard(company: CompanyRecord, ctx: ConnectorContext, known?: ReadonlyMap<string, KnownJob>): Promise<RawJob[]>;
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
  /** Seen again with nothing changed: marked as seen, not rewritten. */
  unchanged: number;
  closed: number;
  error: string | null;
  /** Time spent fetching the board and saving it. */
  fetchMs: number;
  saveMs: number;
}

/** Everything the run needs from the database. Supabase in production, in memory in tests. */
export interface IngestStore {
  listCompanies(): Promise<CompanyRecord[]>;
  /** The company's saved jobs, for connectors that can skip unchanged details. Optional. */
  knownJobs?(company: CompanyRecord): Promise<ReadonlyMap<string, KnownJob>>;
  /**
   * Insert new jobs and refresh existing ones; every saved job gets `lastSeenAt = seenAt` and is reopened.
   * Jobs whose content hasn't changed may only be marked as seen (`unchanged`).
   */
  saveJobs(
    company: CompanyRecord,
    jobs: IngestedJob[],
    seenAt: string,
  ): Promise<{ created: number; updated: number; unchanged?: number }>;
  /** Close the company's open jobs not seen in this run (`lastSeenAt < seenAt`). */
  closeMissing(company: CompanyRecord, seenAt: string): Promise<number>;
  /** How many of the company's jobs are open now, before this run saves anything. */
  countOpen?(company: CompanyRecord): Promise<number>;
  recordRun(run: RunRecord): Promise<void>;
}
