/** One company's row in `ingest_runs`. */
export interface RunRow {
  run_id: string;
  ok: boolean;
}

/** Share of the companies a run must have read for the backup run to skip itself. */
export const ENOUGH = 0.9;

/**
 * Did one of today's runs read (nearly) every company? A run that was cut short, or failed on many
 * boards, doesn't count, so the backup run still does its job.
 */
export function goodRun(rows: readonly RunRow[], companies: number): { runId: string; ok: number } | null {
  if (companies === 0) return null;
  const ok = new Map<string, number>();
  for (const r of rows) if (r.ok) ok.set(r.run_id, (ok.get(r.run_id) ?? 0) + 1);
  const [best] = [...ok].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= companies * ENOUGH ? { runId: best[0], ok: best[1] } : null;
}
