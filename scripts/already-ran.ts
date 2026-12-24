/**
 * For the backup run (GitHub's own schedule, around noon): has a run already worked today? Read-only.
 * On GitHub it sets the step output `skip`. If this check fails, the step fails and the run goes ahead.
 */
import { appendFileSync } from "node:fs";
import { createAdminClient } from "@/lib/db/admin";
import { goodRun, type RunRow } from "@/lib/ingest/already-ran";

async function main() {
  const db = createAdminClient();
  // The day by UTC starts at 05:30 IST, just before the 06:00 run.
  const today = `${new Date().toISOString().slice(0, 10)}T00:00:00Z`;
  const [companies, runs] = await Promise.all([
    db.from("companies").select("id", { count: "exact", head: true }).eq("active", true).eq("hires_in_india", true),
    // Newest first: at most 1,000 rows come back, about ten runs' worth.
    db.from("ingest_runs").select("run_id, ok").gte("started_at", today).order("started_at", { ascending: false }),
  ]);
  if (companies.error) throw new Error(`Counting companies: ${companies.error.message}`);
  if (runs.error) throw new Error(`Reading today's runs: ${runs.error.message}`);

  const total = companies.count ?? 0;
  const good = goodRun(runs.data as RunRow[], total);
  const line = good
    ? `Skipping: today's run ${good.runId} already read ${good.ok} of ${total} companies.`
    : `Going ahead: no run today has read enough of the ${total} companies.`;
  console.log(line);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `skip=${Boolean(good)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
