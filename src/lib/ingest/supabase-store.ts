import type { SupabaseClient } from "@supabase/supabase-js";
import { jobSlug } from "@/lib/ingest/slug";
import type { AtsSystem, CompanyRecord, IngestStore, IngestedJob, RunRecord } from "@/lib/ingest/types";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request.
const CHUNK = 200; // Rows per write request.

interface ExistingJob {
  source_job_id: string;
  slug: string;
  first_seen_at: string;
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
  };
}

export function createSupabaseStore(db: SupabaseClient): IngestStore {
  async function existingJobs(companyId: string): Promise<Map<string, ExistingJob>> {
    const found = new Map<string, ExistingJob>();
    for (let from = 0; ; from += PAGE) {
      const rows = check(
        await db
          .from("jobs")
          .select("source_job_id, slug, first_seen_at")
          .eq("company_id", companyId)
          .order("source_job_id")
          .range(from, from + PAGE - 1),
        "Reading existing jobs",
      ) as ExistingJob[];
      for (const row of rows) found.set(row.source_job_id, row);
      if (rows.length < PAGE) return found;
    }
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

    async saveJobs(company, jobs, seenAt) {
      // The same job twice in one feed: keep the last copy.
      const unique = new Map(jobs.map((j) => [j.source.sourceJobId, j]));
      const existing = await existingJobs(company.id);
      let created = 0;

      const rows = [...unique.values()].map((job) => {
        const before = existing.get(job.source.sourceJobId);
        if (!before) created += 1;
        return {
          ...jobToRow(company, job),
          // Set once and kept: the job's address on our site and when we first saw it.
          slug: before?.slug ?? jobSlug(job.title, job.company, `${job.source.system}:${job.source.boardId}:${job.source.sourceJobId}`),
          first_seen_at: before?.first_seen_at ?? seenAt,
          last_seen_at: seenAt,
          status: "open",
          closed_at: null,
          updated_at: seenAt,
        };
      });

      for (const batch of chunks(rows, CHUNK)) {
        check(
          await db.from("jobs").upsert(batch, { onConflict: "source_system,board_id,source_job_id" }),
          "Saving jobs",
        );
      }
      return { created, updated: rows.length - created };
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
          closed: run.closed,
          error: run.error,
        }),
        "Logging the run",
      );
    },
  };
}
