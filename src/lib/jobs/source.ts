import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { ALL_JOBS } from "@/data/jobs";
import type { CategorySlug, JobListing } from "@/types/portal";
import { repostFinder, type ClosedJob } from "@/lib/freshness";
import { groupCopies, type CopyRow, type Listed } from "@/lib/jobs/copies";
import { CLOSED_PAGE_DAYS } from "@/lib/liveness";

/**
 * Where the job pages get their jobs. The 60 sample jobs by default; the real jobs in Supabase when
 * JOBS_SOURCE=live. The home page, menu, /jobs, track pages, job pages and saved jobs read from here;
 * the resume check, interview prep and the MCP server still use the samples (S0.8, S0.11). Server only.
 */
export const LIVE = process.env.JOBS_SOURCE === "live";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request.

/**
 * What a job list needs to show, filter, search and rank jobs in the browser. The details (duties,
 * requirements, hiring process, description) are most of the weight and only an opened job shows
 * them, so they're read per job: on the job page, or from /api/jobs/[slug] for the quick view.
 */
const LIST_COLUMNS =
  "id, slug, title, company, company_stage, category, sub_role, city, work_mode, experience_band, " +
  "min_years, max_years, salary, notice, posted_at, first_seen_at, last_seen_at, status, source_system, board_id, " +
  "source_job_id, source_url, company_domain, summary, preferred_skills, skills, apply_url, duplicate_of";
const DETAIL_COLUMNS = `${LIST_COLUMNS}, closed_at, raw_location, responsibilities, requirements, hiring_process, description_html`;

type JobRow = Record<string, unknown>;

function readClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("JOBS_SOURCE=live needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  // The publishable key: row-level security lets it read open jobs, and jobs closed in the last 7 days.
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
    closedAt: (r.closed_at as string | null) ?? null,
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
    ...(r.duplicate_of ? { duplicateOf: String(r.duplicate_of) } : {}),
  };
}

/** The slim copy of a job that lists carry (see `listOnly`). */
export function toListItem(job: JobListing): JobListing {
  return {
    ...job,
    rawLocation: undefined,
    descriptionHtml: undefined,
    responsibilities: [],
    requirements: [],
    hiringProcess: [],
    listOnly: true,
  };
}

/**
 * Marks jobs that replaced one closed in the last 7 days, as far back as visitors may read. Read once
 * per request. If that read fails, every job counts as a possible repost: no stamp beats a wrong one.
 */
const markFreshness = cache(async (): Promise<(job: JobListing) => JobListing> => {
  const readAt = new Date().toISOString();
  let isRepost: (job: JobListing) => boolean;
  try {
    const db = readClient();
    const closed: ClosedJob[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("jobs")
        .select("company, title, city, posted_at, first_seen_at, closed_at")
        .eq("status", "closed")
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`Reading closed jobs: ${error.message}`);
      closed.push(
        ...data.map((r) => ({
          company: r.company,
          title: r.title,
          city: r.city,
          postedAt: r.posted_at,
          firstSeenAt: r.first_seen_at,
          closedAt: r.closed_at,
        })),
      );
      if (data.length < PAGE) break;
    }
    isRepost = repostFinder(closed);
  } catch (e) {
    console.error(e);
    isRepost = () => true;
  }
  return (job) => ({ ...job, readAt, ...(isRepost(job) && { repost: true }) });
});

const copyRow = (r: JobRow): CopyRow => ({
  id: String(r.id),
  duplicateOf: (r.duplicate_of as string | null) ?? null,
  postedAt: (r.posted_at as string | null) ?? null,
  firstSeenAt: String(r.first_seen_at),
});

/** Adds the number of openings, when the company lists the same job more than once. */
const withCopies = (job: JobListing, listed: Listed | undefined): JobListing =>
  listed && listed.openings > 1 ? { ...job, openings: listed.openings, openSince: listed.openSince } : job;

/** Every open job once (see `groupCopies`), newest first, slim (see `toListItem`). Read once per request. */
export const listJobs = cache(async (): Promise<JobListing[]> => {
  if (!LIVE) return ALL_JOBS.map(toListItem);
  const marking = markFreshness();
  const db = readClient();
  const all: JobRow[] = [];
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
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  const shown = groupCopies(all.map(copyRow));
  return all
    .filter((r) => shown.has(String(r.id)))
    .map((r) => withCopies(toListItem(rowToListing(r)), shown.get(String(r.id))))
    .map(await marking);
});

export async function jobsByCategory(category: CategorySlug): Promise<JobListing[]> {
  return (await listJobs()).filter((j) => j.category === category);
}

export interface SiteCounts {
  open: number;
  byTrack: Partial<Record<CategorySlug, number>>;
}

function countTracks(categories: CategorySlug[]): SiteCounts {
  const byTrack: SiteCounts["byTrack"] = {};
  for (const c of categories) byTrack[c] = (byTrack[c] ?? 0) + 1;
  return { open: categories.length, byTrack };
}

const liveCounts = unstable_cache(
  async (): Promise<SiteCounts> => {
    const db = readClient();
    const all: JobRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db.from("jobs").select("id, category, duplicate_of, posted_at, first_seen_at").eq("status", "open").order("id").range(from, from + PAGE - 1);
      if (error) throw new Error(`Counting jobs: ${error.message}`);
      all.push(...data);
      if (data.length < PAGE) break;
    }
    const shown = groupCopies(all.map(copyRow));
    return countTracks(all.filter((r) => shown.has(String(r.id))).map((r) => r.category as CategorySlug));
  },
  ["site-counts"],
  { revalidate: 300 },
);

/**
 * How many roles are open, for the menu on every page. Null when the database can't be reached: the
 * menu then leaves the numbers out, so pages that need no jobs keep working.
 */
export async function siteCounts(): Promise<SiteCounts | null> {
  if (!LIVE) return countTracks(ALL_JOBS.map((j) => j.category));
  try {
    return await liveCounts();
  } catch (e) {
    console.error(e);
    return null;
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ID_BATCH = 100; // Ids go in the request's URL, so keep each one short.

/**
 * The jobs with these ids, slim, in no set order: open ones, and ones that closed in the last 7 days.
 * Any other id is left out, including the sample jobs' ids when the site is on real jobs.
 */
export async function jobsByIds(ids: string[]): Promise<JobListing[]> {
  if (!LIVE) return ALL_JOBS.filter((j) => ids.includes(j.id)).map(toListItem);
  const real = ids.filter((id) => UUID.test(id));
  if (real.length === 0) return [];
  const db = readClient();
  const since = new Date(Date.now() - CLOSED_PAGE_DAYS * 86_400_000).toISOString();
  const batches: string[][] = [];
  for (let i = 0; i < real.length; i += ID_BATCH) batches.push(real.slice(i, i + ID_BATCH));
  const pages = await Promise.all(
    batches.map(async (batch) => {
      const { data, error } = await db
        .from("jobs")
        .select(`${LIST_COLUMNS}, closed_at`)
        .in("id", batch)
        .or(`status.eq.open,closed_at.gt.${since}`);
      if (error) throw new Error(`Reading saved jobs: ${error.message}`);
      return (data ?? []) as unknown as JobRow[];
    }),
  );
  return pages.flat().map((r) => toListItem(rowToListing(r)));
}

/** The open listings this one shares a job with, itself included. */
async function copiesOf(job: JobListing): Promise<Listed | undefined> {
  const main = job.duplicateOf ?? job.id;
  const { data, error } = await readClient()
    .from("jobs")
    .select("id, duplicate_of, posted_at, first_seen_at")
    .eq("status", "open")
    .or(`id.eq.${main},duplicate_of.eq.${main}`);
  if (error) throw new Error(`Reading copies of ${job.slug}: ${error.message}`);
  // All of them count as one group, even if the main listing has just closed.
  return groupCopies(data.map((r) => ({ ...copyRow(r), duplicateOf: r.id === data[0].id ? null : data[0].id }))).get(data[0]?.id);
}

/**
 * One job in full, with its description, for the job page and the quick view: an open job, or one that
 * closed in the last 7 days (its page says so and has no apply button). Older closed jobs are not found.
 */
export const jobBySlug = cache(async (slug: string): Promise<JobListing | undefined> => {
  if (!LIVE) return ALL_JOBS.find((j) => j.slug === slug);
  const since = new Date(Date.now() - CLOSED_PAGE_DAYS * 86_400_000).toISOString();
  const marking = markFreshness();
  const { data, error } = await readClient()
    .from("jobs")
    .select(DETAIL_COLUMNS)
    .eq("slug", slug)
    .or(`status.eq.open,closed_at.gt.${since}`)
    .maybeSingle();
  if (error) throw new Error(`Reading job ${slug}: ${error.message}`);
  if (!data) return undefined;
  const job = rowToListing(data as unknown as JobRow);
  return (await marking)(job.status === "open" ? withCopies(job, await copiesOf(job)) : job);
});
