// S0.3: find which hiring system a careers page uses, and its board id.
// Usage: npm run registry:detect -- https://company.com/careers [more URLs…]
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import type { AtsSystem } from "@/lib/ingest/types";

/** Links and embeds each hiring system leaves in a careers page. The first group is the board id. */
const PATTERNS: [AtsSystem, RegExp][] = [
  ["greenhouse", /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/i],
  ["greenhouse", /boards-api\.greenhouse\.io\/v1\/boards\/([a-z0-9_-]+)/i],
  ["lever", /jobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/i],
  ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/i],
  ["smartrecruiters", /(?:careers|jobs)\.smartrecruiters\.com\/([a-z0-9_-]+)/i],
  ["keka", /([a-z0-9-]+)\.keka\.com\/careers/i],
  ["zoho-recruit", /([a-z0-9-]+)\.zohorecruit\.(?:com|in)/i],
];

/** Systems we don't read (yet), recorded so we know how much coverage each would add. */
const OTHER_SYSTEMS: [string, RegExp][] = [
  ["darwinbox", /darwinbox\.(?:in|com)/i],
  ["workday", /myworkdayjobs\.com|myworkdaysite\.com/i],
  ["successfactors", /successfactors\.(?:com|eu)|jobs\.sap\.com/i],
  ["oracle-taleo", /taleo\.net|oraclecloud\.com\/hcmUI/i],
  ["icims", /icims\.com/i],
  ["freshteam", /freshteam\.com/i],
  ["naukri-rms", /naukri\.com\/(?:rms|recruit)|careers\.naukri/i],
  ["phenom", /phenompeople\.com|cdn\.phenompeople/i],
  ["eightfold", /eightfold\.ai/i],
  ["hirist-or-iimjobs", /hirist\.(?:com|tech)|iimjobs\.com/i],
  ["wellfound", /wellfound\.com|angel\.co\/company/i],
];

export function detectOtherSystem(html: string): string | null {
  for (const [name, re] of OTHER_SYSTEMS) if (re.test(html)) return name;
  return null;
}

const IGNORED_IDS = new Set(["embed", "api", "v1", "jobs", "careers", "static", "assets"]);

export function detectAts(html: string): { system: AtsSystem; boardId: string } | { system: "careers-page"; boardId: null } | null {
  for (const [system, re] of PATTERNS) {
    const m = html.match(re);
    if (m && !IGNORED_IDS.has(m[1].toLowerCase())) return { system, boardId: decodeURIComponent(m[1]) };
  }
  // No known system, but the page marks up its jobs: crawlable as a careers page.
  if (/"@type"\s*:\s*"JobPosting"/i.test(html)) return { system: "careers-page", boardId: null };
  return null;
}

/** Every candidate not yet in data/companies.csv, checked at <domain>/careers. */
async function checkMisses() {
  const { readFileSync, writeFileSync } = await import("node:fs");
  const { parseCsv } = await import("./sync");
  const known = new Set(parseCsv(readFileSync("data/companies.csv", "utf8")).map((r) => r.domain));
  const misses = parseCsv(readFileSync("data/registry-candidates.csv", "utf8")).filter((c) => !known.has(c.domain));
  const politeFetch = createPoliteFetch({ timeoutMs: 15_000 });
  console.log(`Checking careers pages of ${misses.length} companies…`);

  const results = await Promise.all(misses.map(async (c) => {
    for (const url of [`https://${c.domain}/careers`, `https://www.${c.domain}/careers`, `https://careers.${c.domain}`]) {
      try {
        const res = await politeFetch(url, { headers: { Accept: "text/html" }, redirect: "follow" });
        if (!res.ok) continue;
        const html = await res.text();
        const found = detectAts(html);
        if (found) return { name: c.name, domain: c.domain, url, system: found.system, boardId: found.boardId ?? "" };
        const other = detectOtherSystem(html);
        if (other) return { name: c.name, domain: c.domain, url, system: `other:${other}`, boardId: "" };
        return { name: c.name, domain: c.domain, url, system: "unknown", boardId: "" };
      } catch {
        // try the next URL
      }
    }
    return { name: c.name, domain: c.domain, url: "", system: "no-page", boardId: "" };
  }));

  const lines = ["name,domain,system,board_id,url", ...results.map((r) => [r.name, r.domain, r.system, r.boardId, r.url].join(","))];
  writeFileSync("data/registry-detected.csv", lines.join("\n") + "\n");
  const counts: Record<string, number> = {};
  for (const r of results) counts[r.system] = (counts[r.system] ?? 0) + 1;
  console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join("\n"));
  console.log("Written to data/registry-detected.csv");
}

async function main() {
  if (process.argv.includes("--misses")) return checkMisses();
  const urls = process.argv.slice(2);
  if (urls.length === 0) {
    console.log("Usage: npm run registry:detect -- https://company.com/careers [more URLs…]");
    return;
  }
  const politeFetch = createPoliteFetch();
  for (const url of urls) {
    try {
      const res = await politeFetch(url, { headers: { Accept: "text/html" } });
      const found = detectAts(await res.text());
      console.log(found ? `${url} → ${found.system}${found.boardId ? ` (${found.boardId})` : ""}` : `${url} → not found (HTTP ${res.status})`);
    } catch (err) {
      console.log(`${url} → error: ${err instanceof Error ? err.message : err}`);
    }
  }
}

if (process.argv[1]?.endsWith("detect.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
