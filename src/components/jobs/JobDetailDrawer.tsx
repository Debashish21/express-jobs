"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Maximize2, ScanText } from "lucide-react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { formatPostedAgo } from "@/lib/format";
import { OpenAWhileNote } from "@/components/jobs/Freshness";
import { TrustLine } from "@/components/jobs/TrustLine";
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

type Details = Pick<JobListing, "responsibilities" | "requirements" | "hiringProcess">;
type DetailsState = { slug: string; details: Details | null; failed: boolean };

/**
 * A list's jobs are slim (see `JobListing.listOnly`): fetch the rest when one is opened. Returns the
 * full job, or null while it loads; `failed` when it couldn't be loaded.
 */
function useFullJob(job: JobListing | null): { full: JobListing | null; failed: boolean } {
  const [state, setState] = useState<DetailsState | null>(null);
  const slug = job?.listOnly ? job.slug : null;
  useEffect(() => {
    if (!slug) return;
    const ctrl = new AbortController();
    fetch(`/api/jobs/${encodeURIComponent(slug)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Details>) : Promise.reject(new Error(String(r.status)))))
      .then((details) => setState({ slug, details, failed: false }))
      .catch(() => {
        if (!ctrl.signal.aborted) setState({ slug, details: null, failed: true });
      });
    return () => ctrl.abort();
  }, [slug]);
  if (!job) return { full: null, failed: false };
  if (!job.listOnly) return { full: job, failed: false };
  if (state?.slug !== job.slug) return { full: null, failed: false };
  return { full: state.details ? { ...job, ...state.details, listOnly: false } : null, failed: state.failed };
}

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
  const { full, failed } = useFullJob(job);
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
            {job.openings ? ` · ${job.openings} openings` : ""}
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
        <div className="space-y-3">
          <JobFacts facts={jobFacts(job)} />
          <TrustLine job={job} />
          <OpenAWhileNote job={job} />
        </div>
        {matchScore !== null && matchScore > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-surface-subtle px-4 py-3 text-sm">
            <span className="text-muted">Your resume against this role</span>
            <MatchBadge score={matchScore} />
          </div>
        )}
        {full ? (
          <JobDetailBody job={full} />
        ) : failed ? (
          <p className="text-[15px] leading-relaxed text-muted">
            The details didn’t load. Open the full page to see them.
          </p>
        ) : (
          <div aria-busy="true" aria-label="Loading the role details" className="space-y-3">
            {[92, 80, 86, 64].map((w) => (
              <div key={w} className="h-4 animate-pulse rounded bg-surface-subtle" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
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
