"use client";

import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { checkedAgo, checkedOn, sourceLine } from "@/lib/liveness";
import type { JobListing } from "@/types/portal";

/**
 * Where the job came from and when our daily run last saw it live:
 * "From Stripe's Greenhouse board · stripe.com · Checked 5 h ago".
 * The hours need the visitor's clock, so the first paint (and the server) says "Checked 22 Dec".
 */
export function TrustLine({
  job,
  tone = "light",
  className = "",
}: {
  job: Pick<JobListing, "company" | "source" | "lastSeenAt" | "status">;
  tone?: "light" | "dark";
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const from = sourceLine(job);
  if (!from) return null;
  const domain = job.source.companyDomain;
  const checked = job.status === "open" ? (now === null ? checkedOn(job.lastSeenAt) : checkedAgo(job.lastSeenAt, now)) : "";

  return (
    <p
      className={`flex flex-wrap items-center gap-x-1.5 text-[13px] ${tone === "dark" ? "text-white/70" : "text-muted"} ${className}`}
    >
      <BadgeCheck
        className={`size-3.5 shrink-0 ${tone === "dark" ? "text-white/80" : "text-accent-text"}`}
        strokeWidth={2}
        aria-hidden="true"
      />
      <span>{from}</span>
      {domain && <span aria-hidden="true">·</span>}
      {domain && <span>{domain}</span>}
      {checked && <span aria-hidden="true">·</span>}
      {checked && <span>{checked}</span>}
    </p>
  );
}
