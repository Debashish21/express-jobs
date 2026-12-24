// S0.3b: open careers pages in a hidden Chrome and read the calls they make, for companies whose
// hiring system isn't in the page's HTML. Only reads pages anyone can see: no logins, clicks or forms.
// Usage: npm run registry:scan            (the "unknown" rows of data/registry-detected.csv)
//        npm run registry:scan -- URL…    (just these pages)
// Writes data/registry-scanned.csv. Never touches data/companies.csv or the database.
import { readFileSync, writeFileSync } from "node:fs";
import { openBrowser, type Browser, type PageView } from "./browser";
import { detectAts, detectOtherSystem } from "./detect";
import { parseCsv } from "./sync";
import { PROBES, type Probed } from "./verify";

const PAGES_AT_ONCE = 8; // different companies, so each site still sees one page at a time

export interface Finding { system: string; boardId: string; evidence: string }

const JOB_WORDS = /job|opening|career|vacanc|position|requisition|posting/i;
const NOT_JOBS = /\.(?:json|js|css|svg|png|jpe?g|webp|woff2?|lottie)(?:$|\?)|google|facebook|linkedin|doubleclick|clarity|segment|hotjar|hubspot|sentry|page-data|_next\/data|_rsc=/i;
const withoutQuery = (url: string) => url.split(/[?#]/)[0];

/** What a page's address, links, calls and HTML say about where its jobs come from. */
export function readPage(page: PageView): Finding | null {
  const urls = [page.url, ...page.links.map((l) => l.url), ...page.calls.map((c) => c.url)];
  const urlText = urls.join("\n");
  const found = detectAts(urlText) ?? detectAts(page.html);
  if (found && found.system !== "careers-page") {
    return { system: found.system, boardId: found.boardId ?? "", evidence: withoutQuery(urls.find((u) => u.includes(found.boardId ?? "")) ?? page.url) };
  }
  // Only from addresses: page text can name another hiring system in passing.
  const other = detectOtherSystem(urlText);
  if (other) return { system: `other:${other}`, boardId: "", evidence: withoutQuery(urls.find((u) => detectOtherSystem(u) === other) ?? "") };
  if (found) return { system: "careers-page", boardId: "", evidence: withoutQuery(page.url) };
  const own = page.calls.find((c) => c.data && !NOT_JOBS.test(c.url) && JOB_WORDS.test(withoutQuery(c.url)));
  return own ? { system: "own-api", boardId: "", evidence: withoutQuery(own.url) } : null;
}

const LIST_TEXT = /\b(?:open(?:ings?| positions?| roles?| jobs?)|current openings|(?:view|see|all|browse|explore|find|search)\b.*\b(?:jobs?|roles?|openings?|positions?|opportunit(?:y|ies))|job openings|join us|apply now)\b/i;
const LIST_URL = /job|opening|vacanc|positions|open-roles/i;
const ELSEWHERE = /linkedin\.com|naukri\.com|instahyre\.com|indeed\.|glassdoor|facebook|instagram|twitter|x\.com|youtube|medium\.com|forms\.gle|docs\.google|notion\./i;

/** The link most likely to lead to the job list, when the first page doesn't show it. */
export function jobListLink(page: PageView): string | null {
  const here = withoutQuery(page.url).replace(/\/$/, "");
  const score = (l: { url: string; text: string }) => (LIST_TEXT.test(l.text) ? 2 : 0) + (LIST_URL.test(withoutQuery(l.url)) ? 1 : 0);
  const best = page.links
    .filter((l) => /^https?:/.test(l.url) && !ELSEWHERE.test(l.url) && withoutQuery(l.url).replace(/\/$/, "") !== here)
    .sort((a, b) => score(b) - score(a))[0];
  return best && score(best) > 0 ? best.url : null;
}

interface Row extends Finding { name: string; domain: string; url: string; india: number | ""; total: number | ""; sample: string }

async function scanOne(browser: Browser, c: { name: string; domain: string; url: string }): Promise<Row> {
  const row: Row = { ...c, system: "unknown", boardId: "", evidence: "", india: "", total: "", sample: "" };
  try {
    const first = await browser.view(c.url);
    let finding = readPage(first);
    // Only a supported or named system settles it; otherwise look one page further, at the job list.
    if (!finding || finding.system === "own-api") {
      const next = jobListLink(first);
      if (next) finding = (await browser.view(next).then(readPage).catch(() => null)) ?? finding;
    }
    if (finding) Object.assign(row, finding);
    if (row.system in PROBES) {
      const board = await PROBES[row.system as Probed](row.boardId);
      Object.assign(row, { india: board?.india ?? 0, total: board?.total ?? 0, sample: board?.sample.join(" / ") ?? "" });
    }
  } catch (err) {
    Object.assign(row, { system: "error", evidence: (err as Error).message });
  }
  return row;
}

const csvCell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

async function main() {
  const asked = process.argv.slice(2);
  const targets = asked.length
    ? asked.map((url) => ({ name: new URL(url).host, domain: new URL(url).host, url }))
    : parseCsv(readFileSync("data/registry-detected.csv", "utf8")).filter((r) => r.system === "unknown").map(({ name, domain, url }) => ({ name, domain, url }));

  console.log(`Opening ${targets.length} careers pages…`);
  const browser = await openBrowser();
  const rows: Row[] = new Array(targets.length);
  let next = 0;
  let done = 0;
  try {
    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, async () => {
      while (next < targets.length) {
        const i = next++;
        rows[i] = await scanOne(browser, targets[i]);
        done += 1;
        const r = rows[i];
        console.log(`${done}/${targets.length} ${r.name}: ${r.system}${r.boardId ? ` (${r.boardId}), ${r.india} India jobs of ${r.total}` : ""} ${r.evidence.slice(0, 110)}`);
      }
    }));
  } finally {
    await browser.close();
  }

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.system, (counts.get(r.system) ?? 0) + 1);
  console.log(`\n${[...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join("\n")}`);
  if (asked.length) return;
  const cols = ["name", "domain", "system", "boardId", "india", "total", "sample", "url", "evidence"] as const;
  writeFileSync("data/registry-scanned.csv", [cols.join(","), ...rows.map((r) => cols.map((k) => csvCell(r[k])).join(","))].join("\n") + "\n");
  console.log("Written to data/registry-scanned.csv");
}

if (process.argv[1]?.endsWith("scan.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
