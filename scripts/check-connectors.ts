/**
 * Live check for the connectors (S0.4). Reads each company's real board through its connector and
 * prints what came back. Read-only: nothing is written to the database.
 *
 *   npm run connectors:check                       # every company in data/companies.csv
 *   npm run connectors:check -- --system=lever     # one system
 *   npm run connectors:check -- --limit=10         # at most 10 companies per system
 *   npm run connectors:check -- --save=raw.json    # also write every raw job to a file (for S0.5 samples)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CONNECTORS } from "@/lib/ingest/connectors";
import { isIndiaLocation } from "@/lib/ingest/india";
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import type { AtsSystem, CompanyRecord, RawJob } from "@/lib/ingest/types";
import { parseCsv } from "./registry/sync";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

interface Result {
  company: CompanyRecord;
  expectedIndia: number;
  jobs: RawJob[];
  error: string | null;
  ms: number;
}

const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "–");
const inIndia = (j: RawJob) => isIndiaLocation(j.location, ...(j.otherLocations ?? []), j.country);

async function main() {
  const only = arg("system") as AtsSystem | undefined;
  const limit = Number(arg("limit") ?? Infinity);
  const rows = parseCsv(readFileSync("data/companies.csv", "utf8"));

  const perSystem = new Map<string, number>();
  const picked = rows.filter((r) => {
    if (only && r.ats_system !== only) return false;
    if (!CONNECTORS[r.ats_system as AtsSystem]) return false;
    const n = perSystem.get(r.ats_system) ?? 0;
    if (n >= limit) return false;
    perSystem.set(r.ats_system, n + 1);
    return true;
  });

  const ctx = { fetch: createPoliteFetch() };
  console.log(`Checking ${picked.length} companies…`);

  // Hosts run side by side; within one, the polite fetch queues requests. Keka, Workday and Darwinbox give each company its own.
  const bySystem = new Map<string, typeof picked>();
  const ownHost = (r: (typeof picked)[number]) => ["keka", "workday", "darwinbox"].includes(r.ats_system);
  const groupOf = (r: (typeof picked)[number]) => (ownHost(r) ? `${r.ats_system}:${r.board_id}` : r.ats_system);
  for (const r of picked) bySystem.set(groupOf(r), [...(bySystem.get(groupOf(r)) ?? []), r]);

  const results: Result[] = [];
  await Promise.all(
    [...bySystem.entries()].map(async ([, list]) => {
      for (const r of list) {
        const system = r.ats_system;
        const company: CompanyRecord = {
          id: r.domain,
          name: r.name,
          domain: r.domain,
          atsSystem: system as AtsSystem,
          boardId: r.board_id,
          careersUrl: r.careers_url || null,
        };
        const started = Date.now();
        try {
          const jobs = await CONNECTORS[company.atsSystem]!.fetchBoard(company, ctx);
          results.push({ company, expectedIndia: Number(r.india_jobs), jobs, error: null, ms: Date.now() - started });
        } catch (err) {
          const error = err instanceof Error ? err.message : String(err);
          results.push({ company, expectedIndia: Number(r.india_jobs), jobs: [], error, ms: Date.now() - started });
        }
        const last = results[results.length - 1];
        console.log(`  ${system.padEnd(15)} ${r.name.padEnd(28)} ${last.error ? `FAILED ${last.error}` : `${last.jobs.length} jobs`}`);
      }
    }),
  );

  console.log("\nsystem           company                       jobs  india  (registry)  desc  date  pay   secs");
  for (const res of results.sort((a, b) => a.company.atsSystem.localeCompare(b.company.atsSystem))) {
    const j = res.jobs;
    const india = j.filter(inIndia).length;
    const cols = res.error
      ? `FAILED: ${res.error}`
      : [
          String(j.length).padStart(4),
          String(india).padStart(6),
          `(${res.expectedIndia})`.padStart(11),
          pct(j.filter((x) => x.descriptionHtml).length, j.length).padStart(5),
          pct(j.filter((x) => x.postedAt).length, j.length).padStart(5),
          String(j.filter((x) => x.salary ?? x.compensationText).length).padStart(4),
          String(Math.round(res.ms / 1000)).padStart(6),
        ].join(" ");
    console.log(`${res.company.atsSystem.padEnd(16)} ${res.company.name.slice(0, 28).padEnd(28)} ${cols}`);
  }

  const ok = results.filter((r) => !r.error);
  const all = ok.flatMap((r) => r.jobs);
  console.log(
    `\n${ok.length}/${results.length} boards read, ${all.length} jobs, ${all.filter(inIndia).length} in India, ` +
      `${pct(all.filter((x) => x.descriptionHtml).length, all.length)} with a description, ` +
      `${pct(all.filter((x) => x.postedAt).length, all.length)} with a date, ${all.filter((x) => x.salary ?? x.compensationText).length} with stated pay.`,
  );
  const save = arg("save");
  if (save) {
    const dump = ok.flatMap((r) => r.jobs.map((job) => ({ company: r.company.name, system: r.company.atsSystem, ...job })));
    writeFileSync(save, JSON.stringify(dump, null, 1));
    console.log(`Saved ${dump.length} raw jobs to ${save}`);
  }
  if (ok.length < results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
