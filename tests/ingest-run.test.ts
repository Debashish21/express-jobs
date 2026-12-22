import { describe, expect, it } from "vitest";
import { runIngest } from "@/lib/ingest/run";
import { createPoliteFetch, USER_AGENT } from "@/lib/ingest/polite-fetch";
import { jobSlug, slugify } from "@/lib/ingest/slug";
import { planSave, savedRow, type ExistingJob } from "@/lib/ingest/supabase-store";
import type {
  CompanyRecord,
  Connector,
  IngestStore,
  IngestedJob,
  KnownJob,
  Normaliser,
  RawJob,
  RunRecord,
} from "@/lib/ingest/types";

const ACME: CompanyRecord = { id: "c1", name: "Acme", domain: "acme.in", atsSystem: "greenhouse", boardId: "acme", careersUrl: null };
const BETA: CompanyRecord = { id: "c2", name: "Beta", domain: "beta.in", atsSystem: "lever", boardId: "beta", careersUrl: null };

interface StoredJob { sourceJobId: string; companyId: string; title: string; status: "open" | "closed"; firstSeenAt: string; lastSeenAt: string }

/** The IngestStore contract, in memory. */
function memoryStore(companies: CompanyRecord[]) {
  const jobs = new Map<string, StoredJob>();
  const runs: RunRecord[] = [];
  const store: IngestStore = {
    async listCompanies() { return companies; },
    async saveJobs(company, list, seenAt) {
      let created = 0;
      const unique = new Map(list.map((j) => [j.source.sourceJobId, j]));
      for (const job of unique.values()) {
        const key = `${company.id}:${job.source.sourceJobId}`;
        const before = jobs.get(key);
        if (!before) created += 1;
        jobs.set(key, { sourceJobId: job.source.sourceJobId, companyId: company.id, title: job.title, status: "open", firstSeenAt: before?.firstSeenAt ?? seenAt, lastSeenAt: seenAt });
      }
      return { created, updated: unique.size - created };
    },
    async closeMissing(company, seenAt) {
      let closed = 0;
      for (const job of jobs.values()) {
        if (job.companyId === company.id && job.status === "open" && job.lastSeenAt < seenAt) { job.status = "closed"; closed += 1; }
      }
      return closed;
    },
    async countOpen(company) {
      return [...jobs.values()].filter((j) => j.companyId === company.id && j.status === "open").length;
    },
    async recordRun(run) { runs.push(run); },
  };
  return { store, jobs, runs };
}

const raw = (id: string, title = `Job ${id}`): RawJob => ({ sourceJobId: id, title, url: `https://example.com/${id}`, location: "Bengaluru" });

const passThrough: Normaliser = (r, company) => ({
  title: r.title, company: company.name, companyStage: null, category: "software-cloud-security", subRole: "", city: "Bengaluru",
  workMode: "On-site", experienceBand: "2–5 yrs", minYears: 2, maxYears: 5, salary: null, notice: null, postedAt: null,
  source: { system: company.atsSystem, boardId: company.boardId, sourceJobId: r.sourceJobId, url: r.url, companyDomain: company.domain },
  summary: "", responsibilities: [], requirements: [], preferredSkills: [], skills: [], hiringProcess: [], applyUrl: r.url,
}) satisfies IngestedJob;

function boardConnector(system: Connector["system"], boards: Record<string, RawJob[] | Error>): Connector {
  return {
    system,
    async fetchBoard(company) {
      const board = boards[company.boardId];
      if (board instanceof Error) throw board;
      return board ?? [];
    },
  };
}

/** A clock that moves forward one minute per call, so each company/run gets a later timestamp. */
function tickingClock(start = Date.parse("2026-12-20T00:00:00Z")) {
  let t = start;
  return () => new Date((t += 60_000));
}

const ctx = { fetch: async () => new Response("{}") };

describe("runIngest", () => {
  it("saves new jobs and logs one run row per company", async () => {
    const { store, jobs, runs } = memoryStore([ACME]);
    const summary = await runIngest({
      store, normalise: passThrough, ctx, now: tickingClock(),
      connectors: { greenhouse: boardConnector("greenhouse", { acme: [raw("1"), raw("2")] }) },
    });
    expect(summary).toMatchObject({ companies: 1, ok: 1, failed: 0, fetched: 2, created: 2, updated: 0, closed: 0 });
    expect(jobs.size).toBe(2);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ companyId: "c1", ok: true, fetched: 2, created: 2, error: null });
  });

  it("updates jobs still listed and closes jobs that disappeared", async () => {
    const { store, jobs } = memoryStore([ACME]);
    const now = tickingClock();
    const boards: Record<string, RawJob[]> = { acme: [raw("1"), raw("2")] };
    const connectors = { greenhouse: boardConnector("greenhouse", boards) };
    await runIngest({ store, connectors, normalise: passThrough, ctx, now });
    const firstSeen = jobs.get("c1:1")!.firstSeenAt;

    boards.acme = [raw("1", "Job 1 (renamed)"), raw("3")];
    const second = await runIngest({ store, connectors, normalise: passThrough, ctx, now });

    expect(second).toMatchObject({ created: 1, updated: 1, closed: 1 });
    expect(jobs.get("c1:2")!.status).toBe("closed");
    expect(jobs.get("c1:1")).toMatchObject({ status: "open", title: "Job 1 (renamed)", firstSeenAt: firstSeen });
  });

  it("never closes jobs when a company's fetch fails", async () => {
    const { store, jobs, runs } = memoryStore([ACME]);
    const now = tickingClock();
    const boards: Record<string, RawJob[] | Error> = { acme: [raw("1")] };
    const connectors = { greenhouse: boardConnector("greenhouse", boards) };
    await runIngest({ store, connectors, normalise: passThrough, ctx, now });

    boards.acme = new Error("503 Service Unavailable");
    const summary = await runIngest({ store, connectors, normalise: passThrough, ctx, now });

    expect(summary).toMatchObject({ ok: 0, failed: 1, closed: 0 });
    expect(jobs.get("c1:1")!.status).toBe("open");
    expect(runs.at(-1)).toMatchObject({ ok: false, error: "503 Service Unavailable" });
  });

  it("holds closing when a board suddenly lists none, or under half, of a company's jobs", async () => {
    const { store, jobs, runs } = memoryStore([ACME]);
    const now = tickingClock();
    const all = Array.from({ length: 30 }, (_, i) => raw(String(i)));
    const boards: Record<string, RawJob[]> = { acme: all };
    const connectors = { greenhouse: boardConnector("greenhouse", boards) };
    await runIngest({ store, connectors, normalise: passThrough, ctx, now });

    boards.acme = all.slice(0, 5); // 5 of 30: more likely a broken list than 25 jobs closed overnight
    const held = await runIngest({ store, connectors, normalise: passThrough, ctx, now });
    expect(held).toMatchObject({ ok: 1, closed: 0 });
    expect([...jobs.values()].filter((j) => j.status === "open")).toHaveLength(30);
    expect(runs.at(-1)!.error).toMatch(/Closing held: the board listed 5 India jobs, we had 30 open/);

    boards.acme = [];
    expect(await runIngest({ store, connectors, normalise: passThrough, ctx, now })).toMatchObject({ closed: 0 });

    boards.acme = all.slice(0, 20); // a normal day: 10 of 30 gone
    expect(await runIngest({ store, connectors, normalise: passThrough, ctx, now })).toMatchObject({ closed: 10 });
  });

  it("keeps going when one company fails, and logs a missing connector", async () => {
    const { store, runs } = memoryStore([ACME, BETA]);
    const summary = await runIngest({
      store, normalise: passThrough, ctx, now: tickingClock(),
      connectors: { greenhouse: boardConnector("greenhouse", { acme: [raw("1")] }) },
    });
    expect(summary).toMatchObject({ companies: 2, ok: 1, failed: 1 });
    expect(runs.find((r) => r.companyId === "c2")).toMatchObject({ ok: false, error: "No connector for lever yet" });
  });

  it("skips jobs the normaliser rejects (e.g. outside India)", async () => {
    const { store, jobs } = memoryStore([ACME]);
    const summary = await runIngest({
      store, ctx, now: tickingClock(),
      normalise: (r, c) => (r.sourceJobId === "us" ? null : passThrough(r, c)),
      connectors: { greenhouse: boardConnector("greenhouse", { acme: [raw("1"), raw("us")] }) },
    });
    expect(summary).toMatchObject({ fetched: 2, created: 1 });
    expect(jobs.has("c1:us")).toBe(false);
  });

  it("still finishes when logging a run fails", async () => {
    const { store } = memoryStore([ACME]);
    store.recordRun = async () => { throw new Error("db down"); };
    const lines: string[] = [];
    const summary = await runIngest({
      store, normalise: passThrough, ctx, now: tickingClock(), log: (l) => lines.push(l),
      connectors: { greenhouse: boardConnector("greenhouse", { acme: [raw("1")] }) },
    });
    expect(summary.ok).toBe(1);
    expect(lines.some((l) => l.includes("Couldn't log the run"))).toBe(true);
  });
});

describe("faster runs", () => {
  it("hands the connector the company's saved jobs and reports where the time went", async () => {
    const { store, runs } = memoryStore([ACME]);
    const saved = new Map<string, KnownJob>([["1", { postedAt: null, url: "https://example.com/1", applyUrl: null, descriptionHtml: "<p>Saved</p>" }]]);
    store.knownJobs = async () => saved;
    let given: ReadonlyMap<string, KnownJob> | undefined;
    const connector: Connector = { system: "greenhouse", async fetchBoard(_c, _ctx, known) { given = known; return [raw("1")]; } };
    const lines: string[] = [];
    const summary = await runIngest({
      store, connectors: { greenhouse: connector }, normalise: passThrough, ctx, now: tickingClock(), log: (l) => lines.push(l),
    });
    expect(given).toBe(saved);
    // The ticking clock moves a minute per reading, so fetch and save each "took" time.
    expect(runs[0].fetchMs).toBeGreaterThan(0);
    expect(runs[0].saveMs).toBeGreaterThan(0);
    expect(summary.fetchMs).toBe(runs[0].fetchMs);
    expect(lines[0]).toMatch(/1 new, 0 updated, 0 unchanged, 0 closed \(fetch .+s, save .+s\)$/);
  });

  describe("planSave", () => {
    const job = (id: string, title = `Job ${id}`) => passThrough(raw(id, title), ACME)!;
    const savedAs = (j: IngestedJob, id: string): ExistingJob => {
      const row = savedRow(ACME, j, undefined, "2026-12-21T00:00:00Z");
      return {
        id, source_job_id: j.source.sourceJobId, slug: row.slug, first_seen_at: row.first_seen_at, category: row.category,
        sub_role: row.sub_role, track_source: row.track_source, content_hash: row.content_hash, track_hash: row.track_hash, posted_at: null,
        source_url: row.source_url, apply_url: row.apply_url,
      };
    };

    it("only marks unchanged jobs as seen, and rewrites new and changed ones", () => {
      const same = job("1");
      const edited = job("2");
      const existing = new Map([["1", savedAs(same, "row-1")], ["2", savedAs(edited, "row-2")]]);
      const plan = planSave(ACME, [same, job("2", "Job 2 (edited title)"), job("3")], existing, "2026-12-22T00:00:00Z");
      expect(plan.touch).toEqual(["row-1"]);
      expect(plan.rows.map((r) => r.source_job_id)).toEqual(["2", "3"]);
      expect(plan).toMatchObject({ created: 1, updated: 1 });
      // The rewritten row keeps its address and first-seen date.
      expect(plan.rows[0]).toMatchObject({ slug: existing.get("2")!.slug, first_seen_at: "2026-12-21T00:00:00Z", last_seen_at: "2026-12-22T00:00:00Z" });
    });

    it("rewrites rows saved before fingerprints existed, once", () => {
      const j = job("1");
      const plan = planSave(ACME, [j], new Map([["1", { ...savedAs(j, "row-1"), content_hash: null }]]), "2026-12-22T00:00:00Z");
      expect(plan.touch).toEqual([]);
      expect(plan.rows).toHaveLength(1);
      expect(plan.rows[0].content_hash).toMatch(/^[\w-]{22}$/);
    });

    it("gives the same fingerprint for the same content, whatever the day", () => {
      const a = savedRow(ACME, job("1"), undefined, "2026-12-21T00:00:00Z");
      const b = savedRow(ACME, job("1"), undefined, "2026-12-29T00:00:00Z");
      expect(a.content_hash).toBe(b.content_hash);
    });
  });
});

describe("politeFetch", () => {
  it("identifies itself and spaces requests to the same host", async () => {
    let clock = 0;
    const waits: number[] = [];
    const seen: { url: string; ua: string | null }[] = [];
    const politeFetch = createPoliteFetch({
      minGapMs: 1000,
      now: () => clock,
      sleep: async (ms) => { waits.push(ms); clock += ms; },
      fetchImpl: (async (url: string, init?: RequestInit) => {
        seen.push({ url, ua: new Headers(init?.headers).get("User-Agent") });
        return new Response("{}");
      }) as typeof fetch,
    });

    await politeFetch("https://boards-api.greenhouse.io/v1/boards/a/jobs");
    await politeFetch("https://boards-api.greenhouse.io/v1/boards/b/jobs");
    await politeFetch("https://api.lever.co/v0/postings/c");

    expect(seen.every((s) => s.ua === USER_AGENT)).toBe(true);
    expect(waits).toEqual([1000]); // only the second Greenhouse call waited
  });
});

describe("slugs", () => {
  it("are readable, stable and unique per source job", () => {
    expect(slugify("Sr. Software Engineer – Payments (Bengaluru)")).toBe("sr-software-engineer-payments-bengaluru");
    const a = jobSlug("Backend Engineer", "Acme", "greenhouse:acme:1");
    expect(a).toMatch(/^backend-engineer-acme-[a-z0-9]{1,6}$/);
    expect(jobSlug("Backend Engineer", "Acme", "greenhouse:acme:1")).toBe(a);
    expect(jobSlug("Backend Engineer", "Acme", "greenhouse:acme:2")).not.toBe(a);
  });
});
