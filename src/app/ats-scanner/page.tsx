import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Crosshair,
  Filter,
  LockKeyhole,
  ScanText,
  Shuffle,
  type LucideIcon,
} from "lucide-react";
import { AtsScannerClient } from "@/components/ats/AtsScannerClient";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { SectionHeading } from "@/components/home/SectionHeading";

export const metadata: Metadata = {
  title: "ATS resume scan: is your resume job-ready?",
  description:
    "Run a free ATS scan of your PDF, DOCX or text resume against a real listing. Get a score out of 100, the missing skills and the fixes to make before you apply. Runs in your browser.",
};

function WorkbenchSkeleton() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6"
      aria-busy="true"
      aria-label="Loading resume scan"
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="surface-card h-[560px]" />
        <div className="surface-card h-[420px]" />
      </div>
    </div>
  );
}

const PROOF: { icon: LucideIcon; label: string }[] = [
  { icon: ScanText, label: "Read the way a hiring filter reads it" },
  { icon: Crosshair, label: "Against the exact job you want" },
  { icon: LockKeyhole, label: "Never leaves your browser" },
];

const WHY: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Filter,
    title: "Software reads it first.",
    body: "Many companies screen applications with an applicant tracking system. If the words the role asks for aren’t on your resume, a recruiter may never see it.",
  },
  {
    icon: Shuffle,
    title: "Every role wants different words.",
    body: "A resume tuned for one listing can miss on the next. Scan against the exact job, tailor, and scan again. The score updates as you edit.",
  },
  {
    icon: LockKeyhole,
    title: "Private by design.",
    body: "Your file is read on your device. Nothing is uploaded, stored or shared, so scan as many versions as you like.",
  },
];

export default function AtsScannerPage() {
  return (
    <div className="bg-bg">
      <div className="no-print">
        <PageMasthead
          eyebrow="Free ATS resume scan"
          title="Is your resume job-ready?"
          description="Scan it against a real listing. You get a score out of 100, the skills a filter will look for, and what to fix before you apply."
        >
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-white/85">
            {PROOF.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2">
                <Icon
                  className="size-4 shrink-0 text-white/70"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {label}
              </li>
            ))}
          </ul>
        </PageMasthead>
      </div>

      {/* Why first, then the scan: the reasons are short, and the tool sits right under them. */}
      <section
        aria-labelledby="why-scan-heading"
        className="no-print border-b border-line"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            id="why-scan-heading"
            lead="Why scan first?"
            tail="Get past the filter, then the person."
          />
          <ul className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            {WHY.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4 md:block">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
                  <Icon
                    className="size-5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <span className="block">
                  <h3 className="text-lg font-semibold tracking-[-0.02em] text-ink md:mt-4">
                    {title}
                  </h3>
                  <p className="mt-1.5 max-w-[38ch] text-[15px] leading-relaxed text-muted">
                    {body}
                  </p>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Suspense fallback={<WorkbenchSkeleton />}>
        <AtsScannerClient />
      </Suspense>

      <div className="no-print mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6 sm:pb-24">
        <Link
          href="/jobs?sort=ats-match"
          className="press group inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-medium text-ink hover:border-[color-mix(in_oklab,var(--accent),transparent_55%)] hover:text-accent-text"
        >
          Scanned? See roles ranked by your fit
          <ArrowRight
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      </div>
    </div>
  );
}
