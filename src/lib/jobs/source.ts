import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { ALL_JOBS } from "@/data/jobs";
import type { CategorySlug, JobListing } from "@/types/portal";

/**
 * Where the job pages get their jobs. The 60 sample jobs by default; the real jobs in Supabase when
 * JOBS_SOURCE=live. A first slice of S0.8, so the daily run's output can be checked on the real pages:
 * only /jobs, the track pages and the job pages read from here so far (home, search and saved jobs
 * still use the samples). Server components only.
 */
export const LIVE = process.env.JOBS_SOURCE === "live";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request.

/** Everything a list needs. The description is left out: it's ~5 KB a job and only the job page shows it. */
const LIST_COLUMNS =
  "id, slug, title, company, company_stage, category, sub_role, city, raw_location, work_mode, experience_band, " +
  "min_years, max_years, salary, notice, posted_at, first_seen_at, last_seen_at, status, source_system, board_id, " +
  "source_job_id, source_url, company_domain, summary, responsibilities, requirements, preferred_skills, skills, " +
  "hiring_process, apply_url";

type JobRow = Record<string, unknown>;

function readClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("JOBS_SOURCE=live needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  // The publishable key: row-level security lets it read open jobs only.
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function rowToListing(r: JobRow): JobListing {
  const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    company: String(r.company),
    companyStage: (r.company_stage as JobListing["companyStage"]) ?? null,
    category: r.category as CategorySlug,
    subRole: String(r.sub_role ?? ""),
    city: r.city as JobListing["city"],
    workMode: r.work_mode as JobListing["workMode"],
    experienceBand: (r.experience_band as JobListing["experienceBand"]) ?? null,
    minYears: (r.min_years as number | null) ?? null,
    maxYears: (r.max_years as number | null) ?? null,
    salary: (r.salary as JobListing["salary"]) ?? null,
    notice: (r.notice as JobListing["notice"]) ?? null,
    postedAt: (r.posted_at as string | null) ?? null,
    firstSeenAt: String(r.first_seen_at),
    lastSeenAt: String(r.last_seen_at),
    status: r.status as JobListing["status"],
    source: {
      system: r.source_system as JobListing["source"]["system"],
      boardId: String(r.board_id),
      sourceJobId: String(r.source_job_id),
      url: String(r.source_url),
      companyDomain: String(r.company_domain ?? ""),
    },
    rawLocation: (r.raw_location as string | null) ?? undefined,
    descriptionHtml: (r.description_html as string | null) ?? undefined,
    summary: String(r.summary ?? ""),
    responsibilities: list(r.responsibilities),
    requirements: list(r.requirements),
    preferredSkills: list(r.preferred_skills),
    skills: list(r.skills),
    hiringProcess: list(r.hiring_process),
    applyUrl: String(r.apply_url ?? r.source_url),
  };
}

/** Every open job, newest first. Read once per request. */
export const listJobs = cache(async (): Promise<JobListing[]> => {
  if (!LIVE) return ALL_JOBS;
  const db = readClient();
  const out: JobListing[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("jobs")
      .select(LIST_COLUMNS)
      .eq("status", "open")
      .order("first_seen_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Reading jobs: ${error.message}`);
    const rows = (data ?? []) as unknown as JobRow[];
    out.push(...rows.map(rowToListing));
    if (rows.length < PAGE) return out;
  }
});

export async function jobsByCategory(category: CategorySlug): Promise<JobListing[]> {
  return (await listJobs()).filter((j) => j.category === category);
}

/** One open job with its description, for the job page. */
export const jobBySlug = cache(async (slug: string): Promise<JobListing | undefined> => {
  if (!LIVE) return ALL_JOBS.find((j) => j.slug === slug);
  const { data, error } = await readClient()
    .from("jobs")
    .select(`${LIST_COLUMNS}, description_html`)
    .eq("status", "open")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Reading job ${slug}: ${error.message}`);
  return data ? rowToListing(data as unknown as JobRow) : undefined;
});
