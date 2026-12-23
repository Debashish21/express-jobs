import { CATEGORIES } from "@/data/categories";
import { computeHubMetrics } from "@/lib/job-filters";
import { newestFirst, spreadCompanies } from "@/lib/home/pick";
import type { CategorySlug, IndiaCity, JobListing } from "@/types/portal";

/** Companies with open roles, most roles first. */
function companiesByRoles(jobs: JobListing[]): string[] {
  const count = new Map<string, number>();
  for (const j of jobs) count.set(j.company, (count.get(j.company) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
}

/** The hero's logo strip: companies we list, with names short enough for it. */
export function hiringCompanies(jobs: JobListing[]): string[] {
  return companiesByRoles(jobs)
    .filter((name) => name.length <= 14)
    .slice(0, 16);
}

export interface CityCard {
  city: IndiaCity;
  label: string;
  openCount: number;
  /** The companies with the most roles here, at most four. */
  companies: string[];
  companyCount: number;
}

/** Cities with open roles, busiest first; "Other cities" is a leftover group, so it goes last. */
export function cityCards(jobs: JobListing[]): CityCard[] {
  const cards = computeHubMetrics(jobs).map(({ city, openCount }) => {
    const companies = companiesByRoles(jobs.filter((j) => j.city === city));
    return {
      city,
      label: city === "Remote (India)" ? "Remote" : city,
      openCount,
      companies: companies.slice(0, 4),
      companyCount: companies.length,
    };
  });
  return [...cards.filter((c) => c.city !== "Other cities"), ...cards.filter((c) => c.city === "Other cities")];
}

export interface OpeningsTab {
  value: CategorySlug | "top";
  jobs: JobListing[];
  total: number;
}

export interface Openings {
  /** Whether the first tab holds picked roles ("Featured") or simply the newest. */
  featured: boolean;
  tabs: OpeningsTab[];
}

const OPENINGS_SHOWN = 5;

export function openings(jobs: JobListing[]): Openings {
  const picked = jobs.filter((j) => j.featured);
  const top = (pool: JobListing[]) => spreadCompanies(newestFirst(pool)).slice(0, OPENINGS_SHOWN);
  return {
    featured: picked.length > 0,
    tabs: [
      { value: "top", jobs: top(picked.length > 0 ? picked : jobs), total: jobs.length },
      ...CATEGORIES.map((c) => {
        const pool = jobs.filter((j) => j.category === c.slug);
        return { value: c.slug, jobs: top(pool), total: pool.length };
      }),
    ],
  };
}
