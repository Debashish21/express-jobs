"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Star } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { CATEGORY_ICONS, type TrackIconComponent } from "@/data/category-icons";
import { computeQuickSkillMatchScore } from "@/lib/job-filters";
import { SectionHeading } from "@/components/home/SectionHeading";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { JobRow } from "@/components/jobs/JobRow";
import type { CategorySlug } from "@/types/portal";
import { formatCount } from "@/lib/format";
import type { Openings } from "@/lib/home/sections";

type Filter = CategorySlug | "top";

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

const TRACK_OPTIONS = [
  ...CATEGORIES.map((c) => ({
    value: c.slug as Filter,
    label: <TabLabel icon={CATEGORY_ICONS[c.slug]}>{c.shortName}</TabLabel>,
    ariaLabel: c.shortName,
  })),
];

export function FeaturedJobsSection({ openings }: { openings: Openings }) {
  const [filter, setFilter] = useState<Filter>("top");
  const { resumeSkills } = usePortalState();
  const { jobs, total } =
    openings.tabs.find((t) => t.value === filter) ?? openings.tabs[0];
  const topLabel = openings.featured ? "Featured" : "Newest";
  const options = [
    {
      value: "top" as Filter,
      label: (
        <TabLabel icon={openings.featured ? Star : Clock}>{topLabel}</TabLabel>
      ),
      ariaLabel: topLabel,
    },
    ...TRACK_OPTIONS,
  ];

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
            options={options}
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
              showFeaturedBadge={filter !== "top"}
              variant="glance"
            />
          ))}
        </div>

        <Link
          href={filter === "top" ? "/jobs" : `/jobs/${filter}`}
          className="press group mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-medium text-ink hover:border-[color-mix(in_oklch,var(--accent),transparent_55%)] hover:text-accent-text"
        >
          <span className="tabular-nums">
            See all {formatCount(total)}{" "}
            {filter === "top"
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
