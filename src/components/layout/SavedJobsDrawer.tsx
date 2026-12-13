"use client";

import Link from "next/link";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { Bookmark, MapPin, ScanText, Trash2 } from "lucide-react";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { Sheet } from "@/components/ui/Sheet";
import { ALL_JOBS } from "@/data/jobs";
import { formatLpaRange } from "@/lib/format";

export function SavedJobsDrawer() {
  const { savedJobIds, toggleSaveJob, clearSavedJobs, savedDrawerOpen, setSavedDrawerOpen } = usePortalState();
  const close = () => setSavedDrawerOpen(false);

  const savedJobs = savedJobIds
    .map((id) => ALL_JOBS.find((j) => j.id === id))
    .filter((job): job is NonNullable<typeof job> => Boolean(job));

  return (
    <Sheet
      open={savedDrawerOpen}
      onClose={close}
      title="Saved roles"
      description={
        savedJobs.length > 0
          ? `${savedJobs.length} ${savedJobs.length === 1 ? "role" : "roles"}, stored on this device`
          : undefined
      }
      footer={
        savedJobs.length > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={clearSavedJobs}
              className="press inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-muted hover:bg-danger-soft hover:text-danger"
            >
              Clear all
            </button>
            <Link
              href="/ats-scanner"
              onClick={close}
              className="press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white hover:bg-accent"
            >
              <ScanText className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Check my resume
            </Link>
          </div>
        ) : undefined
      }
    >
      {savedJobs.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <Bookmark className="mx-auto size-6 text-faint" strokeWidth={1.5} aria-hidden="true" />
          <p className="mt-4 text-[15px] font-semibold text-ink">Nothing saved yet</p>
          <p className="mx-auto mt-1.5 max-w-[30ch] text-sm leading-relaxed text-muted">
            Tap the bookmark on any role to keep a shortlist. It stays on this device.
          </p>
          <Link
            href="/jobs"
            onClick={close}
            className="press mt-6 inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
          >
            Browse open roles
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {savedJobs.map((job) => (
            <li key={job.id} className="flex items-start gap-3 px-5 py-4">
              <CompanyLogo company={job.company} className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/jobs/${job.category}/${job.slug}`}
                  onClick={close}
                  className="block text-[15px] font-semibold leading-snug text-ink transition-colors hover:text-accent-text"
                >
                  {job.title}
                </Link>
                <p className="mt-0.5 truncate text-[13px] text-muted">{job.company}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-faint" strokeWidth={1.75} aria-hidden="true" />
                    {job.city}
                  </span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatLpaRange(job.ctcMinLpa, job.ctcMaxLpa)}
                  </span>
                </p>
                <Link
                  href={`/ats-scanner?job=${job.slug}`}
                  onClick={close}
                  className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
                >
                  <ScanText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Check my fit
                </Link>
              </div>
              <button
                type="button"
                onClick={() => toggleSaveJob(job.id, job.title)}
                className="press hit-area flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
                aria-label={`Remove ${job.title} from saved`}
              >
                <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
