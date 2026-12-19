import { CATEGORIES } from "@/data/categories";
import type { CategorySlug, IndiaCity, JobListing } from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

export const PATTERN_WINDOW_DAYS = 30;
const WEEKS = 4;

export interface WeekBucket {
  /** 0 is the current week (posted 0–6 days ago), 3 is four weeks back. */
  weeksAgo: number;
  label: string;
  count: number;
}

export interface TrackPace {
  slug: CategorySlug;
  name: string;
  thisWeek: number;
  lastWeek: number;
  total: number;
}

export interface HiringPatterns {
  windowDays: number;
  total: number;
  companies: number;
  /** Oldest first, so it reads left to right as a timeline. */
  weeks: WeekBucket[];
  /** Change from last week to this week, as a whole-number percentage. Null when last week had none. */
  weekOverWeekPct: number | null;
  tracks: TrackPace[];
  hottestTrack: TrackPace;
  topCity: { city: IndiaCity; count: number; sharePct: number };
  fresherCount: number;
}

const weekLabel = (weeksAgo: number) =>
  weeksAgo === 0 ? "This week" : weeksAgo === 1 ? "Last week" : `${weeksAgo} weeks ago`;

const isFresher = (j: JobListing) => j.experienceBand === "Intern / Fresher" || j.minYears === 0;

/**
 * What the listings themselves say about hiring over the last 30 days. Every figure is counted from
 * the listings passed in; nothing is estimated.
 */
export function computeHiringPatterns(allJobs: JobListing[], track?: CategorySlug): HiringPatterns {
  const windowJobs = allJobs.filter((j) => jobAgeDays(j) <= PATTERN_WINDOW_DAYS);
  const jobs = track ? windowJobs.filter((j) => j.category === track) : windowJobs;
  const weekOf = (j: JobListing) => Math.floor(jobAgeDays(j) / 7);

  const weeks: WeekBucket[] = Array.from({ length: WEEKS }, (_, i) => {
    const weeksAgo = WEEKS - 1 - i;
    return { weeksAgo, label: weekLabel(weeksAgo), count: jobs.filter((j) => weekOf(j) === weeksAgo).length };
  });
  const thisWeek = weeks[WEEKS - 1].count;
  const lastWeek = weeks[WEEKS - 2].count;

  const tracks: TrackPace[] = CATEGORIES.map((c) => {
    const inTrack = windowJobs.filter((j) => j.category === c.slug);
    return {
      slug: c.slug,
      name: c.shortName,
      thisWeek: inTrack.filter((j) => weekOf(j) === 0).length,
      lastWeek: inTrack.filter((j) => weekOf(j) === 1).length,
      total: inTrack.length,
    };
  }).sort((a, b) => b.thisWeek - a.thisWeek || b.total - a.total || a.name.localeCompare(b.name));

  const byCity = new Map<IndiaCity, number>();
  for (const j of jobs) byCity.set(j.city, (byCity.get(j.city) ?? 0) + 1);
  const [city, cityCount] = [...byCity.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [
    "Bengaluru" as IndiaCity,
    0,
  ];

  return {
    windowDays: PATTERN_WINDOW_DAYS,
    total: jobs.length,
    companies: new Set(jobs.map((j) => j.company)).size,
    weeks,
    weekOverWeekPct: lastWeek === 0 ? null : Math.round(((thisWeek - lastWeek) / lastWeek) * 100),
    tracks,
    hottestTrack: tracks[0],
    topCity: { city, count: cityCount, sharePct: jobs.length ? Math.round((cityCount / jobs.length) * 100) : 0 },
    fresherCount: jobs.filter(isFresher).length,
  };
}
