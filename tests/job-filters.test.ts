import { describe, it, expect } from "vitest";
import { ALL_JOBS, getJobById } from "@/data/jobs";
import { CATEGORIES } from "@/data/categories";
import {
  buildJobJdText,
  computeCategoryMetrics,
  computeHubMetrics,
  computeQuickSkillMatchScore,
  filterJobs,
} from "@/lib/job-filters";
import type { JobListing, SalaryInfo } from "@/types/portal";

const pay = (minLpa: number, maxLpa: number): SalaryInfo => ({ minLpa, maxLpa, label: "stated" });
import { jobAgeDays } from "@/lib/job-meta";

describe("India Job Dataset & Filter Engine", () => {
  it("maintains 6 categories and 60 jobs with 10 roles per category", () => {
    expect(CATEGORIES).toHaveLength(6);
    expect(ALL_JOBS).toHaveLength(60);

    for (const cat of CATEGORIES) {
      const metrics = computeCategoryMetrics(ALL_JOBS, cat.slug);
      expect(metrics.count).toBe(10);
    }

    const sumOfCategoryCounts = CATEGORIES.reduce(
      (acc, cat) => acc + computeCategoryMetrics(ALL_JOBS, cat.slug).count,
      0,
    );
    expect(sumOfCategoryCounts).toBe(ALL_JOBS.length);
  });

  it("enforces unique IDs, unique slugs, non-empty compStructure, and remote consistency", () => {
    const ids = new Set(ALL_JOBS.map((j) => j.id));
    const slugs = new Set(ALL_JOBS.map((j) => j.slug));

    expect(ids.size).toBe(ALL_JOBS.length);
    expect(slugs.size).toBe(ALL_JOBS.length);

    for (const job of ALL_JOBS) {
      expect(job.salary?.structure?.trim().length ?? 0).toBeGreaterThan(0);
      expect("applicantsCount" in job).toBe(false);
      expect(jobAgeDays(job)).toBeGreaterThanOrEqual(0);
      expect(jobAgeDays(job)).toBeLessThanOrEqual(24);
      expect(job.workMode === "Remote").toBe(job.city === "Remote (India)");
    }

    // Freshness distribution should span realistically beyond 1-6 days while keeping fresh roles in each category
    expect(Math.max(...ALL_JOBS.map((j) => jobAgeDays(j)))).toBeGreaterThanOrEqual(20);
    for (const cat of CATEGORIES) {
      const catJobs = ALL_JOBS.filter((j) => j.category === cat.slug);
      expect(catJobs.some((j) => jobAgeDays(j) <= 7)).toBe(true);
      expect(catJobs.some((j) => jobAgeDays(j) > 7)).toBe(true);
    }
  });

  it("keeps slugs aligned with company, role, and city on audited listings", () => {
    expect(getJobById("job-amd-09")?.slug).toBe(
      "analytics-engineer-dbt-urban-company-remote",
    );
    expect(getJobById("job-amd-09")?.company).toBe("Urban Company");

    expect(getJobById("job-pd-04")?.slug).toBe(
      "ui-ux-designer-fresher-freshworks-chennai",
    );
    expect(getJobById("job-pd-04")?.company).toBe("Freshworks");

    expect(getJobById("job-msg-05")?.slug).toBe(
      "content-creator-brand-strategist-blinkit-gurugram",
    );
    expect(getJobById("job-msg-05")?.company).toBe("Blinkit");

    expect(getJobById("job-msg-06")?.slug).toBe(
      "growth-marketing-manager-smallcase-remote",
    );
    expect(getJobById("job-msg-06")?.company).toBe("Smallcase");

    expect(getJobById("job-msg-10")?.slug).toBe(
      "paid-acquisition-specialist-dream11-mumbai",
    );
    expect(getJobById("job-msg-10")?.company).toBe("Dream11");
    expect(getJobById("job-msg-10")?.city).toBe("Mumbai");

    expect(getJobById("job-coh-02")?.slug).toBe(
      "business-analyst-strategy-mckinsey-mumbai",
    );
    expect(getJobById("job-coh-02")?.title).toContain("Business Analyst");

    expect(getJobById("job-scs-03")?.city).toBe("Remote (India)");
    expect(getJobById("job-scs-03")?.workMode).toBe("Remote");
    expect(getJobById("job-scs-05")?.city).toBe("Remote (India)");
    expect(getJobById("job-scs-05")?.workMode).toBe("Remote");
  });

  it("filters accurately by category, city, work mode and experience", () => {
    const aiBengaluru = filterJobs(ALL_JOBS, {
      category: "ai-ml-data",
      city: "Bengaluru",
    });

    expect(aiBengaluru.length).toBeGreaterThan(0);
    for (const job of aiBengaluru) {
      expect(job.category).toBe("ai-ml-data");
      expect(job.city).toBe("Bengaluru");
    }

    const remoteSoftware = filterJobs(ALL_JOBS, {
      category: "software-cloud-security",
      workMode: "Remote",
    });
    expect(remoteSoftware.length).toBeGreaterThan(0);
    for (const job of remoteSoftware) {
      expect(job.workMode).toBe("Remote");
      expect(job.city).toBe("Remote (India)");
    }

    const freshers = filterJobs(ALL_JOBS, {
      experience: "Intern / Fresher",
      postedWithin: "7",
    });
    expect(freshers.length).toBeGreaterThan(0);
    for (const job of freshers) {
      expect(job.experienceBand).toBe("Intern / Fresher");
      expect(jobAgeDays(job)).toBeLessThanOrEqual(7);
    }
  });

  it("applies word-boundary search without false substring matches", () => {
    const powerBiJobs = filterJobs(ALL_JOBS, { q: "Power BI" });
    expect(powerBiJobs.length).toBeGreaterThan(0);
    for (const job of powerBiJobs) {
      const text = [job.title, job.summary, ...job.skills, ...job.preferredSkills]
        .join(" ")
        .toLowerCase();
      expect(text).toContain("power bi");
    }

    // Synthetic false-positive trap: "PowerPoint" + "billing" must never match "Power BI"
    const falseTrapJob: JobListing = {
      ...ALL_JOBS[0],
      id: "job-trap-01",
      slug: "enterprise-billing-specialist-trap",
      title: "Enterprise Billing Specialist",
      company: "BillingCo",
      summary: "Prepare PowerPoint decks for enterprise subscription billing reviews.",
      skills: ["PowerPoint", "B2B Sales"],
      preferredSkills: ["CRM / HubSpot"],
    };
    expect(filterJobs([falseTrapJob], { q: "Power BI" })).toHaveLength(0);

    // Short language query "Go" must not match "Google Ads" roles
    const goJobs = filterJobs(ALL_JOBS, { q: "Go" });
    expect(goJobs.length).toBeGreaterThan(0);
    expect(goJobs.some((j) => j.id === "job-scs-02")).toBe(true);
    expect(goJobs.some((j) => j.id === "job-msg-01")).toBe(false);
  });

  it("sorts immutably by CTC and ATS resume skill match", () => {
    const originalOrder = ALL_JOBS.map((j) => j.id);

    const byCtc = filterJobs(ALL_JOBS, { sort: "ctc-desc" });
    expect(byCtc[0].salary!.maxLpa).toBeGreaterThanOrEqual(byCtc[byCtc.length - 1].salary!.maxLpa);
    expect(ALL_JOBS.map((j) => j.id)).toEqual(originalOrder);

    const resumeSkills = ["Python", "LLMs", "RAG", "Prompt Engineering", "FastAPI"];
    const byMatch = filterJobs(ALL_JOBS, { sort: "ats-match" }, resumeSkills);
    const firstScore = computeQuickSkillMatchScore(byMatch[0], resumeSkills);
    const lastScore = computeQuickSkillMatchScore(
      byMatch[byMatch.length - 1],
      resumeSkills,
    );
    expect(firstScore).toBeGreaterThan(lastScore);
    expect(byMatch[0].category).toBe("ai-ml-data");

    // Ensure short skill tokens don't falsely match unrelated skills ("Go" vs "Google Ads")
    const nykaa = getJobById("job-msg-01")!;
    expect(computeQuickSkillMatchScore(nykaa, ["Go"])).toBe(0);
  });

  it("computes consistent median-based hub metrics per India city", () => {
    const hubs = computeHubMetrics(ALL_JOBS);
    expect(hubs.length).toBeGreaterThanOrEqual(6);

    const totalFromHubs = hubs.reduce((sum, hub) => sum + hub.openCount, 0);
    expect(totalFromHubs).toBe(ALL_JOBS.length);

    // Sorted by openCount descending
    for (let i = 1; i < hubs.length; i += 1) {
      expect(hubs[i - 1].openCount).toBeGreaterThanOrEqual(hubs[i].openCount);
    }

    // Verify median (not unweighted mean) on an outlier-skewed synthetic hub
    const skewedHubJobs: JobListing[] = [
      { ...ALL_JOBS[0], id: "s1", city: "Pune", salary: pay(8, 12), category: "consulting-ops-hr" },
      { ...ALL_JOBS[0], id: "s2", city: "Pune", salary: pay(10, 14), category: "consulting-ops-hr" },
      { ...ALL_JOBS[0], id: "s3", city: "Pune", salary: pay(80, 100), category: "ai-ml-data" },
    ];
    const [puneHub] = computeHubMetrics(skewedHubJobs);
    expect(puneHub.city).toBe("Pune");
    expect(puneHub.openCount).toBe(3);
    expect(puneHub.medianMinLpa).toBe(10);
    expect(puneHub.medianMaxLpa).toBe(14);
    expect(puneHub.medianMidLpa).toBe(12);
    expect(puneHub.topCategorySlug).toBe("consulting-ops-hr");
  });

  it("includes compStructure cleanly in generated JD text", () => {
    const razorpay = getJobById("job-scs-01")!;
    const jd = buildJobJdText(razorpay);
    expect(jd).toContain(razorpay.salary!.structure!);
    expect(jd).toContain(razorpay.title);
  });
});
