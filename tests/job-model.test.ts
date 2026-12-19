import { describe, expect, it } from "vitest";
import { ALL_JOBS } from "@/data/jobs";
import { sampleToListing } from "@/data/sample-job";
import { TECH_AND_PRODUCT_JOBS } from "@/data/jobs-tech";
import { buildJobJdText, computeCategoryMetrics, filterJobs } from "@/lib/job-filters";
import { formatNotice, formatSalary, SALARY_NOT_STATED } from "@/lib/format";
import { jobAgeDays } from "@/lib/job-meta";
import type { JobListing } from "@/types/portal";

/** A real-world listing: no salary, no notice terms, no company stage. */
const unlabelled = (over: Partial<JobListing> = {}): JobListing => ({
  ...ALL_JOBS[0],
  id: "real-1",
  slug: "real-1",
  salary: null,
  notice: null,
  companyStage: null,
  featured: false,
  ...over,
});

describe("job model v2: provenance and unknown values", () => {
  it("converts sample jobs with stated labels, sample source and real dates", () => {
    const now = new Date("2026-12-19T10:00:00Z");
    const raw = TECH_AND_PRODUCT_JOBS[0];
    const job = sampleToListing(raw, now);
    expect(job.salary).toEqual({ minLpa: raw.ctcMinLpa, maxLpa: raw.ctcMaxLpa, structure: raw.compStructure, label: "stated" });
    expect(job.notice).toEqual({ policy: raw.noticePeriod, label: "stated" });
    expect(job.source.system).toBe("sample");
    expect(job.status).toBe("open");
    expect(jobAgeDays(job, now)).toBe(raw.postedDaysAgo);
    expect("ctcMinLpa" in job).toBe(false);
  });

  it("ages from postedAt, falling back to firstSeenAt", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    expect(jobAgeDays(unlabelled({ postedAt: "2026-12-16T00:00:00Z" }), now)).toBe(3);
    expect(jobAgeDays(unlabelled({ postedAt: null, firstSeenAt: "2026-12-12T00:00:00Z" }), now)).toBe(7);
  });

  it("says when salary or notice is not stated, and marks estimates", () => {
    expect(formatSalary(null)).toBe(SALARY_NOT_STATED);
    expect(formatSalary({ minLpa: 10, maxLpa: 14, label: "estimate" })).toBe("₹10–14 LPA (estimate)");
    expect(formatSalary({ minLpa: 10, maxLpa: 14, label: "stated" })).toBe("₹10–14 LPA");
    expect(formatNotice(null)).toBeNull();
    expect(formatNotice({ policy: "Immediate", label: "stated" })).toBe("Immediate joiners");
  });

  it("sorts jobs without a salary last when sorting by pay", () => {
    const jobs = [unlabelled(), ...ALL_JOBS.slice(0, 5)];
    const sorted = filterJobs(jobs, { sort: "ctc-desc" });
    expect(sorted.at(-1)!.id).toBe("real-1");
  });

  it("keeps jobs with no stated notice period under a notice filter", () => {
    const jobs = [unlabelled(), ...ALL_JOBS];
    const immediate = filterJobs(jobs, { noticePeriod: "Immediate" });
    expect(immediate.some((j) => j.id === "real-1")).toBe(true);
    // A job that states a different policy is still filtered out.
    expect(immediate.every((j) => j.notice === null || j.notice.policy === "Immediate")).toBe(true);
  });

  it("leaves jobs without a salary out of salary medians", () => {
    const base = ALL_JOBS[0];
    const withPay = { ...base, salary: { minLpa: 10, maxLpa: 20, label: "stated" as const } };
    const metrics = computeCategoryMetrics([withPay, unlabelled({ category: base.category })], base.category);
    expect(metrics.count).toBe(2);
    expect(metrics.medianMinLpa).toBe(10);
    expect(metrics.medianMaxLpa).toBe(20);
  });

  it("omits CTC and notice from the JD text when the listing doesn't state them", () => {
    const jd = buildJobJdText(unlabelled());
    expect(jd).not.toContain("CTC");
    expect(jd).not.toContain("Notice Period");
    expect(jd).toContain("Experience:");
  });
});

describe("job age is stable across server and browser", () => {
  it("counts to the last check, not the clock", () => {
    const job = unlabelled({
      postedAt: "2026-12-10T00:00:00Z",
      firstSeenAt: "2026-12-10T00:00:00Z",
      lastSeenAt: "2026-12-13T06:00:00Z",
    });
    expect(jobAgeDays(job)).toBe(3);
    // Serialised and parsed again (as a server → client prop), it's the same.
    expect(jobAgeDays(JSON.parse(JSON.stringify(job)))).toBe(3);
  });
});
