import type { ConnectorContext, Connector, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, dueForRefresh, getJson, notePartlyRead, sameInstant, toIso } from "./http";

interface SrLocation {
  city?: string;
  region?: string;
  country?: string;
  remote?: boolean;
  hybrid?: boolean;
  fullLocation?: string;
}

interface SrPosting {
  id: string;
  name: string;
  releasedDate?: string;
  company?: { identifier?: string };
  location?: SrLocation;
  department?: { label?: string };
  function?: { label?: string };
  experienceLevel?: { label?: string };
  typeOfEmployment?: { label?: string };
}

interface SrDetail extends SrPosting {
  postingUrl?: string;
  applyUrl?: string;
  jobAd?: { sections?: Record<string, { title?: string; text?: string } | undefined> };
}

const PAGE_SIZE = 100;
/** A safety stop: 50 pages is 5,000 jobs, far above any board we track. */
const MAX_PAGES = 50;
const SECTION_ORDER = ["companyDescription", "jobDescription", "qualifications", "additionalInformation"];

function srDescription(detail: SrDetail | null): string | undefined {
  const sections = detail?.jobAd?.sections;
  if (!sections) return undefined;
  const html = SECTION_ORDER.map((key) => sections[key])
    .filter((s): s is { title?: string; text?: string } => Boolean(s?.text))
    .map((s) => `<h3>${s.title ?? ""}</h3>${s.text}`)
    .join("\n");
  return html || undefined;
}

function srLocation(loc: SrLocation | undefined): string {
  if (!loc) return "";
  return loc.fullLocation?.trim() || [loc.city, loc.region, loc.country?.toUpperCase()].filter(Boolean).join(", ");
}

async function fetchDetail(ctx: ConnectorContext, boardId: string, id: string, onError: (err: unknown) => void): Promise<SrDetail | null> {
  const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(boardId)}/postings/${encodeURIComponent(id)}`;
  try {
    return await getJson<SrDetail>(ctx, url, `SmartRecruiters posting ${id}`);
  } catch (err) {
    onError(err);
    // The list already proved the job is open; a missing description shouldn't drop it.
    return null;
  }
}

/**
 * SmartRecruiters public Posting API. The list is filtered to India and paged; descriptions need
 * one more request per posting, which the polite fetch spaces out to 1 per second.
 *
 * That per-posting request is most of the daily run (Bosch alone has ~650), so a job we already
 * saved reuses its saved details while its release date is unchanged. Each saved job is still
 * fetched again once a week (see `dueForRefresh`), which catches edited descriptions.
 */
export const smartrecruiters: Connector = {
  system: "smartrecruiters",
  async fetchBoard(company, ctx, known) {
    const today = ctx.now?.() ?? new Date();
    const base = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company.boardId)}/postings`;
    const postings: SrPosting[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const url = `${base}?country=in&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`;
      const data = await getJson<{ totalFound?: number; content?: SrPosting[] }>(
        ctx,
        url,
        `SmartRecruiters board "${company.boardId}"`,
      );
      const batch = data.content ?? [];
      postings.push(...batch);
      if (batch.length < PAGE_SIZE || postings.length >= (data.totalFound ?? 0)) break;
    }

    const jobs: RawJob[] = [];
    let asked = 0;
    const errors: unknown[] = [];
    for (const p of postings) {
      const postedAt = toIso(p.releasedDate);
      const saved = known?.get(p.id);
      const reuse = saved?.descriptionHtml && sameInstant(saved.postedAt, postedAt) && !dueForRefresh(p.id, today) ? saved : undefined;
      if (!reuse) asked += 1;
      const detail = reuse ? null : await fetchDetail(ctx, company.boardId, p.id, (err) => errors.push(err));
      const loc = detail?.location ?? p.location;
      const identifier = p.company?.identifier ?? company.boardId;
      const workplace = loc?.remote ? "remote" : loc?.hybrid ? "hybrid" : loc ? "onsite" : undefined;
      jobs.push(
        compact({
          sourceJobId: p.id,
          title: p.name.trim(),
          url:
            detail?.postingUrl ??
            reuse?.url ??
            `https://jobs.smartrecruiters.com/${encodeURIComponent(identifier)}/${encodeURIComponent(p.id)}`,
          // A saved apply link equal to the listing link was the normaliser's default, not the source's.
          applyUrl: detail?.applyUrl ?? (reuse?.applyUrl && reuse.applyUrl !== reuse.url ? reuse.applyUrl : undefined),
          location: srLocation(loc),
          country: loc?.country?.toUpperCase(),
          workplace,
          experienceLevel: p.experienceLevel?.label,
          employmentType: p.typeOfEmployment?.label,
          postedAt,
          descriptionHtml: srDescription(detail) ?? saved?.descriptionHtml ?? undefined,
          departments: cleanList([p.department?.label, p.function?.label]),
        }),
      );
    }
    notePartlyRead(ctx, errors.length, asked, errors.at(-1));
    return jobs;
  },
};
