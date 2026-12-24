import { isIndiaLocation } from "@/lib/ingest/india";
import type { Connector, ConnectorContext, KnownJob, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, dueForRefresh, toIso } from "./http";

/**
 * Workday career sites: the JSON calls the public page itself makes. Unofficial, so they can change.
 * Workday's terms on automated reading are an open legal question: see "Before launch" in README.md.
 *
 * A board id is "<tenant>.<data centre>/<site>", e.g. "adobe.wd5/external_experienced".
 */
interface FacetValue { descriptor?: string; id?: string; count?: number; facetParameter?: string; values?: FacetValue[] }

export interface WorkdayPosting {
  title: string;
  externalPath: string;
  /** One place, or "3 Locations". */
  locationsText?: string;
  remoteType?: string;
}

interface WorkdayList { total?: number; jobPostings?: WorkdayPosting[]; facets?: FacetValue[] }

interface WorkdayDetail {
  jobPostingInfo?: { jobDescription?: string; location?: string; additionalLocations?: string[]; startDate?: string; timeType?: string };
}

const PAGE_SIZE = 20; // Workday refuses more.
const MAX_PAGES = 150;
/** Descriptions read per company per run (one request each, one a second). A bigger board fills up over a few days. */
export const MAX_DETAILS = 300;
const RETRY_WAIT_MS = 15_000;

export function workdayUrls(boardId: string) {
  const [host, site] = boardId.split("/");
  if (!/^[a-z0-9-]+\.wd\d+$/i.test(host) || !/^[\w-]+$/.test(site ?? "")) throw new Error(`Workday board "${boardId}": not a "<tenant>.wd<n>/<site>" id`);
  const origin = `https://${host}.myworkdayjobs.com`;
  return { api: `${origin}/wday/cxs/${host.split(".")[0]}/${site}`, page: `${origin}/${site}` };
}

/** Its id for the job: what follows the last "_" in the address ("…/KYC-Processing-Analyst_JR-0000126442-1"). */
export const workdayJobId = (externalPath: string) => externalPath.slice(externalPath.lastIndexOf("_") + 1).split("/").pop()!;

/** The filter for India: the country when the site offers it, else every Indian place in its list of locations. */
export function indiaFacet(facets: FacetValue[] = []): Record<string, string[]> | null {
  const places: Record<string, string[]> = {};
  let country: Record<string, string[]> | null = null;
  const walk = (group: FacetValue) => {
    for (const v of group.values ?? []) {
      if (v.facetParameter) walk(v);
      else if (v.id && group.facetParameter && /location|country/i.test(group.facetParameter)) {
        if (/^(india|ind)$/i.test(v.descriptor?.trim() ?? "")) country ??= { [group.facetParameter]: [v.id] };
        else if (isIndiaLocation(v.descriptor)) (places[group.facetParameter] ??= []).push(v.id);
      }
    }
  };
  facets.forEach(walk);
  if (country) return country;
  // One group only: Workday combines two groups with "and".
  const [key] = Object.keys(places).sort((a, b) => Number(b === "locations") - Number(a === "locations"));
  return key ? { [key]: places[key] } : null;
}

type Sleep = (ms: number) => Promise<void>;

/** One retry after a pause when Workday says "too many requests"; anything else that fails is an error. */
async function getWorkday<T>(ctx: ConnectorContext, url: string, what: string, body?: unknown, sleep: Sleep = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  const init: RequestInit | undefined = body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined;
  for (let attempt = 0; ; attempt += 1) {
    let res: Response;
    try {
      res = await ctx.fetch(url, init);
    } catch (err) {
      throw new Error(`${what}: request failed (${err instanceof Error ? err.message : String(err)})`);
    }
    if (res.status === 429 && attempt === 0) {
      const asked = Number(res.headers.get("retry-after")) * 1000;
      await sleep(Math.min(asked > 0 ? asked : RETRY_WAIT_MS, 60_000));
      continue;
    }
    if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error(`${what}: response was not JSON`);
    }
  }
}

/** The India postings on a board (titles and addresses, no descriptions), and the board's total. */
export async function listWorkday(ctx: ConnectorContext, boardId: string, sleep?: Sleep): Promise<{ total: number; india: WorkdayPosting[] }> {
  const { api } = workdayUrls(boardId);
  const what = `Workday board "${boardId}"`;
  const ask = (appliedFacets: Record<string, string[]>, offset: number) =>
    getWorkday<WorkdayList>(ctx, `${api}/jobs`, what, { appliedFacets, limit: PAGE_SIZE, offset, searchText: "" }, sleep);

  const all = await ask({}, 0);
  if (!Array.isArray(all.jobPostings)) throw new Error(`${what}: unexpected answer`);
  const facet = indiaFacet(all.facets);
  if (!facet) return { total: all.total ?? 0, india: [] };

  const india = new Map<string, WorkdayPosting>();
  let expected = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const data = await ask(facet, page * PAGE_SIZE);
    // Only the first page gives a reliable total.
    if (page === 0) expected = data.total ?? 0;
    const batch = data.jobPostings ?? [];
    for (const p of batch) if (p.externalPath && p.title) india.set(p.externalPath, p);
    if (batch.length < PAGE_SIZE || (page + 1) * PAGE_SIZE >= expected) break;
  }
  return { total: all.total ?? 0, india: [...india.values()] };
}

const workplaceOf = (remoteType?: string): RawJob["workplace"] =>
  !remoteType ? undefined : /hybrid|flex/i.test(remoteType) ? "hybrid" : /remote|virtual/i.test(remoteType) && !/not|non/i.test(remoteType) ? "remote" : /site|office/i.test(remoteType) ? "onsite" : undefined;

export function createWorkday(sleep?: Sleep): Connector {
  return {
    system: "workday",
    async fetchBoard(company, ctx, known) {
      const today = ctx.now?.() ?? new Date();
      const { api, page } = workdayUrls(company.boardId);
      const { india } = await listWorkday(ctx, company.boardId, sleep);

      const build = (p: WorkdayPosting, d: { places: string[]; postedAt: string | null; html: string; timeType?: string }): RawJob =>
        compact({
          sourceJobId: workdayJobId(p.externalPath),
          title: p.title.trim(),
          url: `${page}${p.externalPath}`,
          location: d.places[0] ?? "",
          otherLocations: d.places.length > 1 ? d.places.slice(1) : undefined,
          country: "IN", // Workday's own filter said so, even for a site named only "DLF Downtown".
          workplace: workplaceOf(p.remoteType),
          employmentType: d.timeType,
          postedAt: d.postedAt,
          descriptionHtml: d.html,
        });
      const fromSaved = (p: WorkdayPosting, s: KnownJob) =>
        build(p, { places: (s.location ?? "").split("; ").filter(Boolean), postedAt: s.postedAt, html: s.descriptionHtml ?? "" });

      const jobs: RawJob[] = [];
      let details = 0;
      let refused = 0;
      let lastError: unknown;
      // New jobs first, so the daily limit goes to them before the weekly refresh of saved ones.
      const savedOf = (p: WorkdayPosting) => {
        const s = known?.get(workdayJobId(p.externalPath));
        return s?.descriptionHtml ? s : undefined;
      };
      for (const p of [...india].sort((a, b) => Number(Boolean(savedOf(a))) - Number(Boolean(savedOf(b))))) {
        const saved = savedOf(p);
        const wanted = !saved || dueForRefresh(workdayJobId(p.externalPath), today);
        // Three refusals in a row: stop asking and keep what we have.
        if (wanted && details < MAX_DETAILS && refused < 3) {
          details += 1;
          try {
            const info = (await getWorkday<WorkdayDetail>(ctx, `${api}${p.externalPath}`, `Workday job ${p.externalPath}`, undefined, sleep)).jobPostingInfo;
            refused = 0;
            if (info?.jobDescription) {
              jobs.push(build(p, {
                places: cleanList([info.location, ...(info.additionalLocations ?? [])]) ?? [],
                postedAt: toIso(info.startDate),
                html: info.jobDescription,
                timeType: info.timeType,
              }));
              continue;
            }
          } catch (err) {
            refused += 1;
            lastError = err;
          }
        }
        // Still on the board: a saved job stays open on its saved details. A new one waits for the next run.
        if (saved) jobs.push(fromSaved(p, saved));
      }
      if (india.length > 0 && jobs.length === 0 && lastError) throw lastError;
      return jobs;
    },
  };
}

export const workday = createWorkday();
