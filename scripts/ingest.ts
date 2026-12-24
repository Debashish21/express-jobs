// The daily run: npm run ingest (reads .env.local locally; GitHub Actions passes secrets as env).
import { createAdminClient } from "@/lib/db/admin";
import { classifyPendingTracks } from "@/lib/ingest/ai-pass";
import { checkModel, classifyTracks, DEFAULT_FALLBACK_MODEL, DEFAULT_MODEL } from "@/lib/ingest/ai-track";
import { CONNECTORS } from "@/lib/ingest/connectors";
import { markDuplicates } from "@/lib/ingest/dedupe";
import { normalise } from "@/lib/ingest/normalise";
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import { runIngest } from "@/lib/ingest/run";
import { createSupabaseStore } from "@/lib/ingest/supabase-store";

async function main() {
  const started = Date.now();
  const store = createSupabaseStore(createAdminClient());
  const summary = await runIngest({
    store,
    connectors: CONNECTORS,
    normalise,
    ctx: { fetch: createPoliteFetch() },
    log: (line) => console.log(line),
  });

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `\nRun ${summary.runId}: ${summary.companies} companies (${summary.ok} ok, ${summary.failed} failed), ` +
      `${summary.fetched} fetched, ${summary.created} new, ${summary.updated} updated, ${summary.unchanged} unchanged, ` +
      `${summary.closed} closed, ${seconds}s (fetching ${Math.round(summary.fetchMs / 1000)}s, saving ${Math.round(summary.saveMs / 1000)}s, ` +
      `summed over companies running in parallel)`,
  );
  await duplicates(store);
  await aiTracks(store);

  // Some failures are normal (a company's board is down). Fail the job only if nothing worked.
  if (summary.companies > 0 && summary.ok === 0) process.exit(1);
}

/** Marks copies of the same job. Fail-soft: on an error the last run's marks stay. */
async function duplicates(store: ReturnType<typeof createSupabaseStore>) {
  try {
    const started = Date.now();
    const { copies, changed } = await markDuplicates(store);
    console.log(`Duplicates: ${copies} extra copies of open jobs, ${changed} changed, ${Math.round((Date.now() - started) / 1000)}s`);
  } catch (err) {
    console.log(`Duplicates: skipped (${err instanceof Error ? err.message : err})`);
  }
}

/** The AI track step. Optional and fail-soft: without a key, or on any error, jobs keep the rules' guess. */
async function aiTracks(store: ReturnType<typeof createSupabaseStore>) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log("AI tracks: skipped (no GEMINI_API_KEY); unclear jobs keep the rules' guess and wait");
    return;
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const maxRequests = Number(process.env.GEMINI_MAX_REQUESTS) || 100;
  const requestsPerMinute = Number(process.env.GEMINI_RPM) || undefined;
  try {
    await checkModel({ apiKey, model });
    // The backup for when the main model is busy. A missing or retired backup is skipped, not fatal.
    const fallbackModels: string[] = [];
    // Unset variables arrive from GitHub as "", so use the default for those; "none" turns the backup off.
    const fallbackSetting = process.env.GEMINI_FALLBACK_MODEL;
    const fallback = fallbackSetting === "none" ? "" : fallbackSetting || DEFAULT_FALLBACK_MODEL;
    if (fallback && fallback !== model) {
      try {
        await checkModel({ apiKey, model: fallback });
        fallbackModels.push(fallback);
      } catch (err) {
        console.log(`AI tracks: no backup model (${err instanceof Error ? err.message : err})`);
      }
    }
    const started = Date.now();
    const result = await classifyPendingTracks({
      store,
      classify: (jobs) =>
        classifyTracks(jobs, { apiKey, model, fallbackModels, maxRequests, requestsPerMinute, log: (l) => console.log(l) }),
      log: (l) => console.log(l),
    });
    console.log(
      `AI tracks (${[model, ...fallbackModels].join(", then ")}): ${result.classified} of ${result.pending} waiting jobs decided ` +
        `(${result.reused} from earlier answers to the same job), ` +
        `${result.requests} requests, ${Math.round((Date.now() - started) / 1000)}s`,
    );
  } catch (err) {
    console.log(`AI tracks: skipped (${err instanceof Error ? err.message : err})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
