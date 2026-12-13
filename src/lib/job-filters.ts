import type {
  CategorySlug,
  IndiaCity,
  JobFilterParams,
  JobListing,
} from "@/types/portal";

const REGEX_META_RE = /[.*+?^${}()|[\]\\]/g;

function escapeRegex(value: string): string {
  return value.replace(REGEX_META_RE, "\\$&");
}

function tokenMatchesBounded(haystack: string, token: string, allowPrefix: boolean): boolean {
  if (!token) return false;
  const escaped = escapeRegex(token);
  const pattern = allowPrefix
    ? new RegExp(`(?:^|[^a-z0-9+#])${escaped}`, "i")
    : new RegExp(`(?:^|[^a-z0-9+#])${escaped}(?:$|[^a-z0-9+#])`, "i");
  return pattern.test(haystack);
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return Math.round(sorted[mid]);
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function normalizeSkillToken(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeQuickSkillMatchScore(
  job: JobListing,
  resumeSkills: string[],
): number {
  if (resumeSkills.length === 0) return 0;
  const normalizedResume = new Set(
    resumeSkills.map(normalizeSkillToken).filter(Boolean),
  );
  if (normalizedResume.size === 0) return 0;

  const normalizedResumeList = Array.from(normalizedResume);
  if (job.skills.length === 0 && job.preferredSkills.length === 0) return 0;

  const hasSkillMatch = (skill: string): boolean => {
    const norm = normalizeSkillToken(skill);
    if (!norm) return false;
    if (normalizedResume.has(norm)) return true;
    return normalizedResumeList.some(
      (rs) =>
        tokenMatchesBounded(rs, norm, false) ||
        tokenMatchesBounded(norm, rs, false),
    );
  };

  let weightedHits = 0;
  let totalWeight = 0;

  for (const s of job.skills) {
    totalWeight += 2;
    if (hasSkillMatch(s)) {
      weightedHits += 2;
    }
  }

  for (const s of job.preferredSkills) {
    totalWeight += 1;
    if (hasSkillMatch(s)) {
      weightedHits += 1;
    }
  }

  return totalWeight === 0 ? 0 : Math.round((weightedHits / totalWeight) * 100);
}

export function filterJobs(
  jobs: JobListing[],
  params: JobFilterParams,
  resumeSkills: string[] = [],
): JobListing[] {
  const query = (params.q ?? "").trim().toLowerCase();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];

  const filtered = jobs.filter((job) => {
    if (params.category && params.category !== "all" && job.category !== params.category) {
      return false;
    }
    if (params.subRole && params.subRole !== "All" && job.subRole !== params.subRole) {
      return false;
    }
    if (params.city && params.city !== "all" && job.city !== params.city) {
      return false;
    }
    if (params.workMode && params.workMode !== "all" && job.workMode !== params.workMode) {
      return false;
    }
    if (
      params.experience &&
      params.experience !== "all" &&
      job.experienceBand !== params.experience
    ) {
      return false;
    }
    if (
      params.companyStage &&
      params.companyStage !== "all" &&
      job.companyStage !== params.companyStage
    ) {
      return false;
    }
    if (
      params.noticePeriod &&
      params.noticePeriod !== "all" &&
      job.noticePeriod !== params.noticePeriod
    ) {
      return false;
    }
    if (params.postedWithin && params.postedWithin !== "all") {
      const maxDays = Number(params.postedWithin);
      if (job.postedDaysAgo > maxDays) return false;
    }

    if (tokens.length > 0) {
      const haystack = [
        job.title,
        job.company,
        job.subRole,
        job.city,
        job.summary,
        ...job.skills,
        ...job.preferredSkills,
      ]
        .join(" ")
        .toLowerCase();

      const exactPhraseMatched = tokenMatchesBounded(haystack, query, false);
      if (!exactPhraseMatched) {
        for (let i = 0; i < tokens.length; i += 1) {
          const token = tokens[i];
          const isLastToken = i === tokens.length - 1;
          const allowPrefix = isLastToken && token.length >= 4;
          if (!tokenMatchesBounded(haystack, token, allowPrefix)) {
            return false;
          }
        }
      }
    }

    return true;
  });

  const sort = params.sort ?? "relevance";

  return [...filtered].sort((a, b) => {
    if (sort === "newest") {
      return a.postedDaysAgo - b.postedDaysAgo || b.ctcMaxLpa - a.ctcMaxLpa;
    }
    if (sort === "ctc-desc") {
      return b.ctcMaxLpa - a.ctcMaxLpa || b.ctcMinLpa - a.ctcMinLpa;
    }
    if (sort === "ats-match" && resumeSkills.length > 0) {
      return (
        computeQuickSkillMatchScore(b, resumeSkills) -
          computeQuickSkillMatchScore(a, resumeSkills) ||
        a.postedDaysAgo - b.postedDaysAgo
      );
    }
    // Relevance: featured first, then newest, then higher CTC
    const featuredDelta = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    if (featuredDelta !== 0) return featuredDelta;
    return a.postedDaysAgo - b.postedDaysAgo || b.ctcMaxLpa - a.ctcMaxLpa;
  });
}

export interface CategoryMetrics {
  slug: CategorySlug;
  count: number;
  medianMinLpa: number;
  medianMaxLpa: number;
  remoteCount: number;
  fresherCount: number;
}

export function computeCategoryMetrics(
  jobs: JobListing[],
  slug: CategorySlug,
): CategoryMetrics {
  const catJobs = jobs.filter((j) => j.category === slug);
  if (catJobs.length === 0) {
    return {
      slug,
      count: 0,
      medianMinLpa: 0,
      medianMaxLpa: 0,
      remoteCount: 0,
      fresherCount: 0,
    };
  }

  return {
    slug,
    count: catJobs.length,
    medianMinLpa: computeMedian(catJobs.map((j) => j.ctcMinLpa)),
    medianMaxLpa: computeMedian(catJobs.map((j) => j.ctcMaxLpa)),
    remoteCount: catJobs.filter((j) => j.workMode === "Remote").length,
    fresherCount: catJobs.filter(
      (j) => j.experienceBand === "Intern / Fresher" || j.minYears === 0,
    ).length,
  };
}

export interface HubMetrics {
  city: IndiaCity;
  openCount: number;
  fresherCount: number;
  medianMinLpa: number;
  medianMaxLpa: number;
  medianMidLpa: number;
  topCategorySlug: CategorySlug;
}

export function computeHubMetrics(jobs: JobListing[]): HubMetrics[] {
  const byCity = new Map<IndiaCity, JobListing[]>();
  for (const job of jobs) {
    const bucket = byCity.get(job.city);
    if (bucket) {
      bucket.push(job);
    } else {
      byCity.set(job.city, [job]);
    }
  }

  const metrics: HubMetrics[] = [];
  for (const [city, cityJobs] of byCity.entries()) {
    const categoryCounts = new Map<CategorySlug, number>();
    for (const job of cityJobs) {
      categoryCounts.set(job.category, (categoryCounts.get(job.category) ?? 0) + 1);
    }

    const [topCategorySlug] = [...categoryCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0];

    metrics.push({
      city,
      openCount: cityJobs.length,
      fresherCount: cityJobs.filter(
        (j) => j.experienceBand === "Intern / Fresher" || j.minYears === 0,
      ).length,
      medianMinLpa: computeMedian(cityJobs.map((j) => j.ctcMinLpa)),
      medianMaxLpa: computeMedian(cityJobs.map((j) => j.ctcMaxLpa)),
      medianMidLpa: computeMedian(
        cityJobs.map((j) => (j.ctcMinLpa + j.ctcMaxLpa) / 2),
      ),
      topCategorySlug,
    });
  }

  return [...metrics].sort(
    (a, b) =>
      b.openCount - a.openCount ||
      b.medianMaxLpa - a.medianMaxLpa ||
      a.city.localeCompare(b.city),
  );
}

export function buildJobJdText(job: JobListing): string {
  return [
    `${job.title} — ${job.company} (${job.city}, ${job.workMode})`,
    `Experience: ${job.minYears}–${job.maxYears} years | CTC: ₹${job.ctcMinLpa}–${job.ctcMaxLpa} LPA (${job.compStructure}) | Notice Period: ${job.noticePeriod}`,
    "",
    "About the Role:",
    job.summary,
    "",
    "Key Responsibilities:",
    ...job.responsibilities.map((r) => `- ${r}`),
    "",
    "Required Qualifications & Skills:",
    ...job.requirements.map((r) => `- ${r}`),
    `Core Skills: ${job.skills.join(", ")}`,
    "",
    "Good to Have:",
    job.preferredSkills.join(", "),
  ].join("\n");
}

/** Roles posted within the last `days` days, counted the same way as the "Posted" filter. */
export function countPostedWithin(jobs: JobListing[], days: number): number {
  return jobs.filter((job) => job.postedDaysAgo <= days).length;
}
