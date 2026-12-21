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
  closed: number;
}

/**
 * The daily run. For each company: fetch its board, save what's there, close what's gone,
 * and log one `ingest_runs` row.
 *
 * Safe to stop at any point: saving is an upsert, and jobs are only closed after that
 * company's board was fetched and saved in full. A failed fetch never closes anything.
 */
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
  const summary: RunSummary = { runId, companies: companies.length, ok: 0, failed: 0, fetched: 0, created: 0, updated: 0, closed: 0 };

  async function processCompany(company: CompanyRecord) {
    const startedAt = now().toISOString();
    const run: RunRecord = {
      runId, companyId: company.id, startedAt, finishedAt: startedAt,
      ok: false, fetched: 0, created: 0, updated: 0, closed: 0, error: null,
    };
    try {
      const connector = connectors[company.atsSystem];
      if (!connector) throw new Error(`No connector for ${company.atsSystem} yet`);

      const raw = await connector.fetchBoard(company, ctx);
      run.fetched = raw.length;
      const jobs = raw.flatMap((r) => normalise(r, company) ?? []);

      // One timestamp for the whole company: everything saved now is "seen", anything older is gone.
      const seenAt = now().toISOString();
      const saved = await store.saveJobs(company, jobs, seenAt);
      run.created = saved.created;
      run.updated = saved.updated;
      run.closed = await store.closeMissing(company, seenAt);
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
    summary.closed += run.closed;
    log(run.ok
      ? `✓ ${company.name}: ${run.fetched} fetched, ${run.created} new, ${run.updated} updated, ${run.closed} closed`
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
