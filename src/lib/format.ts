import type { NoticeInfo, SalaryInfo } from "@/types/portal";

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 1,
});

export function formatLpaRange(minLpa: number, maxLpa: number): string {
  if (minLpa === maxLpa) {
    return `₹${inrCompactFormatter.format(minLpa)} LPA`;
  }
  return `₹${inrCompactFormatter.format(minLpa)}–${inrCompactFormatter.format(maxLpa)} LPA`;
}

export const SALARY_NOT_STATED = "Salary not stated";

/** A stated or estimated salary range, or "Salary not stated". Estimates say so. */
export function formatSalary(salary: SalaryInfo | null): string {
  if (!salary) return SALARY_NOT_STATED;
  const range = formatLpaRange(salary.minLpa, salary.maxLpa);
  return salary.label === "estimate" ? `${range} (estimate)` : range;
}

/** "Immediate joiners", "Notice up to 30 days", or null when the listing doesn't say. */
export function formatNotice(notice: NoticeInfo | null): string | null {
  if (!notice) return null;
  return notice.policy === "Immediate" ? "Immediate joiners" : `Notice ${notice.policy.toLowerCase()}`;
}

export function formatPostedAgo(daysAgo: number): string {
  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "1d ago";
  if (daysAgo < 7) return `${daysAgo}d ago`;
  const weeks = Math.floor(daysAgo / 7);
  if (weeks === 1) return "1w ago";
  return `${weeks}w ago`;
}

export const EXPERIENCE_NOT_STATED = "Experience not stated";

/** "3–5 yrs", "5+ yrs", "0–1 yr (Fresher)"; never guesses when the listing doesn't say. */
export function formatExperienceRange(minYears: number | null, maxYears: number | null): string {
  if (minYears === null) return EXPERIENCE_NOT_STATED;
  if (maxYears === null) return `${minYears}+ yrs`;
  if (minYears === 0 && maxYears <= 1) return "0–1 yr (Fresher)";
  if (minYears === maxYears) return `${minYears} yrs`;
  return `${minYears}–${maxYears} yrs`;
}

export function formatPageCount(pages: number): string {
  if (pages < 0.6) return "< 1 page";
  if (pages === 1) return "~1 page";
  return `~${pages} pages`;
}

/** "1,959", with Indian digit grouping. */
export const formatCount = (count: number) => count.toLocaleString("en-IN");

/** "1 role", "3 roles". Pass `many` for irregular plurals. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}
