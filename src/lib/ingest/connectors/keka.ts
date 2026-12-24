import type { Connector, ConnectorContext, RawJob } from "@/lib/ingest/types";
import { isIndiaLocation } from "@/lib/ingest/india";
import { htmlToText } from "@/lib/ingest/normalise/text";
import { statedSalary } from "@/lib/ingest/salary";
import { cleanList, compact, decodeEntities, getJson, toIso } from "./http";

interface KekaLocation {
  name?: string | null;
  city?: string | null;
  countryCode?: string | null;
  countryName?: string | null;
}

interface KekaJob {
  id: number | string;
  title: string;
  description?: string | null;
  departmentName?: string | null;
  jobLocations?: KekaLocation[] | null;
  /** Free text: "2 - 4 Years", "3-5", "Fresher". */
  experience?: string | null;
  publishedOn?: string | null;
  salaryRange?: { minimum?: number; maximum?: number; currency?: string; salaryPeriod?: number } | null;
}

/** The careers page names its job list by an id: `/ats/documents/<id>/careerportal/…`. */
const PORTAL_ID = /\/ats\/documents\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\//i;

async function portalId(ctx: ConnectorContext, base: string, what: string): Promise<string> {
  let res: Response;
  try {
    res = await ctx.fetch(`${base}/`, { headers: { Accept: "text/html" } });
  } catch (err) {
    throw new Error(`${what}: request failed (${err instanceof Error ? err.message : String(err)})`);
  }
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  const id = (await res.text()).match(PORTAL_ID)?.[1];
  if (!id) throw new Error(`${what}: no job list on the careers page`);
  return id;
}

const placeOf = (l: KekaLocation) =>
  [l.city?.trim() || l.name?.trim(), l.countryName?.trim() || l.countryCode?.trim()].filter(Boolean).join(", ");

const LOCATION_LINE = /\blocations?\s*[:\-–]\s*(.{2,80})/i;

/**
 * About a quarter of Keka jobs leave the location field empty and write the place in the description
 * ("Job Location: Whitefield, Bangalore") or the title ("Manager (Jodhpur)"). A stated place wins over
 * the title, also when it's abroad. Nothing stated: empty, and the job is left out rather than guessed.
 */
export function statedPlace(title: string, descriptionHtml: string): string {
  const line = htmlToText(descriptionHtml).match(LOCATION_LINE)?.[1].replace(/^[•\s]+/, "").trim();
  if (line) return line;
  const parts = decodeEntities(title).split(/[()|]|\s[-–]|[-–]\s/).map((p) => p.trim());
  return parts.filter((p) => isIndiaLocation(p)).join(", ");
}

/** Keka's `salaryPeriod`; 0 means the company didn't choose one. */
const PER: Record<number, "month" | "year" | undefined> = { 3: "month", 4: "year" };

/**
 * Keka careers pages: the page gives the id of its public job list, and one more request returns every
 * open job with its description. Keka's robots.txt allows /careers.
 *
 * The list also carries the pay range the company entered, which its own job page may not show.
 * We show it (owner's decision, 2026-12-24); see "Before launch" in README.md.
 */
export const keka: Connector = {
  system: "keka",
  async fetchBoard(company, ctx) {
    const base = `https://${encodeURIComponent(company.boardId)}.keka.com/careers`;
    const what = `Keka board "${company.boardId}"`;
    const id = await portalId(ctx, base, what);
    const data = await getJson<KekaJob[]>(ctx, `${base}/api/embedjobs/default/active/${id}`, what);
    if (!Array.isArray(data)) throw new Error(`${what}: unexpected answer`);

    return data.map((job): RawJob => {
      const places = cleanList((job.jobLocations ?? []).map(placeOf)) ?? [];
      const [location = statedPlace(job.title, job.description ?? ""), ...others] = places;
      return compact({
        sourceJobId: String(job.id),
        title: job.title.trim(),
        url: `${base}/jobdetails/${encodeURIComponent(String(job.id))}`,
        location,
        otherLocations: others.length ? others : undefined,
        experience: job.experience?.trim() || undefined,
        postedAt: toIso(job.publishedOn),
        descriptionHtml: job.description ?? undefined,
        departments: cleanList([job.departmentName]),
        salary:
          statedSalary({
            min: job.salaryRange?.minimum,
            max: job.salaryRange?.maximum,
            currency: job.salaryRange?.currency,
            per: PER[job.salaryRange?.salaryPeriod ?? 0],
          }) ?? undefined,
      });
    });
  },
};
