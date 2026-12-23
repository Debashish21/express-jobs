"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { Bookmark, MapPin, ScanText, Trash2 } from "lucide-react";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { Sheet } from "@/components/ui/Sheet";
import { formatSalary, plural } from "@/lib/format";
import { fetchSaved, splitSaved, type SavedLookup } from "@/lib/jobs/saved";
import { closedOnDate } from "@/lib/liveness";

/** Look every saved job up again once what we know is this old: a job can close while the tab is open. */
const STALE_MS = 5 * 60 * 1000;

export function SavedJobsDrawer() {
  const { savedJobIds, toggleSaveJob, removeSavedJobs, clearSavedJobs, savedDrawerOpen, setSavedDrawerOpen } =
    usePortalState();
  const close = () => setSavedDrawerOpen(false);

  const [known, setKnown] = useState<SavedLookup>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const checkedAt = useRef(0);
  const knownRef = useRef(known);
  knownRef.current = known;

  useEffect(() => {
    if (!savedDrawerOpen) return;
    const stale = Date.now() - checkedAt.current > STALE_MS;
    const wanted = stale ? savedJobIds : splitSaved(savedJobIds, knownRef.current).pending;
    if (wanted.length === 0) return;
    const ctrl = new AbortController();
    setFailed(false);
    fetchSaved(wanted, ctrl.signal)
      .then((found) => {
        if (ctrl.signal.aborted) return;
        if (stale) checkedAt.current = Date.now();
        setKnown((prev) => ({ ...prev, ...found }));
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, [savedDrawerOpen, savedJobIds, attempt]);

  const { jobs, gone, pending } = splitSaved(savedJobIds, known);
  const count = savedJobIds.length;

  return (
    <Sheet
      open={savedDrawerOpen}
      onClose={close}
      title="Saved roles"
      description={count > 0 ? `${plural(count, "role")}, stored on this device` : undefined}
      footer={
        count > 0 ? (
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
      {count === 0 ? (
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
        <>
          {pending.length > 0 && !failed && (
            <p role="status" className="px-5 py-4 text-sm text-muted">
              Loading your saved roles…
            </p>
          )}
          {failed && (
            <div role="alert" className="flex items-center justify-between gap-3 px-5 py-4 text-sm text-muted">
              <p>{pending.length > 0 ? "Couldn’t load your saved roles." : "Couldn’t check if these are still open."}</p>
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="press shrink-0 font-medium text-accent-text hover:underline"
              >
                Try again
              </button>
            </div>
          )}
          <ul className="divide-y divide-line">
            {jobs.map((job) => (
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
                    {job.salary && (
                      <span className="font-semibold tabular-nums text-ink">{formatSalary(job.salary)}</span>
                    )}
                  </p>
                  {job.status === "closed" ? (
                    <p className="mt-3 text-[13px] font-medium text-ink">
                      Closed{job.closedAt ? ` on ${closedOnDate(job.closedAt)}` : ""}
                    </p>
                  ) : (
                    <Link
                      href={`/ats-scanner?job=${job.slug}`}
                      onClick={close}
                      className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
                    >
                      <ScanText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Check my fit
                    </Link>
                  )}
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
          {gone.length > 0 && (
            <div className="flex items-start justify-between gap-3 border-t border-line px-5 py-4 text-sm text-muted">
              <p>
                {plural(gone.length, "saved role")} {gone.length === 1 ? "is" : "are"} no longer listed.
              </p>
              <button
                type="button"
                onClick={() => removeSavedJobs(gone)}
                className="press shrink-0 font-medium text-accent-text hover:underline"
              >
                Remove
              </button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
