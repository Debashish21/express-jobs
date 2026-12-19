"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { CATEGORIES } from "@/data/categories";
import { CATEGORY_ICONS, type TrackIconComponent } from "@/data/category-icons";
import { computeQuickSkillMatchScore } from "@/lib/job-filters";
import { SectionHeading } from "@/components/home/SectionHeading";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { JobRow } from "@/components/jobs/JobRow";
import type { CategorySlug } from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

type Filter = CategorySlug | "featured";

function TabLabel({
  icon: Icon,
  children,
}: {
  icon: TrackIconComponent | typeof Star;
  children: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon
        className="size-4 shrink-0 opacity-70"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

const OPTIONS = [
  {
    value: "featured" as Filter,
    label: <TabLabel icon={Star}>Featured</TabLabel>,
    ariaLabel: "Featured",
  },
  ...CATEGORIES.map((c) => ({
    value: c.slug as Filter,
    label: <TabLabel icon={CATEGORY_ICONS[c.slug]}>{c.shortName}</TabLabel>,
    ariaLabel: c.shortName,
  })),
];

export function FeaturedJobsSection() {
  const [filter, setFilter] = useState<Filter>("featured");
  const { resumeSkills } = usePortalState();

  const jobs = useMemo(() => {
    const pool =
      filter === "featured"
        ? ALL_JOBS.filter((j) => j.featured)
        : ALL_JOBS.filter((j) => j.category === filter);
    return [...pool]
      .sort((a, b) => jobAgeDays(a) - jobAgeDays(b))
      .slice(0, 5);
  }, [filter]);

  const total =
    filter === "featured"
      ? ALL_JOBS.length
      : ALL_JOBS.filter((j) => j.category === filter).length;

  return (
    <section
      aria-labelledby="openings-heading"
      className="border-y border-line bg-surface-subtle/50 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          id="openings-heading"
          lead="Fresh this week."
          tail="The newest roles across India."
        />

        <div className="-mx-4 mt-9 px-4 sm:mx-0 sm:px-0">
          <SegmentedControl
            label="Filter openings by track"
            options={OPTIONS}
            value={filter}
            onChange={setFilter}
          />
        </div>

        <div className="surface-card mt-4 divide-y divide-line overflow-hidden">
          {jobs.map((job) => (
            <JobRow
              key={job.id}
              job={job}
              matchScore={
                resumeSkills.length > 0
                  ? computeQuickSkillMatchScore(job, resumeSkills)
                  : null
              }
              showFeaturedBadge={filter !== "featured"}
              variant="glance"
            />
          ))}
        </div>

        <Link
          href={filter === "featured" ? "/jobs" : `/jobs/${filter}`}
          className="press group mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-medium text-ink hover:border-[color-mix(in_oklch,var(--accent),transparent_55%)] hover:text-accent-text"
        >
          <span className="tabular-nums">
            See all {total}{" "}
            {filter === "featured"
              ? "roles"
              : CATEGORIES.find((c) => c.slug === filter)?.shortName + " roles"}
          </span>
          <ArrowRight
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}
