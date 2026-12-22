import { CATEGORY_MAP, isCategorySlug } from "@/data/categories";
import { filterJobs } from "@/lib/job-filters";
import { noticePolicy } from "@/lib/job-meta";
import { listJobs } from "@/lib/jobs/source";
import { PAGE_SIZE, pageNumber, parseJobFilters } from "@/lib/jobs/query";
import type { CategoryDefinition, JobListing } from "@/types/portal";

/** What a job board page needs from the server: one page of results, not every job. */
export interface BoardData {
  /** This page's jobs, slim (see `JobListing.listOnly`). */
  jobs: JobListing[];
  /** How many jobs match the search and filters. */
  total: number;
  page: number;
  /** Whether any job in scope states a company type / notice terms, so those filters show. */
  hasStage: boolean;
  hasNotice: boolean;
}

async function scoped(lockedCategory?: CategoryDefinition) {
  const all = await listJobs();
  const jobs = lockedCategory ? all.filter((j) => j.category === lockedCategory.slug) : all;
  return {
    jobs,
    hasStage: jobs.some((j) => j.companyStage),
    hasNotice: jobs.some((j) => noticePolicy(j) !== null),
  };
}

/** Every job matching the URL's search and filters, in the URL's order (resume match aside). */
async function matching(get: (key: string) => string | null, lockedCategory?: CategoryDefinition) {
  const scope = await scoped(lockedCategory);
  const filters = parseJobFilters(get, { lockedCategory, fitAllowed: false, ...scope });
  return { ...scope, matches: filterJobs(scope.jobs, filters) };
}

/** One page of the board for this URL. */
export async function boardPage(
  get: (key: string) => string | null,
  lockedCategory?: CategoryDefinition,
): Promise<BoardData> {
  const { matches, hasStage, hasNotice } = await matching(get, lockedCategory);
  const { page } = pageNumber(get("page"), matches.length);
  return {
    jobs: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: matches.length,
    page,
    hasStage,
    hasNotice,
  };
}

/**
 * Every matching job, for ranking by resume match in the browser (the resume never leaves it).
 * `track` limits it to a track page's track.
 */
export async function boardMatches(get: (key: string) => string | null): Promise<JobListing[]> {
  const track = get("track");
  const locked = track && isCategorySlug(track) ? CATEGORY_MAP[track] : undefined;
  return (await matching(get, locked)).matches;
}
