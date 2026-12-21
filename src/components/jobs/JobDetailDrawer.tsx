"use client";

import Link from "next/link";
import { ArrowUpRight, Maximize2, ScanText } from "lucide-react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { formatPostedAgo } from "@/lib/format";
import type { JobListing } from "@/types/portal";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { computeQuickSkillMatchScore } from "@/lib/job-filters";
import { Sheet } from "@/components/ui/Sheet";
import { SaveJobButton } from "@/components/jobs/SaveJobButton";
import { MatchBadge } from "@/components/jobs/JobRow";
import {
  JobDetailBody,
  JobFacts,
  jobFacts,
} from "@/components/jobs/JobDetailBody";
import { jobAgeDays } from "@/lib/job-meta";

/** Quick view of a listing without leaving the board. */
export function JobDetailDrawer({
  job,
  open,
  onClose,
}: {
  job: JobListing | null;
  open: boolean;
  onClose: () => void;
}) {
  const { resumeSkills } = usePortalState();
  if (!job) return null;

  const matchScore =
    resumeSkills.length > 0
      ? computeQuickSkillMatchScore(job, resumeSkills)
      : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width="lg"
      title={job.title}
      description={
        <span className="mt-1 flex items-center gap-2">
          <CompanyLogo company={job.company} size="sm" />
          <span className="min-w-0 truncate">
            <span className="font-medium text-ink">{job.company}</span> ·{" "}
            {job.subRole} · posted{" "}
            {formatPostedAgo(jobAgeDays(job)).toLowerCase()}
          </span>
        </span>
      }
      headerActions={<SaveJobButton jobId={job.id} jobTitle={job.title} />}
      footer={
        <div className="flex items-center gap-2">
          <Link
            href={`/jobs/${job.category}/${job.slug}`}
            className="me-auto hidden h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:bg-surface-subtle hover:text-ink sm:inline-flex"
          >
            <Maximize2
              className="size-3.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            Open full page
          </Link>
          <Link
            href={`/ats-scanner?job=${job.slug}`}
            className="press inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-surface-subtle"
          >
            <ScanText
              className="size-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Check my fit
          </Link>
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="press inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover sm:flex-none"
          >
            Apply
            <ArrowUpRight
              className="size-4"
              strokeWidth={2}
              aria-hidden="true"
            />
          </a>
        </div>
      }
    >
      <div className="space-y-6 px-5 py-5">
        <JobFacts facts={jobFacts(job)} />
        {matchScore !== null && matchScore > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-surface-subtle px-4 py-3 text-sm">
            <span className="text-muted">Your resume against this role</span>
            <MatchBadge score={matchScore} />
          </div>
        )}
        <JobDetailBody job={job} />
        <Link
          href={`/jobs/${job.category}/${job.slug}`}
          className="block text-sm font-medium text-accent-text hover:underline sm:hidden"
        >
          Open full page
        </Link>
      </div>
    </Sheet>
  );
}
