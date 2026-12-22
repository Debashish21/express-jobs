import { Suspense } from "react";
import type { Metadata } from "next";
import { listJobs } from "@/lib/jobs/source";
import { CATEGORIES } from "@/data/categories";
import { JobBoardClient } from "@/components/jobs/JobBoardClient";
import { JobBoardSkeleton } from "@/components/jobs/JobBoardSkeleton";
import { PageMasthead, TrackNav } from "@/components/layout/PageMasthead";

export const metadata: Metadata = {
  title: "Jobs in India",
  description:
    "Search open roles across India by track, city, experience, company stage and notice period.",
};

export default async function AllJobsPage() {
  const ALL_JOBS = await listJobs();
  const companies = new Set(ALL_JOBS.map((j) => j.company)).size;

  return (
    <div className="bg-bg">
      <PageMasthead
        title="Every open role, in one place"
        description={`${ALL_JOBS.length} roles at ${companies} companies across India. Filter by track, city, experience and notice period, then check your resume against the one you want.`}
      >
        <TrackNav
          items={[
            {
              href: "/jobs",
              label: "All",
              count: ALL_JOBS.length,
              active: true,
            },
            ...CATEGORIES.map((c) => ({
              href: `/jobs/${c.slug}`,
              slug: c.slug,
              label: c.shortName,
              count: ALL_JOBS.filter((j) => j.category === c.slug).length,
              active: false,
            })),
          ]}
        />
      </PageMasthead>

      <Suspense fallback={<JobBoardSkeleton />}>
        <JobBoardClient jobs={ALL_JOBS} />
      </Suspense>
    </div>
  );
}
