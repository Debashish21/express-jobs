import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CATEGORIES, CATEGORY_MAP, isCategorySlug } from "@/data/categories";
import { CATEGORY_ICONS } from "@/data/category-icons";
import { LIVE, listJobs } from "@/lib/jobs/source";
import { boardPage } from "@/lib/jobs/board";
import { paramGetter } from "@/lib/jobs/query";
import { computeCategoryMetrics } from "@/lib/job-filters";
import { formatLpaRange } from "@/lib/format";
import { JobBoardClient } from "@/components/jobs/JobBoardClient";
import { JobBoardSkeleton } from "@/components/jobs/JobBoardSkeleton";
import { PageMasthead, TrackNav } from "@/components/layout/PageMasthead";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  if (!isCategorySlug(category)) return { title: "Track not found" };
  const cat = CATEGORY_MAP[category];
  return {
    // The typical-pay range was written for the sample jobs; real listings rarely state pay.
    title: LIVE ? `${cat.name} jobs in India` : `${cat.name} jobs in India (${cat.typicalCtcLabel})`,
    description: cat.description,
  };
}

export default async function CategoryJobsPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { category: slug } = await params;
  if (!isCategorySlug(slug)) notFound();

  const category = CATEGORY_MAP[slug];
  const ALL_JOBS = await listJobs();
  // Only this page of results goes to the browser, not every job in the track.
  const board = await boardPage(paramGetter(await searchParams), category);
  const metrics = computeCategoryMetrics(ALL_JOBS, slug);
  const Icon = CATEGORY_ICONS[slug];

  return (
    <div className="bg-bg">
      <PageMasthead
        crumbs={[{ href: "/jobs", label: "Jobs" }, { label: category.shortName }]}
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Track
          </span>
        }
        title={category.name}
        description={category.description}
        aside={
          <dl className="flex gap-6 text-white md:gap-8 md:text-end">
            <div>
              <dt className="text-[13px] text-white/78">Open roles</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">{metrics.count}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-white/78">Median CTC</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">
                {metrics.medianMaxLpa > 0
                  ? formatLpaRange(metrics.medianMinLpa, metrics.medianMaxLpa)
                  : "Not stated"}
              </dd>
            </div>
            <div>
              <dt className="text-[13px] text-white/78">For freshers</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">{metrics.fresherCount}</dd>
            </div>
          </dl>
        }
      >
        <p className="mt-6 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-[13px] text-white/78">
          <span className="me-1.5">Popular skills</span>
          {category.topSkills.map((skill) => (
            <Link
              key={skill}
              href={`/jobs/${category.slug}?q=${encodeURIComponent(skill)}`}
              className="rounded-full px-2 py-1 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              {skill}
            </Link>
          ))}
        </p>
        <TrackNav
          items={[
            {
              href: "/jobs",
              label: "All",
              count: ALL_JOBS.length,
              active: false,
            },
            ...CATEGORIES.map((c) => ({
              href: `/jobs/${c.slug}`,
              slug: c.slug,
              label: c.shortName,
              count: ALL_JOBS.filter((j) => j.category === c.slug).length,
              active: c.slug === slug,
            })),
          ]}
        />
      </PageMasthead>

      <Suspense fallback={<JobBoardSkeleton />}>
        <JobBoardClient board={board} lockedCategory={category} />
      </Suspense>
    </div>
  );
}
