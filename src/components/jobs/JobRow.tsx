"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarClock,
  MapPin,
  ScanText,
  UsersRound,
} from "lucide-react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import type { JobListing, SalaryInfo } from "@/types/portal";
import {
  formatExperienceRange,
  formatLpaRange,
  formatNotice,
  SALARY_NOT_STATED,
} from "@/lib/format";
import { SaveJobButton } from "@/components/jobs/SaveJobButton";
import { FreshnessTag } from "@/components/jobs/Freshness";

interface JobRowProps {
  job: JobListing;
  matchScore?: number | null;
  /** When set, a plain click opens the quick view instead of navigating. Modified clicks still open the page. */
  onOpen?: (job: JobListing) => void;
  headingLevel?: "h2" | "h3";
  /** Off where every row is featured anyway, so the pill stops repeating itself. */
  showFeaturedBadge?: boolean;
  /**
   * "browse" (the job board) adds notice terms and a fit check. "glance" (home page) is the short
   * version: the essentials and a direct Apply.
   */
  variant?: "browse" | "glance";
}

/** "₹28–48" carries the weight; the unit steps back so the number reads first. */
export function LpaFigure({
  min,
  max,
  className = "",
}: {
  min: number;
  max: number;
  className?: string;
}) {
  const [figure] = formatLpaRange(min, max).split(" LPA");
  return (
    <span className={`whitespace-nowrap tabular-nums ${className}`}>
      <span className="font-semibold tracking-[-0.02em] text-ink">
        {figure}
      </span>
      <span className="ms-1 text-[max(0.72em,11.5px)] font-medium text-muted">
        LPA
      </span>
    </span>
  );
}

/** The salary, or a quiet "Salary not stated". Estimates are marked so they're never read as the company's figure. */
export function SalaryFigure({
  salary,
  className = "",
}: {
  salary: SalaryInfo | null;
  className?: string;
}) {
  if (!salary) {
    return (
      <span className={`whitespace-nowrap text-[max(0.8em,12.5px)] font-medium text-muted ${className}`}>
        {SALARY_NOT_STATED}
      </span>
    );
  }
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <LpaFigure min={salary.minLpa} max={salary.maxLpa} />
      {salary.label === "estimate" && (
        <span className="ms-1 text-[max(0.7em,11px)] font-medium text-muted" title="Our estimate, not stated by the company">
          est.
        </span>
      )}
    </span>
  );
}

export function MatchBadge({
  score,
  className = "",
}: {
  score: number;
  className?: string;
}) {
  const tone =
    score >= 70
      ? "bg-success-soft text-success"
      : score >= 40
        ? "bg-warning-soft text-warning"
        : "bg-surface-subtle text-muted";
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2 text-xs font-semibold tabular-nums ${tone} ${className}`}
    >
      {score}% match
    </span>
  );
}

export function JobRow({
  job,
  matchScore = null,
  onOpen,
  headingLevel = "h3",
  showFeaturedBadge = true,
  variant = "browse",
}: JobRowProps) {
  const href = `/jobs/${job.category}/${job.slug}`;
  const Heading = headingLevel;
  const showMatch = matchScore !== null && matchScore > 0;
  const glance = variant === "glance";

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpen(job);
  }

  return (
    <div className="@container">
      <article className="group relative grid grid-cols-1 gap-3 px-4 py-4 transition-colors duration-150 hover:bg-[color-mix(in_oklch,var(--surface-subtle),transparent_40%)] sm:px-5 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-center @3xl:gap-8">
        <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
          <CompanyLogo company={job.company} className="mt-0.5 sm:size-11" />
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
              <span className="min-w-0 truncate font-semibold text-ink">{job.company}</span>
              {showFeaturedBadge && job.featured && (
                <span className="shrink-0 rounded-full bg-accent-soft px-2 py-px text-xs font-medium text-accent-text">
                  Featured
                </span>
              )}
              {showMatch && <MatchBadge score={matchScore} className="ms-auto @3xl:hidden" />}
            </p>
            <Heading className="mt-1 text-pretty text-[17px] [overflow-wrap:anywhere] font-semibold leading-[1.3] tracking-[-0.018em] text-ink sm:text-lg">
              <Link
                href={href}
                onClick={handleClick}
                className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-accent md:group-hover:text-accent-text"
              >
                {job.title}
              </Link>
            </Heading>
            <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <li className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {job.city}
                  {job.workMode !== "Remote" && <span className="text-faint"> · {job.workMode}</span>}
                </span>
              </li>
              <li className="inline-flex items-center gap-1.5 tabular-nums">
                <BriefcaseBusiness className="size-3.5 shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />
                {formatExperienceRange(job.minYears, job.maxYears)}
              </li>
              {job.openings && (
                <li className="inline-flex items-center gap-1.5 tabular-nums">
                  <UsersRound className="size-3.5 shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />
                  {job.openings} openings
                </li>
              )}
              {!glance && job.notice && (
                <li className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <span className="sr-only">Notice period: </span>
                    {formatNotice(job.notice)}
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Under the text on narrow rows, lined up past the logo; phones need the full width for the pill. */}
        <div className="flex items-center justify-between gap-3 @md:@max-3xl:ps-[60px] @3xl:justify-end @3xl:gap-5">
          <div className="min-w-0 @3xl:text-end">
            <p className="text-lg leading-none">
              <SalaryFigure salary={job.salary} />
            </p>
            <p className="mt-1.5 text-[13px] leading-snug text-muted">
              {job.salary?.structure && (
                <span className="hidden sm:inline">
                  {job.salary.structure}
                  <span aria-hidden="true" className="px-1.5 text-faint">
                    ·
                  </span>
                </span>
              )}
              <FreshnessTag job={job} />
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {showMatch && (
              <span className="hidden @3xl:contents">
                <MatchBadge score={matchScore} />
              </span>
            )}
            {!glance && (
              <Link
                href={`/ats-scanner?job=${job.slug}`}
                aria-label={`Check your resume against ${job.title} at ${job.company}`}
                title="Check your resume against this role"
                className="press hit-area relative z-10 hidden size-10 items-center justify-center rounded-full border border-line sm:inline-flex bg-surface text-ink hover:border-[color-mix(in_oklch,var(--accent),transparent_55%)] hover:text-accent-text"
              >
                <ScanText className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Apply for ${job.title} at ${job.company} (opens the employer’s site)`}
              className="press hit-area relative z-10 inline-flex h-10 items-center gap-1 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-accent"
            >
              Apply
              <ArrowUpRight className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            </a>
            <SaveJobButton jobId={job.id} jobTitle={job.title} />
          </div>
        </div>
      </article>
    </div>
  );
}
