"use client";

import { useId } from "react";
import { formatPostedAgo } from "@/lib/format";
import { freshnessOf, openFor, postedPhrase } from "@/lib/freshness";
import { useNow } from "@/lib/use-now";
import type { JobListing } from "@/types/portal";

/**
 * A job's freshness by the server's clock at first, then the visitor's: a page can be served from a
 * cache, and yesterday's page must not say "live today".
 */
function useFreshness(job: JobListing) {
  const now = useNow();
  return freshnessOf(job, now ?? Date.parse(job.readAt ?? job.lastSeenAt));
}

/** In lists: the FRESH pill, a plain "3w ago", or how long an older job has been open. */
export function FreshnessTag({ job }: { job: JobListing }) {
  const { tier, postedDays, openDays } = useFreshness(job);
  if (tier === "fresh") {
    return (
      <span
        title={`${postedPhrase(postedDays)}, and on the company’s own board in today’s check`}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-accent-text py-0.5 pe-2.5 ps-2 text-xs font-bold tabular-nums text-accent-text"
      >
        <span aria-hidden="true" className="size-2 rounded-full bg-accent-text" />
        <span className="tracking-[0.06em]">FRESH</span>
        <span className="sr-only">, posted </span>
        <span aria-hidden="true">·</span>
        {postedDays <= 0 ? "today" : `${postedDays}d`}
      </span>
    );
  }
  if (tier === "active") {
    return (
      <span className={`whitespace-nowrap tabular-nums ${postedDays <= 1 ? "font-medium text-accent-text" : ""}`}>
        {formatPostedAgo(postedDays)}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
        tier === "long" ? "bg-warning-soft text-warning" : "bg-surface-subtle text-muted"
      }`}
    >
      {openFor(openDays)}
    </span>
  );
}

/** The rubber stamp on a job page's header. Nothing unless the job is fresh. */
export function FreshStamp({ job, className = "" }: { job: JobListing; className?: string }) {
  const { tier, postedDays } = useFreshness(job);
  const ring = `ring-${useId().replace(/[^\w-]/g, "")}`;
  if (tier !== "fresh") return null;
  const posted = postedPhrase(postedDays);
  return (
    <svg
      viewBox="0 0 168 168"
      role="img"
      aria-label={`Fresh: ${posted.toLowerCase()}, live on the company’s own board today`}
      className={`-rotate-[10deg] text-accent-text ${className}`}
    >
      <defs>
        <path id={ring} d="M84,84 m-55.5,0 a55.5,55.5 0 1,1 111,0 a55.5,55.5 0 1,1 -111,0" />
      </defs>
      <circle cx="84" cy="84" r="80" fill="#fff" stroke="currentColor" strokeWidth="4" />
      <circle cx="84" cy="84" r="72" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="84" cy="84" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* The length is set so any wording goes exactly once around the ring. */}
      <text fontSize="11" fontWeight="700" fill="currentColor" textLength="345" lengthAdjust="spacing">
        <textPath href={`#${ring}`} textLength="345" lengthAdjust="spacing">
          {`${posted.toUpperCase()} • LIVE TODAY • `}
        </textPath>
      </text>
      <text
        x="84"
        y="93"
        textAnchor="middle"
        className="font-display"
        fontSize="26"
        fontWeight="700"
        letterSpacing="1"
        fill="currentColor"
      >
        FRESH
      </text>
    </svg>
  );
}

/** For a job open over 45 days: how long, and for over 90 days what that often means. */
export function OpenAWhileNote({
  job,
  tone = "light",
  className = "",
}: {
  job: JobListing;
  tone?: "light" | "dark";
  className?: string;
}) {
  const { tier } = useFreshness(job);
  if (job.status !== "open" || (tier !== "while" && tier !== "long")) return null;
  return (
    <p
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] ${tone === "dark" ? "text-white/80" : "text-muted"} ${className}`}
    >
      <FreshnessTag job={job} />
      {tier === "long" && <span>May be a standing role. Apply, but keep looking.</span>}
    </p>
  );
}
