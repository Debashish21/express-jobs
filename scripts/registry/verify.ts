// S0.3: check registry candidates against public job boards and keep companies with India jobs.
// Usage: npm run registry:verify  (reads data/registry-candidates.csv, writes data/companies.csv)
import { readFileSync, writeFileSync } from "node:fs";
import { FRESHER_TITLE_RE, isIndiaLocation } from "@/lib/ingest/india";
import { darwinboxPlace, listDarwinbox } from "@/lib/ingest/connectors/darwinbox";
import { keka } from "@/lib/ingest/connectors/keka";
import { kula } from "@/lib/ingest/connectors/kula";
import { listWorkday } from "@/lib/ingest/connectors/workday";
import { createPoliteFetch } from "@/lib/ingest/polite-fetch";
import type { AtsSystem } from "@/lib/ingest/types";

export type Probed = AtsSystem & ("greenhouse" | "lever" | "ashby" | "smartrecruiters" | "keka" | "workday" | "darwinbox" | "kula");

export interface BoardStats {
  system: Probed;
  slug: string;
  total: number;
  india: number;
  fresher: boolean;
  boardName?: string;
  sample: string[];
}

interface Candidate { name: string; domain: string; slugs: string[] }

const politeFetch = createPoliteFetch();

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await politeFetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function stats(system: Probed, slug: string, jobs: { title: string; india: boolean; location: string }[], total = jobs.length, boardName?: string): BoardStats | null {
  if (total === 0) return null;
  const india = jobs.filter((j) => j.india);
  return {
    system, slug, total, india: india.length, boardName,
    fresher: india.some((j) => FRESHER_TITLE_RE.test(j.title)),
    sample: [...new Set(india.map((j) => j.location))].slice(0, 3),
  };
}

export const PROBES: Record<Probed, (slug: string) => Promise<BoardStats | null>> = {
  async greenhouse(slug) {
    const data = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`)) as
      { jobs?: { title: string; location?: { name?: string } }[] } | null;
    if (!data?.jobs) return null;
    return stats("greenhouse", slug, data.jobs.map((j) => ({
      title: j.title, location: j.location?.name ?? "", india: isIndiaLocation(j.location?.name),
    })));
  },
  async lever(slug) {
    const data = (await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`)) as
      { text: string; country?: string; categories?: { location?: string; allLocations?: string[] } }[] | null;
    if (!Array.isArray(data)) return null;
    return stats("lever", slug, data.map((j) => ({
      title: j.text,
      location: j.categories?.location ?? "",
      india: isIndiaLocation(j.country, j.categories?.location, ...(j.categories?.allLocations ?? [])),
    })));
  },
  async ashby(slug) {
    const data = (await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`)) as
      { jobs?: { title: string; location?: string; secondaryLocations?: { location?: string }[]; address?: { postalAddress?: { addressCountry?: string } } }[] } | null;
    if (!data?.jobs) return null;
    return stats("ashby", slug, data.jobs.map((j) => ({
      title: j.title,
      location: j.location ?? "",
      india: isIndiaLocation(j.location, j.address?.postalAddress?.addressCountry, ...(j.secondaryLocations ?? []).map((s) => s.location)),
    })));
  },
  async smartrecruiters(slug) {
    // Unknown companies return 200 with nothing found, so a zero total counts as a miss.
    const all = (await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=1`)) as { totalFound?: number } | null;
    if (!all?.totalFound) return null;
    const india = (await getJson(`https://api.smartrecruiters.com/v1/companies/${slug}/postings?country=in&limit=100`)) as
      { totalFound?: number; content?: { name: string; company?: { name?: string }; location?: { city?: string } }[] } | null;
    const content = india?.content ?? [];
    return {
      system: "smartrecruiters", slug, total: all.totalFound, india: india?.totalFound ?? 0,
      boardName: content[0]?.company?.name,
      fresher: content.some((j) => FRESHER_TITLE_RE.test(j.name)),
      sample: [...new Set(content.map((j) => j.location?.city ?? ""))].filter(Boolean).slice(0, 3),
    };
  },
  async keka(slug) {
    try {
      const company = { id: slug, name: slug, domain: slug, atsSystem: "keka" as const, boardId: slug, careersUrl: null };
      const jobs = await keka.fetchBoard(company, { fetch: politeFetch });
      return stats("keka", slug, jobs.map((j) => ({
        title: j.title, location: j.location, india: isIndiaLocation(j.location, ...(j.otherLocations ?? [])),
      })));
    } catch {
      return null; // no such company on Keka, or no job list on its page
    }
  },
  async kula(slug) {
    try {
      const jobs = await kula.fetchBoard({ id: slug, name: slug, domain: slug, atsSystem: "kula", boardId: slug, careersUrl: null }, { fetch: politeFetch });
      return stats("kula", slug, jobs.map((j) => ({
        title: j.title, location: j.location.split(",")[0], india: isIndiaLocation(j.location, ...(j.otherLocations ?? [])),
      })));
    } catch {
      return null; // no such company on Kula
    }
  },
  async workday(slug) {
    if (!slug.includes("/")) return null; // needs "<tenant>.wd<n>/<site>", which can't be guessed from a name
    try {
      const { total, india } = await listWorkday({ fetch: politeFetch }, slug);
      const board = stats("workday", slug, india.map((j) => ({ title: j.title, location: j.locationsText ?? "", india: true })), total);
      return board && { ...board, sample: board.sample.filter((s) => !/^\d+ locations$/i.test(s)) };
    } catch {
      return null;
    }
  },
  async darwinbox(slug) {
    try {
      const jobs = await listDarwinbox({ fetch: politeFetch }, slug);
      return stats("darwinbox", slug, jobs.map((j) => {
        const places = (j.tool_tip_locations ?? []).map(darwinboxPlace);
        return { title: j.title, location: places[0]?.split(",")[0] ?? "", india: isIndiaLocation(j.country, ...places) };
      }));
    } catch {
      return null; // no such company on Darwinbox
    }
  },
};

const CAREERS_URL: Record<Probed, (slug: string) => string> = {
  greenhouse: (s) => `https://boards.greenhouse.io/${s}`,
  lever: (s) => `https://jobs.lever.co/${s}`,
  ashby: (s) => `https://jobs.ashbyhq.com/${s}`,
  smartrecruiters: (s) => `https://careers.smartrecruiters.com/${s}`,
  keka: (s) => `https://${s}.keka.com/careers/`,
  workday: (s) => `https://${s.replace("/", ".myworkdayjobs.com/")}`,
  darwinbox: (s) => `https://${s}.darwinbox.in/ms/candidatev2/main/careers/allJobs`,
  kula: (s) => `https://careers.kula.ai/${s}`,
};

function readCandidates(path: string): Candidate[] {
  const [, ...lines] = readFileSync(path, "utf8").trim().split("\n");
  return lines.filter(Boolean).map((line) => {
    const [name, domain, slugs] = line.split(",").map((s) => s.trim());
    return { name, domain, slugs: slugs.split("|").filter(Boolean) };
  });
}

const csvCell = (v: string | number | boolean) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const candidates = readCandidates("data/registry-candidates.csv");
  const systems = Object.keys(PROBES) as Probed[];
  console.log(`Checking ${candidates.length} candidates on ${systems.join(", ")}…`);

  let done = 0;
  const results = await Promise.all(candidates.map(async (c) => {
    const hits = (await Promise.all(c.slugs.flatMap((slug) => systems.map((sys) => PROBES[sys](slug))))).filter(
      (s): s is BoardStats => s !== null,
    );
    done += 1;
    if (done % 25 === 0) console.log(`  ${done}/${candidates.length}`);
    // The board with the most India jobs wins when a company shows up on several.
    const best = hits.filter((h) => h.india > 0).sort((a, b) => b.india - a.india)[0];
    return { candidate: c, best, hits };
  }));

  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set<string>();
  const rows = results
    .filter((r) => r.best && !seen.has(r.candidate.domain) && seen.add(r.candidate.domain))
    .sort((a, b) => b.best!.india - a.best!.india);

  const header = "name,domain,ats_system,board_id,careers_url,hires_in_india,segments,india_jobs,total_jobs,board_name,sample_locations,verified_at";
  const body = rows.map(({ candidate: c, best: b }) => [
    c.name, c.domain, b!.system, b!.slug, CAREERS_URL[b!.system](b!.slug), true,
    b!.fresher ? "F|S" : "S", b!.india, b!.total, b!.boardName ?? "", b!.sample.join(" / "), today,
  ].map(csvCell).join(","));
  writeFileSync("data/companies.csv", [header, ...body].join("\n") + "\n");

  const onlyAbroad = results.filter((r) => !r.best && r.hits.length > 0).map((r) => r.candidate.name);
  const bySystem = Object.fromEntries(systems.map((s) => [s, rows.filter((r) => r.best!.system === s).length]));
  console.log(`\nWith India jobs: ${rows.length} companies, ${rows.reduce((n, r) => n + r.best!.india, 0)} India jobs`);
  console.log(`By system: ${JSON.stringify(bySystem)}`);
  console.log(`On a board but no India jobs (${onlyAbroad.length}): ${onlyAbroad.join(", ")}`);
  console.log(`Not found on any board: ${results.filter((r) => r.hits.length === 0).length}`);
}

if (process.argv[1]?.endsWith("verify.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
