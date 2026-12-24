// The daily link check (S0.6): npm run links:check [-- --dry-run]
// Opens 50 random open jobs' links the way a visitor would and records how many are dead. Runs after
// the daily ingest. --dry-run prints the results without saving them.
import { appendFileSync } from "node:fs";
import { createAdminClient } from "@/lib/db/admin";
import { checkLink, deadLinkRate, pickSample, type FetchedPage, type LinkCheckJob } from "@/lib/ingest/link-check";
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";

const SAMPLE = 50;
const PAGE = 1000;
const DAY_MS = 86_400_000;

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const db = createAdminClient();

  const open: (LinkCheckJob & { lastSeenAt: string })[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("jobs")
      .select("id, source_system, board_id, source_job_id, apply_url, source_url, last_seen_at")
      .eq("status", "open")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Reading open jobs: ${error.message}`);
    for (const r of data ?? []) {
      open.push({
        id: r.id,
        sourceSystem: r.source_system,
        boardId: r.board_id,
        sourceJobId: r.source_job_id,
        applyUrl: r.apply_url,
        sourceUrl: r.source_url,
        lastSeenAt: r.last_seen_at,
      });
    }
    if ((data ?? []).length < PAGE) break;
  }

  // The other half of "done": every open job seen by a run in the last 24 hours.
  const stale = open.filter((j) => Date.now() - Date.parse(j.lastSeenAt) > DAY_MS).length;

  const polite = createPoliteFetch({ timeoutMs: 20_000 });
  const fetchPage = async (url: string): Promise<FetchedPage> => {
    const res = await polite(url, { headers: { Accept: "text/html,application/json" }, redirect: "follow" });
    return { status: res.status, finalUrl: res.url || url, body: await res.text() };
  };
  // A Darwinbox page loads whether or not the job is open, and the call that would tell refuses us (see its connector).
  const testable = open.filter((j) => j.sourceSystem !== "darwinbox");
  const results = await Promise.all(pickSample(testable, SAMPLE).map((job) => checkLink(job, fetchPage)));

  const count = (o: string) => results.filter((r) => r.outcome === o).length;
  const rate = deadLinkRate(results);
  const rateText = rate === null ? "n/a" : `${rate.toFixed(1)}%`;
  const misses = results.filter((x) => x.outcome !== "live");
  console.log(
    `Link check: ${results.length} links, ${count("live")} live, ${count("dead")} dead, ${count("unsure")} unsure; ` +
      `dead-link rate ${rateText} (goal under 2%). Open jobs not seen in 24 h: ${stale} of ${open.length}.`,
  );
  for (const r of misses) console.log(`  ${r.outcome === "dead" ? "✗" : "?"} ${r.sourceSystem} ${r.url} (${r.reason})`);

  // On GitHub, also show it on the run's summary page.
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      "## Link check",
      "",
      "| Links checked | Live | Dead | Unsure | Dead-link rate (goal < 2%) | Open jobs not seen in 24 h |",
      "|---|---|---|---|---|---|",
      `| ${results.length} | ${count("live")} | ${count("dead")} | ${count("unsure")} | ${rateText} | ${stale} of ${open.length} |`,
      "",
      ...misses.map((r) => `- ${r.outcome === "dead" ? "Dead" : "Unsure"}: ${r.sourceSystem} ${r.url} (${r.reason})`),
      "",
    ];
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
  }

  if (dryRun) return;
  const { error } = await db.from("link_checks").insert(
    results.map((r) => ({
      job_id: r.jobId,
      source_system: r.sourceSystem,
      url: r.url,
      outcome: r.outcome,
      http_status: r.httpStatus,
      reason: r.reason,
    })),
  );
  if (error) throw new Error(`Saving link checks: ${error.message}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
