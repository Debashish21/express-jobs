import { TECH_AND_PRODUCT_JOBS } from "@/data/jobs-tech";
import { BUSINESS_AND_FINANCE_JOBS } from "@/data/jobs-business";
import { CATEGORIES } from "@/data/categories";
import { sampleToListing } from "@/data/sample-job";
import type { CategorySlug, JobListing } from "@/types/portal";

const SAMPLE_JOBS = [...TECH_AND_PRODUCT_JOBS, ...BUSINESS_AND_FINANCE_JOBS];
const loadedAt = new Date();

export const ALL_JOBS: JobListing[] = SAMPLE_JOBS.map((job) => sampleToListing(job, loadedAt));

// Sample integrity check: valid categories, unique IDs/slugs, compStructure, and remote consistency
for (const job of SAMPLE_JOBS) {
  if (!job.compStructure.trim()) {
    throw new Error(`Missing compStructure on sample job "${job.id}"`);
  }
}
const validSlugs = new Set<string>(CATEGORIES.map((c) => c.slug));
const seenIds = new Set<string>();
const seenSlugs = new Set<string>();

for (const job of ALL_JOBS) {
  if (!validSlugs.has(job.category)) {
    throw new Error(`Invalid job category slug "${job.category}" on job "${job.id}"`);
  }
  if (seenIds.has(job.id)) {
    throw new Error(`Duplicate job id "${job.id}"`);
  }
  seenIds.add(job.id);

  if (seenSlugs.has(job.slug)) {
    throw new Error(`Duplicate job slug "${job.slug}" on job "${job.id}"`);
  }
  seenSlugs.add(job.slug);

  if ((job.workMode === "Remote") !== (job.city === "Remote (India)")) {
    throw new Error(
      `Remote workMode/city mismatch on job "${job.id}": city="${job.city}", workMode="${job.workMode}"`,
    );
  }
}

export function getJobBySlug(slug: string): JobListing | undefined {
  return ALL_JOBS.find((job) => job.slug === slug);
}

export function getJobById(id: string): JobListing | undefined {
  return ALL_JOBS.find((job) => job.id === id);
}

export function getJobsByCategory(category: CategorySlug): JobListing[] {
  return ALL_JOBS.filter((job) => job.category === category);
}

export function getFeaturedJobs(limit = 6): JobListing[] {
  const featured = ALL_JOBS.filter((j) => j.featured);
  return featured.slice(0, limit);
}
