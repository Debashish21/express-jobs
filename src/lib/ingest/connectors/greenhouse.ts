import type { Connector, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, decodeEntities, getJson, toIso } from "./http";

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string } | null;
  offices?: Array<{ name?: string; location?: string | null }>;
  departments?: Array<{ name?: string }>;
  first_published?: string | null;
  updated_at?: string | null;
  /** HTML, entity-escaped. */
  content?: string | null;
}

/** Greenhouse public Job Board API: one request returns every open job with its description. */
export const greenhouse: Connector = {
  system: "greenhouse",
  async fetchBoard(company, ctx) {
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(company.boardId)}/jobs?content=true`;
    const data = await getJson<{ jobs?: GreenhouseJob[] }>(ctx, url, `Greenhouse board "${company.boardId}"`);

    return (data.jobs ?? []).map((job): RawJob => {
      const location = job.location?.name?.trim() ?? "";
      return compact({
        sourceJobId: String(job.id),
        title: job.title.trim(),
        url: job.absolute_url,
        location,
        // Office names are often teams ("Corporate"), so only their locations count.
        otherLocations: cleanList((job.offices ?? []).map((o) => o.location), location),
        postedAt: toIso(job.first_published ?? job.updated_at),
        descriptionHtml: job.content ? decodeEntities(job.content) : undefined,
        departments: cleanList((job.departments ?? []).map((d) => d.name)),
      });
    });
  },
};
