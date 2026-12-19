import type { Connector, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, getJson, toIso } from "./http";

interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  applyUrl?: string;
  location?: string;
  secondaryLocations?: Array<{ location?: string }>;
  address?: { postalAddress?: { addressCountry?: string } } | null;
  isListed?: boolean;
  workplaceType?: string | null;
  employmentType?: string | null;
  department?: string | null;
  team?: string | null;
  publishedAt?: string | null;
  descriptionHtml?: string | null;
  compensation?: {
    compensationTierSummary?: string | null;
    scrapeableCompensationSalarySummary?: string | null;
  } | null;
}

const WORKPLACE: Record<string, RawJob["workplace"]> = { OnSite: "onsite", Hybrid: "hybrid", Remote: "remote" };

const EMPLOYMENT: Record<string, string> = {
  FullTime: "Full-time",
  PartTime: "Part-time",
  Intern: "Internship",
  Contract: "Contract",
  Temporary: "Temporary",
};

/** Ashby public Job Board API: one request returns every job, with pay when the company shows it. */
export const ashby: Connector = {
  system: "ashby",
  async fetchBoard(company, ctx) {
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(company.boardId)}?includeCompensation=true`;
    const data = await getJson<{ jobs?: AshbyJob[] }>(ctx, url, `Ashby board "${company.boardId}"`);

    return (data.jobs ?? [])
      // Unlisted jobs are hidden from the company's own board, so we hide them too.
      .filter((job) => job.isListed !== false)
      .map((job): RawJob => {
        const location = job.location?.trim() ?? "";
        const pay = job.compensation?.compensationTierSummary ?? job.compensation?.scrapeableCompensationSalarySummary;
        return compact({
          sourceJobId: job.id,
          title: job.title.trim(),
          url: job.jobUrl,
          applyUrl: job.applyUrl,
          location,
          otherLocations: cleanList((job.secondaryLocations ?? []).map((l) => l.location), location),
          country: job.address?.postalAddress?.addressCountry ?? undefined,
          workplace: WORKPLACE[job.workplaceType ?? ""],
          employmentType: job.employmentType ? (EMPLOYMENT[job.employmentType] ?? job.employmentType) : undefined,
          postedAt: toIso(job.publishedAt),
          descriptionHtml: job.descriptionHtml ?? undefined,
          departments: cleanList([job.department, job.team]),
          compensationText: pay ?? undefined,
        });
      });
  },
};
