import { CATEGORIES } from "@/data/categories";
import {
  COMPANY_STAGES,
  EXPERIENCE_BANDS,
  INDIA_CITIES,
  NOTICE_PERIOD_POLICIES,
  POSTED_WITHIN_OPTIONS,
  SORT_OPTIONS,
  WORK_MODES,
} from "@/data/india-locations";
import type {
  CategoryDefinition,
  CategorySlug,
  CompanyStage,
  ExperienceBand,
  IndiaCity,
  JobFilterParams,
  NoticePeriodPolicy,
  WorkMode,
} from "@/types/portal";

/**
 * Reading a job board's search and filters from its URL. Shared by the server, which filters and
 * sends one page of jobs, and the browser, which shows the controls and ranks by resume match.
 */

export const PAGE_SIZE = 15;

export interface BoardScope {
  /** A track page's own track: the board only ever shows that track. */
  lockedCategory?: CategoryDefinition;
  /** Ranking by resume match needs a checked resume, which only the browser has. */
  fitAllowed: boolean;
  /** Filters only apply when some job in scope has that data (see the board's `hasStage`). */
  hasStage: boolean;
  hasNotice: boolean;
}

/** Returns `raw` only if it is one of `allowed`; stale or hand-edited URLs fall back. */
export function pick<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

export function parseJobFilters(get: (key: string) => string | null, scope: BoardScope): JobFilterParams {
  const { lockedCategory } = scope;
  const rawCat = get("category");
  return {
    q: (get("q") ?? "").trim(),
    category: lockedCategory
      ? lockedCategory.slug
      : rawCat && CATEGORIES.some((c) => c.slug === rawCat)
        ? (rawCat as CategorySlug)
        : "all",
    subRole: lockedCategory ? pick(get("subRole"), lockedCategory.subRoles, "All") : "All",
    city: pick<IndiaCity | "all">(get("city"), INDIA_CITIES, "all"),
    workMode: pick<WorkMode | "all">(get("workMode"), WORK_MODES, "all"),
    experience: pick<ExperienceBand | "all">(get("experience"), EXPERIENCE_BANDS, "all"),
    // A hidden filter is ignored, even when an old link sets it.
    companyStage: scope.hasStage ? pick<CompanyStage | "all">(get("companyStage"), COMPANY_STAGES, "all") : "all",
    noticePeriod: scope.hasNotice
      ? pick<NoticePeriodPolicy | "all">(get("noticePeriod"), NOTICE_PERIOD_POLICIES, "all")
      : "all",
    postedWithin: pick(
      get("postedWithin"),
      POSTED_WITHIN_OPTIONS.map((o) => o.value),
      "all" as NonNullable<JobFilterParams["postedWithin"]>,
    ),
    // Without a checked resume, "best match" falls back quietly.
    sort: pick(
      get("sort"),
      SORT_OPTIONS.map((o) => o.value).filter((v) => v !== "ats-match" || scope.fitAllowed),
      "relevance" as NonNullable<JobFilterParams["sort"]>,
    ),
  };
}

/** The page asked for, kept between 1 and the last page. */
export function pageNumber(raw: string | null, total: number): { page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const asked = Number.parseInt(raw ?? "1", 10) || 1;
  return { page: Math.min(pageCount, Math.max(1, asked)), pageCount };
}

/** A Next.js `searchParams` object as a getter (first value of repeated keys). */
export function paramGetter(params: Record<string, string | string[] | undefined>): (key: string) => string | null {
  return (key) => {
    const v = params[key];
    return (Array.isArray(v) ? v[0] : v) ?? null;
  };
}
