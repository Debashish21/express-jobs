import type { JobListing } from "@/types/portal";
import { daysBetween, jobAgeDays } from "@/lib/job-meta";

/**
 * How long a job has been open, and whether it earns the FRESH stamp (S0.8b).
 * fresh: posted 0–7 days ago and on the company's own board in today's check. active: up to 45 days,
 * about how long hiring takes here. while: 46–90. long: over 90, often a standing role.
 */
export type FreshnessTier = "fresh" | "active" | "while" | "long";

export interface Freshness {
  tier: FreshnessTier;
  /** Whole days since the company posted it. */
  postedDays: number;
  /** Whole days it has been open: from the posting date or our first sight of it, whichever is earlier. */
  openDays: number;
}

const FRESH_DAYS = 7;
const ACTIVE_DAYS = 45;
const WHILE_DAYS = 90;

export function freshnessOf(job: JobListing, now: number): Freshness {
  const postedDays = jobAgeDays(job);
  // A company can move the posting date on a job we've had for weeks; that doesn't make it new.
  // Nor does putting up another copy of a job that is still open.
  const openDays = Math.max(
    postedDays,
    daysBetween(job.firstSeenAt, job.lastSeenAt),
    job.openSince ? daysBetween(job.openSince, job.lastSeenAt) : 0,
  );
  const earnsStamp =
    openDays <= FRESH_DAYS &&
    job.postedAt !== null &&
    job.status === "open" &&
    job.source.system !== "sample" &&
    !job.repost &&
    daysBetween(job.lastSeenAt, new Date(now).toISOString()) === 0;
  const tier = earnsStamp ? "fresh" : openDays <= ACTIVE_DAYS ? "active" : openDays <= WHILE_DAYS ? "while" : "long";
  return { tier, postedDays, openDays };
}

/** "Open 6+ weeks", "Open 4+ months": never more than the days we can count. */
export function openFor(openDays: number): string {
  return openDays < 60 ? `Open ${Math.floor(openDays / 7)}+ weeks` : `Open ${Math.floor(openDays / 30)}+ months`;
}

/** "Posted today", "Posted yesterday", "Posted 3 days ago". */
export function postedPhrase(days: number): string {
  return days <= 0 ? "Posted today" : days === 1 ? "Posted yesterday" : `Posted ${days} days ago`;
}

/** What we need to know about a closed job to tell whether a new one replaced it. */
export type ClosedJob = Pick<JobListing, "company" | "title" | "city" | "postedAt" | "firstSeenAt" | "closedAt">;

const repostKey = (j: Pick<JobListing, "company" | "title" | "city">) =>
  [j.company, j.title, j.city].map((s) => s.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim()).join("|");
const startedAt = (j: Pick<JobListing, "postedAt" | "firstSeenAt">) => Date.parse(j.postedAt ?? j.firstSeenAt);

// The old number is found gone in the same run that finds the new one, or the next.
const CLOSE_GRACE_MS = 36 * 60 * 60 * 1000;

/**
 * Finds reposts: a job whose twin (same company, title and city) was posted earlier and had closed by
 * about when this one appeared. Bosch does this, giving an old job a new number and a new date.
 * A copy of a job that is still open is handled by `openSince`; reworded titles are not caught.
 */
export function repostFinder(closed: ClosedJob[]): (job: JobListing) => boolean {
  const byKey = new Map<string, ClosedJob[]>();
  for (const c of closed) {
    const key = repostKey(c);
    byKey.set(key, [...(byKey.get(key) ?? []), c]);
  }
  return (job) =>
    (byKey.get(repostKey(job)) ?? []).some(
      (c) =>
        startedAt(c) < startedAt(job) &&
        Date.parse(c.closedAt ?? "") <= Date.parse(job.firstSeenAt) + CLOSE_GRACE_MS,
    );
}
