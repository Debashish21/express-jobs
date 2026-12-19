// The daily run: npm run ingest (reads .env.local locally; GitHub Actions passes secrets as env).
import { createAdminClient } from "@/lib/db/admin";
import { CONNECTORS } from "@/lib/ingest/connectors";
import { normalise } from "@/lib/ingest/normalise";
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import { runIngest } from "@/lib/ingest/run";
import { createSupabaseStore } from "@/lib/ingest/supabase-store";

async function main() {
  const started = Date.now();
  const summary = await runIngest({
    store: createSupabaseStore(createAdminClient()),
    connectors: CONNECTORS,
    normalise,
    ctx: { fetch: createPoliteFetch() },
    log: (line) => console.log(line),
  });

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `\nRun ${summary.runId}: ${summary.companies} companies (${summary.ok} ok, ${summary.failed} failed), ` +
      `${summary.fetched} fetched, ${summary.created} new, ${summary.updated} updated, ${summary.closed} closed, ${seconds}s`,
  );
  // Some failures are normal (a company's board is down). Fail the job only if nothing worked.
  if (summary.companies > 0 && summary.ok === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
