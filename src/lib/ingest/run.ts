import { randomUUID } from "node:crypto";
import type {
  AtsSystem,
  CompanyRecord,
  Connector,
  ConnectorContext,
  IngestStore,
  Normaliser,
  RunRecord,
} from "@/lib/ingest/types";

export interface RunOptions {
  store: IngestStore;
  connectors: Partial<Record<AtsSystem, Connector>>;
  normalise: Normaliser;
  ctx: ConnectorContext;
  now?: () => Date;
  /** Companies processed at the same time. The polite fetch still limits each host. */
  concurrency?: number;
  log?: (line: string) => void;
}

export interface RunSummary {
  runId: string;
  companies: number;
  ok: number;
  failed: number;
  fetched: number;
  created: number;
  updated: number;
  unchanged: number;
  closed: number;
  /** Summed over companies; companies run in parallel, so these add up to more than the wall time. */
  fetchMs: number;
  saveMs: number;
}

/**
 * The daily run. For each company: fetch its board, save what's there, close what's gone,
 * and log one `ingest_runs` row.
 *
 * Safe to stop at any point: saving is an upsert, and jobs are only closed after that
 * company's board was fetched and saved in full. A failed fetch never closes anything.
 */
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/**
 * A board that suddenly lists none of a company's jobs, or under half of 20+, is more likely broken
 * (an outage page, a renamed board, a bad parse) than emptied overnight. Closing on it would take
 * every job off the site, so the run holds the closing and says so; a real clear-out shows up again
 * the next day, and S0.6's per-job checks close jobs that are really gone.
 */
export function looksBroken(openBefore: number, listedNow: number): boolean {
  return (listedNow === 0 && openBefore >= 3) || (openBefore >= 20 && listedNow < openBefore / 2);
}

export async function runIngest({
  store,
  connectors,
  normalise,
  ctx,
  now = () => new Date(),
  concurrency = 4,
  log = () => {},
}: RunOptions): Promise<RunSummary> {
  const runId = randomUUID();
  const companies = await store.listCompanies();
  const summary: RunSummary = { runId, companies: companies.length, ok: 0, failed: 0, fetched: 0, created: 0, updated: 0, unchanged: 0, closed: 0, fetchMs: 0, saveMs: 0 };
  const clock = () => now().getTime();

  async function processCompany(company: CompanyRecord) {
    const startedAt = now().toISOString();
    const run: RunRecord = {
      runId, companyId: company.id, startedAt, finishedAt: startedAt,
      ok: false, fetched: 0, created: 0, updated: 0, unchanged: 0, closed: 0, error: null, fetchMs: 0, saveMs: 0,
    };
    try {
      const connector = connectors[company.atsSystem];
      if (!connector) throw new Error(`No connector for ${company.atsSystem} yet`);

      const openBefore = store.countOpen ? await store.countOpen(company) : null;
      const fetchStart = clock();
      // What we saved last time lets a connector skip details that haven't changed.
      const known = store.knownJobs ? await store.knownJobs(company) : undefined;
      const raw = await connector.fetchBoard(company, { ...ctx, now: ctx.now ?? now, note: (m) => (run.error = m) }, known);
      run.fetchMs = clock() - fetchStart;
      run.fetched = raw.length;
      const jobs = raw.flatMap((r) => normalise(r, company) ?? []);

      // One timestamp for the whole company: everything saved now is "seen", anything older is gone.
      const seenAt = now().toISOString();
      const saveStart = clock();
      const saved = await store.saveJobs(company, jobs, seenAt);
      run.created = saved.created;
      run.updated = saved.updated;
      run.unchanged = saved.unchanged ?? 0;
      if (openBefore !== null && looksBroken(openBefore, jobs.length)) {
        // Saved and marked seen as usual, but nothing is closed on a list this suspicious.
        run.error = `Closing held: the board listed ${jobs.length} India jobs, we had ${openBefore} open`;
      } else {
        run.closed = await store.closeMissing(company, seenAt);
      }
      run.saveMs = clock() - saveStart;
      run.ok = true;
    } catch (err) {
      run.error = err instanceof Error ? err.message : String(err);
    }
    run.finishedAt = now().toISOString();

    try {
      await store.recordRun(run);
    } catch (err) {
      log(`Couldn't log the run for ${company.name}: ${err instanceof Error ? err.message : err}`);
    }

    if (run.ok) summary.ok += 1;
    else summary.failed += 1;
    summary.fetched += run.fetched;
    summary.created += run.created;
    summary.updated += run.updated;
    summary.unchanged += run.unchanged;
    summary.closed += run.closed;
    summary.fetchMs += run.fetchMs;
    summary.saveMs += run.saveMs;
    log(run.ok
      ? `✓ ${company.name}: ${run.fetched} fetched, ${run.created} new, ${run.updated} updated, ${run.unchanged} unchanged, ` +
          `${run.closed} closed (fetch ${secs(run.fetchMs)}, save ${secs(run.saveMs)})` +
          (run.error ? ` ⚠ ${run.error}` : "")
      : `✗ ${company.name}: ${run.error}`);
  }

  // A small worker pool over the company list.
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, companies.length) }, async () => {
    while (next < companies.length) {
      const company = companies[next++];
      await processCompany(company);
    }
  });
  await Promise.all(workers);

  return summary;
}
