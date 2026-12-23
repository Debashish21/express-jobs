import type { JobListing, NoticePeriodPolicy, SalaryInfo } from "@/types/portal";

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_MS = 5.5 * 60 * 60 * 1000;
const istDay = (ms: number) => Math.floor((ms + IST_MS) / DAY_MS);

/** Calendar days in India from one ISO time to another: 0 is the same day, 1 the next. Never negative. */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.max(0, istDay(to) - istDay(from));
}

/**
 * Calendar days in India from posting (or first seen by us, when the source gives no date) to `asOf`.
 * `asOf` defaults to our last check of the job, not the clock: the result depends only on the
 * job's own data, so server-rendered and hydrated pages agree, and the daily liveness check
 * keeps it accurate to within a day.
 */
export function jobAgeDays(job: JobListing, asOf?: Date): number {
  return daysBetween(job.postedAt ?? job.firstSeenAt, asOf?.toISOString() ?? job.lastSeenAt);
}

/** Top of the stated or estimated range; -1 when unknown so those sort last. */
export function salaryMax(job: JobListing): number {
  return job.salary?.maxLpa ?? -1;
}

export function salaryMin(job: JobListing): number {
  return job.salary?.minLpa ?? -1;
}

export function noticePolicy(job: JobListing): NoticePeriodPolicy | null {
  return job.notice?.policy ?? null;
}

/** Only jobs that carry a salary, for medians and other salary statistics. */
export function withSalary(jobs: JobListing[]): (JobListing & { salary: SalaryInfo })[] {
  return jobs.filter((j): j is JobListing & { salary: SalaryInfo } => j.salary !== null);
}
