// S0.3: find which hiring system a careers page uses, and its board id.
// Usage: npm run registry:detect -- https://company.com/careers [more URLs…]
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import type { AtsSystem } from "@/lib/ingest/types";

/** Links and embeds each hiring system leaves in a careers page. The first group is the board id. */
const PATTERNS: [AtsSystem, RegExp][] = [
  ["greenhouse", /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_(?:board|app)(?:\/js)?\?(?:[^"'\s]*&)?for=)?([a-z0-9_-]+)/i],
  ["greenhouse", /boards-api\.greenhouse\.io\/v1\/boards\/([a-z0-9_-]+)/i],
  ["lever", /jobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/i],
  ["lever", /api\.(?:eu\.)?lever\.co\/v0\/postings\/([a-z0-9_.-]+)/i],
  ["ashby", /api\.ashbyhq\.com\/posting-api\/job-board\/([a-z0-9_.%-]+)/i],
  ["smartrecruiters", /api\.smartrecruiters\.com\/v1\/companies\/([a-z0-9_-]+)/i],
  ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/i],
  ["smartrecruiters", /(?:careers|jobs)\.smartrecruiters\.com\/([a-z0-9_-]+)/i],
  ["keka", /([a-z0-9-]+)\.keka\.com\/careers/i],
  // Board id "<tenant>.wd<n>/<site>": the page address with its host suffix and language left out.
  ["workday", /([a-z0-9-]+\.wd\d+)\.myworkdayjobs\.com\/(?:wday\/cxs\/[^/"'\s]+\/)?(?:[a-z]{2}-[a-z]{2}\/)?([\w-]+)/i],
  ["darwinbox", /([a-z0-9-]+)\.darwinbox\.in/i],
  ["kula", /careers\.kula\.ai\/([a-z0-9-]+)/i],
  ["zoho-recruit", /([a-z0-9-]+)\.zohorecruit\.(?:com|in)/i],
];

/** Systems we don't read (yet), recorded so we know how much coverage each would add. */
const OTHER_SYSTEMS: [string, RegExp][] = [
  ["darwinbox", /darwinbox\.com/i],
  ["workday", /myworkdayjobs\.com|myworkdaysite\.com/i],
  ["successfactors", /successfactors\.(?:com|eu)|jobs\.sap\.com/i],
  ["oracle-taleo", /taleo\.net|oraclecloud\.com\/hcmUI/i],
  ["icims", /icims\.com/i],
  ["freshteam", /freshteam\.com/i],
  ["naukri-rms", /naukri\.com\/(?:rms|recruit)|careers\.naukri/i],
  ["phenom", /phenompeople\.com|cdn\.phenompeople/i],
  ["eightfold", /eightfold\.ai/i],
  ["hirist-or-iimjobs", /hirist\.(?:com|tech)|iimjobs\.com/i],
  ["mynexthire", /mynexthire\.com/i],
  ["pyjamahr", /pyjamahr\.com/i],
  ["turbohire", /turbohire\.co/i],
  ["ripplehire", /ripplehire\.com/i],
  ["zwayam", /zwayam\.com|infoedge\.zwayam/i],
  ["peoplestrong", /peoplestrong\.com/i],
  ["talentrecruit", /talentrecruit\.com/i],
  ["springrecruit", /springrecruit\.com|springworks\.in/i],
  ["kula", /kula\.ai/i],
  ["skillate", /skillate\.com/i],
  ["hono", /hono\.ai|honohr\.com/i],
  ["greythr", /greythr\.com/i],
  ["workable", /apply\.workable\.com|workable\.com\/(?:api|widget)/i],
  ["recruitee", /recruitee\.com/i],
  ["teamtailor", /teamtailor\.com|teamtailor-cdn/i],
  ["bamboohr", /bamboohr\.com/i],
  ["breezy", /breezy\.hr/i],
  ["jazzhr", /applytojob\.com/i],
  ["jobvite", /jobvite\.com/i],
  ["personio", /jobs\.personio\.(?:com|de)/i],
  ["rippling", /ats\.rippling\.com/i],
  ["gem", /jobs\.gem\.com/i],
  ["wellfound", /wellfound\.com|angel\.co\/company/i],
];

export function detectOtherSystem(html: string): string | null {
  for (const [name, re] of OTHER_SYSTEMS) if (re.test(html)) return name;
  return null;
}

const IGNORED_IDS = new Set(["embed", "api", "v1", "jobs", "careers", "static", "assets", "cdn", "www", "app"]);

export function detectAts(html: string): { system: AtsSystem; boardId: string } | { system: "careers-page"; boardId: null } | null {
  for (const [system, re] of PATTERNS) {
    for (const m of html.matchAll(new RegExp(re, "gi"))) {
      const id = m[2] ? `${m[1].toLowerCase()}/${m[2]}` : decodeURIComponent(m[1]);
      if (!IGNORED_IDS.has(m[1].toLowerCase()) && !/\/(wday|robots)$/.test(id)) return { system, boardId: id };
    }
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

  type Result = { name: string; domain: string; url: string; system: string; boardId: string; reason: string };
  async function check(c: Record<string, string>): Promise<Result> {
    const base = { name: c.name, domain: c.domain };
    let reason = "";
    for (const url of [`https://${c.domain}/careers`, `https://www.${c.domain}/careers`, `https://careers.${c.domain}`]) {
      try {
        const res = await politeFetch(url, { headers: { Accept: "text/html" }, redirect: "follow" });
        if (!res.ok) { reason = `HTTP ${res.status}`; continue; }
        const html = await res.text();
        const found = detectAts(html);
        if (found) return { ...base, url, system: found.system, boardId: found.boardId ?? "", reason: "" };
        const other = detectOtherSystem(html);
        if (other) return { ...base, url, system: `other:${other}`, boardId: "", reason: "" };
        return { ...base, url, system: "unknown", boardId: "", reason: "no hiring system in the page HTML" };
      } catch (err) {
        const e = err as Error & { cause?: { code?: string } };
        reason = e.name === "TimeoutError" ? "timeout" : e.cause?.code ?? e.message;
      }
    }
    return { ...base, url: "", system: "no-page", boardId: "", reason };
  }

  // At most 8 pages at a time: careers pages can be ~1 MB each.
  const results: Result[] = new Array(misses.length);
  let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < misses.length) {
      const i = next++;
      results[i] = await check(misses[i]);
    }
  }));

  const lines = ["name,domain,system,board_id,url,reason", ...results.map((r) => [r.name, r.domain, r.system, r.boardId, r.url, r.reason].join(","))];
  writeFileSync("data/registry-detected.csv", lines.join("\n") + "\n");
  const counts: Record<string, number> = {};
  for (const r of results) counts[r.system] = (counts[r.system] ?? 0) + 1;
  const reasons: Record<string, number> = {};
  for (const r of results) if (r.system === "no-page") reasons[r.reason] =(reasons[r.reason] ?? 0) + 1;
  console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join("\n"));
  console.log(`Why pages failed: ${JSON.stringify(reasons)}`);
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
