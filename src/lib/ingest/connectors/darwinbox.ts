import { statedSalary } from "@/lib/ingest/salary";
import type { Connector, ConnectorContext, RawJob } from "@/lib/ingest/types";
import { askJson, cleanList, compact, decodeEntities, toIso, type Sleep } from "./http";

/**
 * Darwinbox careers sites: the job list call the public page itself makes. Unofficial, so it can change.
 *
 * Titles, places, years, dates and pay only, no descriptions: Darwinbox's firewall (Cloudflare) refuses
 * our program on the call for a single job (403, checked 2026-12-24). Don't disguise the request to get
 * past that; if the list is refused one day too, the board simply fails. A board id is the company's name in the address:
 * "treebo" for treebo.darwinbox.in.
 */
export interface DarwinboxRow {
  id: string;
  title: string;
  department_name_only?: string | null;
  /** "5 - 7 Years"; empty when the company left it out. */
  experience?: string | null;
  salary_currency?: string | null;
  salary_min?: string | number | null;
  salary_max?: string | number | null;
  salary_timeframe?: string | null;
  /** "[office, ]city, state, country" for each place. */
  tool_tip_locations?: string[] | null;
  country?: string | null;
  is_remote?: number | null;
  emp_type_name?: string | null;
  /** Seconds, not milliseconds. */
  posted_on?: number | null;
  created_on?: string | null;
}

interface DarwinboxList { status?: string; data?: DarwinboxRow[] }

const PAGE_SIZE = 50;
const MAX_PAGES = 40;

export function darwinboxUrls(boardId: string) {
  if (!/^[a-z0-9-]+$/i.test(boardId)) throw new Error(`Darwinbox board "${boardId}": not a company name in a darwinbox.in address`);
  const origin = `https://${boardId}.darwinbox.in`;
  return {
    list: `${origin}/ms/candidateapi/job/alljobs?companyId=main`,
    page: (id: string) => `${origin}/ms/candidatev2/main/careers/jobDetails/${encodeURIComponent(id)}`,
  };
}

/** Offices are named by internal codes ("GGN_HQ05 # (Haryana), Gurgaon, Haryana, India"): keep city, state and country. */
export const darwinboxPlace = (place: string) => place.split(",").map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).slice(-3).join(", ");

/** Airtel ends some titles with the post's internal code: "Store Manager (BAL_DTC.Haryana_…)". */
export const darwinboxTitle = (title: string) =>
  decodeEntities(title).replace(/\s*\([^()]*_[^()]*\)\s*$/, "").replace(/\s+/g, " ").trim();

const PER: Record<string, "year" | "month" | undefined> = { annual: "year", monthly: "month" };

/** Every open job on a board, without descriptions. */
export async function listDarwinbox(ctx: ConnectorContext, boardId: string, sleep?: Sleep): Promise<DarwinboxRow[]> {
  const { list } = darwinboxUrls(boardId);
  const what = `Darwinbox board "${boardId}"`;
  const rows = new Map<string, DarwinboxRow>();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const data = await askJson<DarwinboxList>(ctx, list, what, { body: { companyId: "main", page, sort_option: "new", limit: PAGE_SIZE }, sleep });
    if (data.status !== "success" || !Array.isArray(data.data)) throw new Error(`${what}: unexpected answer`);
    for (const r of data.data) if (r.id && r.title) rows.set(r.id, r);
    if (data.data.length < PAGE_SIZE) break;
  }
  return [...rows.values()];
}

export function createDarwinbox(sleep?: Sleep): Connector {
  return {
    system: "darwinbox",
    async fetchBoard(company, ctx) {
      const urls = darwinboxUrls(company.boardId);
      return (await listDarwinbox(ctx, company.boardId, sleep)).map((r): RawJob => {
        const [location = "", ...others] = cleanList((r.tool_tip_locations ?? []).map(darwinboxPlace)) ?? [];
        return compact({
          sourceJobId: r.id,
          title: darwinboxTitle(r.title),
          url: urls.page(r.id),
          location,
          otherLocations: others.length ? others : undefined,
          country: r.country?.trim() || undefined,
          workplace: r.is_remote === 1 ? "remote" : undefined,
          experience: r.experience?.trim() || undefined,
          employmentType: r.emp_type_name?.trim() || undefined,
          postedAt: toIso(r.posted_on ? r.posted_on * 1000 : r.created_on),
          departments: cleanList([r.department_name_only]),
          salary:
            statedSalary({
              min: Number(r.salary_min),
              max: Number(r.salary_max),
              currency: r.salary_currency,
              per: PER[r.salary_timeframe?.trim().toLowerCase() ?? ""],
            }) ?? undefined,
        });
      });
    },
  };
}

export const darwinbox = createDarwinbox();
