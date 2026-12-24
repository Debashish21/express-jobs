import { createAdminClient } from "@/lib/db/admin";
import { qualityReport, TREND_DAYS, type LinkRow, type PastJob, type QualityJob, type QualityReport, type RunRow } from "@/lib/quality";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request.

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

async function readAll<T>(what: string, page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`${what}: ${error.message}`);
    out.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return out;
  }
}

/** Reads the report's rows with the secret key: run logs and link checks are private. Server only. */
export async function readQuality(now = Date.now()): Promise<QualityReport> {
  const db = createAdminClient();
  const since = new Date(now - (TREND_DAYS + 1) * 86_400_000).toISOString();
  const empty = (v: unknown) => !Array.isArray(v) || v.length === 0;

  const [companies, open, past, runs, links] = await Promise.all([
    readAll<{ id: string; name: string; ats_system: string }>("Reading companies", (a, b) =>
      db.from("companies").select("id, name, ats_system").eq("active", true).eq("hires_in_india", true).order("name").range(a, b),
    ),
    readAll("Reading open jobs", (a, b) =>
      db
        .from("jobs")
        .select(
          "id, company_id, company, source_system, category, summary, responsibilities, requirements, salary, notice, " +
            "experience_band, track_source, posted_at, first_seen_at, last_seen_at, duplicate_of",
        )
        .eq("status", "open")
        .order("id")
        .range(a, b)
        .returns<Record<string, unknown>[]>(),
    ),
    readAll<{ first_seen_at: string; closed_at: string }>("Reading closed jobs", (a, b) =>
      db.from("jobs").select("first_seen_at, closed_at").eq("status", "closed").gt("closed_at", since).order("id").range(a, b),
    ),
    readAll("Reading runs", (a, b) =>
      db
        .from("ingest_runs")
        .select("run_id, company_id, started_at, finished_at, ok, created, closed, error")
        .gt("started_at", since)
        .order("id")
        .range(a, b),
    ),
    readAll("Reading link checks", (a, b) =>
      db.from("link_checks").select("job_id, checked_at, outcome, url, reason").gt("checked_at", since).order("id").range(a, b),
    ),
  ]);

  const label = (v: unknown) => (v as { label?: string } | null)?.label;
  return qualityReport({
    now,
    companies: companies.map((c) => ({ id: c.id, name: c.name, system: c.ats_system })),
    open: open.map(
      (r): QualityJob => ({
        id: String(r.id),
        companyId: String(r.company_id),
        company: String(r.company),
        system: String(r.source_system),
        category: String(r.category),
        noSummary: !r.summary,
        noDuties: empty(r.responsibilities),
        noRequirements: empty(r.requirements),
        statedSalary: label(r.salary) === "stated",
        statedNotice: label(r.notice) === "stated",
        noExperience: !r.experience_band,
        waitingForAi: r.track_source === "pending-ai",
        postedAt: (r.posted_at as string | null) ?? null,
        firstSeenAt: String(r.first_seen_at),
        lastSeenAt: String(r.last_seen_at),
        duplicateOf: (r.duplicate_of as string | null) ?? null,
      }),
    ),
    past: past.map((r): PastJob => ({ firstSeenAt: r.first_seen_at, closedAt: r.closed_at })),
    runs: runs.map(
      (r): RunRow => ({
        runId: r.run_id, companyId: r.company_id, startedAt: r.started_at, finishedAt: r.finished_at,
        ok: r.ok, created: r.created, closed: r.closed, error: r.error,
      }),
    ),
    links: links.map((r): LinkRow => ({ jobId: r.job_id, checkedAt: r.checked_at, outcome: r.outcome, url: r.url, reason: r.reason })),
  });
}
