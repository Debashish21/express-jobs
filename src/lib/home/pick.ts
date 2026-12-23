import { jobAgeDays } from "@/lib/job-meta";
import type { JobListing } from "@/types/portal";

export const newestFirst = (jobs: JobListing[]) => [...jobs].sort((a, b) => jobAgeDays(a) - jobAgeDays(b));

/** Each company's first job, then everyone's second, and so on, so one big employer can't fill a short list. */
export function spreadCompanies(jobs: JobListing[]): JobListing[] {
  const seen = new Map<string, number>();
  return jobs
    .map((job) => {
      const turn = seen.get(job.company) ?? 0;
      seen.set(job.company, turn + 1);
      return { job, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .map((x) => x.job);
}
