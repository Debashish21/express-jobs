import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KnownAnswer, PendingTrackJob, TrackStore } from "@/lib/ingest/ai-pass";
import type { DedupeJob, DedupeStore } from "@/lib/ingest/dedupe";
import type { CategorySlug } from "@/types/portal";
import { jobSlug } from "@/lib/ingest/slug";
import type { AtsSystem, CompanyRecord, IngestStore, IngestedJob, KnownJob, RunRecord, TrackSource } from "@/lib/ingest/types";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request.
const CHUNK = 200; // Rows per write request.
const TOUCH_CHUNK = 100; // Ids per "seen today" update; they go in the URL, so keep it short.

/** Systems whose connector can reuse saved details (see `KnownJob`). Only these read the descriptions back. */
const REUSES_DETAILS: AtsSystem[] = ["smartrecruiters", "workday"];

export interface ExistingJob {
  id: string;
  source_job_id: string;
  slug: string;
  first_seen_at: string;
  category: string;
  sub_role: string;
  track_source: TrackSource;
  /** Null for rows saved before fingerprints existed. */
  content_hash: string | null;
  track_hash: string | null;
  posted_at: string | null;
  source_url: string;
  apply_url: string | null;
  /** Only read for systems in `REUSES_DETAILS`. */
  description_html?: string | null;
  raw_location?: string | null;
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

export function jobToRow(company: CompanyRecord, job: IngestedJob) {
  return {
    company_id: company.id,
    source_system: job.source.system,
    board_id: job.source.boardId,
    source_job_id: job.source.sourceJobId,
    source_url: job.source.url,
    company_domain: job.source.companyDomain,
    title: job.title,
    company: job.company,
    company_stage: job.companyStage,
    category: job.category,
    sub_role: job.subRole,
    city: job.city,
    raw_location: job.rawLocation ?? null,
    work_mode: job.workMode,
    experience_band: job.experienceBand,
    min_years: job.minYears,
    max_years: job.maxYears,
    salary: job.salary,
    notice: job.notice,
    posted_at: job.postedAt,
    apply_url: job.applyUrl,
    summary: job.summary,
    responsibilities: job.responsibilities,
    requirements: job.requirements,
    preferred_skills: job.preferredSkills,
    skills: job.skills,
    hiring_process: job.hiringProcess,
    description_html: job.descriptionHtml ?? null,
    departments: job.departments ?? [],
    track_rule: job.trackRule ?? null,
    track_source: job.trackSource ?? "rules",
  };
}

const fingerprint = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("base64url").slice(0, 22);

/** A fingerprint of everything the source told us about a job (as tidied by the normaliser). */
export function contentHash(row: ReturnType<typeof jobToRow>): string {
  return fingerprint(row);
}

/** A fingerprint of what the AI step reads to pick a track. */
export function trackHash(row: Pick<ReturnType<typeof jobToRow>, "title" | "departments" | "description_html">): string {
  return fingerprint([row.title, row.departments, row.description_html]);
}

/**
 * The row saved for a job: new, or refreshing one we already have whose content changed.
 *
 * The AI's answer is kept while what it read (title, departments, description) is unchanged. When
 * those change, the rules decide again and an unclear job goes back to the AI. Rows saved before
 * fingerprints existed count as unchanged, so the first run with fingerprints keeps every answer.
 */
export function savedRow(company: CompanyRecord, job: IngestedJob, before: ExistingJob | undefined, seenAt: string) {
  const row = jobToRow(company, job);
  const content_hash = contentHash(row);
  const track_hash = trackHash(row);
  const unchangedForTrack = before?.track_hash == null || before.track_hash === track_hash;
  const keepAi =
    before?.track_source === "ai" && unchangedForTrack
      ? { category: before.category, sub_role: before.sub_role, track_source: "ai" as const }
      : {};
  return {
    ...row,
    ...keepAi,
    content_hash,
    track_hash,
    // Set once and kept: the job's address on our site and when we first saw it.
    slug: before?.slug ?? jobSlug(job.title, job.company, `${job.source.system}:${job.source.boardId}:${job.source.sourceJobId}`),
    first_seen_at: before?.first_seen_at ?? seenAt,
    last_seen_at: seenAt,
    status: "open",
    closed_at: null,
    updated_at: seenAt,
  };
}

/**
 * Splits a company's fresh jobs into rows to write in full (new or changed) and ids that only need
 * marking as seen today (same fingerprint as the saved copy).
 */
export function planSave(company: CompanyRecord, jobs: IngestedJob[], existing: ReadonlyMap<string, ExistingJob>, seenAt: string) {
  // The same job twice in one feed: keep the last copy.
  const unique = new Map(jobs.map((j) => [j.source.sourceJobId, j]));
  const rows: ReturnType<typeof savedRow>[] = [];
  const touch: string[] = [];
  let created = 0;
  for (const job of unique.values()) {
    const before = existing.get(job.source.sourceJobId);
    const row = savedRow(company, job, before, seenAt);
    if (before && before.content_hash === row.content_hash) {
      touch.push(before.id);
      continue;
    }
    if (!before) created += 1;
    rows.push(row);
  }
  return { rows, touch, created, updated: rows.length - created };
}

export function createSupabaseStore(db: SupabaseClient): IngestStore & TrackStore & DedupeStore {
  // knownJobs and saveJobs both need a company's saved jobs; read them once per company per run.
  const loaded = new Map<string, Map<string, ExistingJob>>();

  async function existingJobs(company: CompanyRecord): Promise<Map<string, ExistingJob>> {
    const cached = loaded.get(company.id);
    if (cached) return cached;
    const columns =
      "id, source_job_id, slug, first_seen_at, category, sub_role, track_source, content_hash, track_hash, posted_at, source_url, apply_url" +
      (REUSES_DETAILS.includes(company.atsSystem) ? ", description_html, raw_location" : "");
    const found = new Map<string, ExistingJob>();
    for (let from = 0; ; from += PAGE) {
      const rows = check(
        await db
          .from("jobs")
          .select(columns)
          .eq("company_id", company.id)
          .order("source_job_id")
          .range(from, from + PAGE - 1),
        "Reading existing jobs",
      ) as unknown as ExistingJob[];
      for (const row of rows) found.set(row.source_job_id, row);
      if (rows.length < PAGE) break;
    }
    loaded.set(company.id, found);
    return found;
  }

  return {
    async listCompanies() {
      const rows = check(
        await db
          .from("companies")
          .select("id, name, domain, ats_system, board_id, careers_url")
          .eq("active", true)
          .eq("hires_in_india", true)
          .order("name"),
        "Reading companies",
      ) as { id: string; name: string; domain: string; ats_system: AtsSystem; board_id: string; careers_url: string | null }[];
      return rows.map((r) => ({
        id: r.id, name: r.name, domain: r.domain, atsSystem: r.ats_system, boardId: r.board_id, careersUrl: r.careers_url,
      }));
    },

    async knownJobs(company) {
      const existing = await existingJobs(company);
      const known = new Map<string, KnownJob>();
      for (const [id, row] of existing) {
        known.set(id, {
          postedAt: row.posted_at,
          url: row.source_url,
          applyUrl: row.apply_url,
          descriptionHtml: row.description_html ?? null,
          location: row.raw_location ?? null,
        });
      }
      return known;
    },

    async saveJobs(company, jobs, seenAt) {
      const existing = await existingJobs(company);
      loaded.delete(company.id); // next run reads fresh
      const plan = planSave(company, jobs, existing, seenAt);

      for (const batch of chunks(plan.rows, CHUNK)) {
        check(
          await db.from("jobs").upsert(batch, { onConflict: "source_system,board_id,source_job_id" }),
          "Saving jobs",
        );
      }
      // Unchanged jobs: only "seen today" (and reopened, if they had closed). updated_at stays put.
      for (const ids of chunks(plan.touch, TOUCH_CHUNK)) {
        check(
          await db.from("jobs").update({ last_seen_at: seenAt, status: "open", closed_at: null }).in("id", ids),
          "Marking unchanged jobs as seen",
        );
      }
      return { created: plan.created, updated: plan.updated, unchanged: plan.touch.length };
    },

    async countOpen(company) {
      const { count, error } = await db
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("company_id", company.id)
        .eq("status", "open");
      if (error) throw new Error(`Counting open jobs: ${error.message}`);
      return count ?? 0;
    },

    async closeMissing(company, seenAt) {
      const closed = check(
        await db
          .from("jobs")
          .update({ status: "closed", closed_at: seenAt, updated_at: seenAt })
          .eq("company_id", company.id)
          .eq("status", "open")
          .lt("last_seen_at", seenAt)
          .select("id"),
        "Closing missing jobs",
      ) as { id: string }[];
      return closed.length;
    },

    async listPendingTracks(limit) {
      const out: PendingTrackJob[] = [];
      for (let from = 0; from < limit; from += PAGE) {
        const rows = check(
          await db
            .from("jobs")
            .select("id, title, company, departments, description_html")
            .eq("status", "open")
            .eq("track_source", "pending-ai")
            .order("first_seen_at")
            .order("id")
            .range(from, Math.min(from + PAGE, limit) - 1),
          "Reading jobs waiting for AI tracks",
        ) as { id: string; title: string; company: string; departments: string[] | null; description_html: string | null }[];
        for (const r of rows) {
          out.push({ id: r.id, title: r.title, company: r.company, departments: r.departments ?? [], descriptionHtml: r.description_html });
        }
        if (rows.length < PAGE) break;
      }
      return out;
    },

    async listAiAnswers(companies) {
      const out: KnownAnswer[] = [];
      if (companies.length === 0) return out;
      for (let from = 0; ; from += PAGE) {
        const rows = check(
          await db
            .from("jobs")
            .select("company, title, departments, category, sub_role")
            .eq("track_source", "ai")
            .in("company", companies)
            .order("id")
            .range(from, from + PAGE - 1),
          "Reading earlier AI tracks",
        ) as { company: string; title: string; departments: string[] | null; category: CategorySlug; sub_role: string }[];
        for (const r of rows) {
          out.push({ company: r.company, title: r.title, departments: r.departments ?? [], category: r.category, subRole: r.sub_role });
        }
        if (rows.length < PAGE) return out;
      }
    },

    async saveTracks(updates) {
      // One update per job (each has its own answer), a few at a time.
      for (const batch of chunks(updates, 10)) {
        await Promise.all(
          batch.map(async (u) =>
            check(
              await db.from("jobs").update({ category: u.category, sub_role: u.subRole, track_source: "ai" }).eq("id", u.id),
              "Saving AI tracks",
            ),
          ),
        );
      }
    },

    async listForDedupe() {
      const out: DedupeJob[] = [];
      for (let from = 0; ; from += PAGE) {
        const rows = check(
          await db
            .from("jobs")
            .select("id, company_id, title, raw_location, min_years, max_years, posted_at, first_seen_at, description_html, duplicate_of")
            .eq("status", "open")
            .order("id")
            .range(from, from + PAGE - 1),
          "Reading jobs for duplicates",
        ) as {
          id: string; company_id: string; title: string; raw_location: string | null; min_years: number | null; max_years: number | null;
          posted_at: string | null; first_seen_at: string; description_html: string | null; duplicate_of: string | null;
        }[];
        for (const r of rows) {
          out.push({
            id: r.id, companyId: r.company_id, title: r.title, rawLocation: r.raw_location,
            minYears: r.min_years, maxYears: r.max_years, postedAt: r.posted_at, firstSeenAt: r.first_seen_at,
            descriptionHtml: r.description_html, duplicateOf: r.duplicate_of,
          });
        }
        if (rows.length < PAGE) return out;
      }
    },

    async saveDuplicates(updates) {
      // Jobs that share an answer are written together.
      const byMain = new Map<string | null, string[]>();
      for (const u of updates) byMain.set(u.duplicateOf, [...(byMain.get(u.duplicateOf) ?? []), u.id]);
      const writes = [...byMain].flatMap(([main, ids]) => chunks(ids, TOUCH_CHUNK).map((batch) => ({ main, batch })));
      for (const some of chunks(writes, 10)) {
        await Promise.all(
          some.map(async ({ main, batch }) =>
            check(await db.from("jobs").update({ duplicate_of: main }).in("id", batch), "Saving duplicates"),
          ),
        );
      }
    },

    async recordRun(run: RunRecord) {
      check(
        await db.from("ingest_runs").insert({
          run_id: run.runId,
          company_id: run.companyId,
          started_at: run.startedAt,
          finished_at: run.finishedAt,
          ok: run.ok,
          fetched: run.fetched,
          created: run.created,
          updated: run.updated,
          unchanged: run.unchanged,
          closed: run.closed,
          error: run.error,
          fetch_ms: run.fetchMs,
          save_ms: run.saveMs,
        }),
        "Logging the run",
      );
    },
  };
}
