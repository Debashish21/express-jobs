import type { JobListing, SourceSystem } from "@/types/portal";

const HOUR_MS = 60 * 60 * 1000;

/** A closed job's page stays up this long, saying when it closed, then it's gone (S0.6). */
export const CLOSED_PAGE_DAYS = 7;

/** "Checked just now", "Checked 5 h ago", "Checked 2 days ago": how long since our run last saw the job live. */
export function checkedAgo(lastSeenAt: string, now: number): string {
  const seen = Date.parse(lastSeenAt);
  if (Number.isNaN(seen)) return "";
  const hours = Math.floor(Math.max(0, now - seen) / HOUR_MS);
  if (hours < 1) return "Checked just now";
  if (hours < 24) return `Checked ${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `Checked ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "Checked 22 Dec": the same fact without the clock, for the first paint before the browser knows the time. */
export function checkedOn(lastSeenAt: string): string {
  const seen = new Date(lastSeenAt);
  if (Number.isNaN(seen.getTime())) return "";
  return `Checked ${seen.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`;
}

/** "22 Dec 2026", in India time. */
export function closedOnDate(closedAt: string): string {
  return new Date(closedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

const SYSTEM_NAMES: Partial<Record<SourceSystem, string>> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  keka: "Keka",
  "zoho-recruit": "Zoho Recruit",
  workday: "Workday",
  darwinbox: "Darwinbox",
  kula: "Kula",
};

/** "From Stripe's Greenhouse board", or "From Stripe's careers page"; empty for the sample jobs. */
export function sourceLine(job: Pick<JobListing, "company" | "source">): string {
  if (job.source.system === "sample") return "";
  const name = SYSTEM_NAMES[job.source.system];
  return name ? `From ${job.company}’s ${name} board` : `From ${job.company}’s careers page`;
}
