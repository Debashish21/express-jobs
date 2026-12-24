import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight, ScanText } from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { jobBySlug, jobsByCategory, LIVE } from "@/lib/jobs/source";
import { CATEGORY_MAP, isCategorySlug } from "@/data/categories";
import { formatPostedAgo, formatSalary } from "@/lib/format";
import { SaveJobButton } from "@/components/jobs/SaveJobButton";
import { PageMasthead } from "@/components/layout/PageMasthead";
import {
  JobDetailBody,
  JobFacts,
  jobFacts,
} from "@/components/jobs/JobDetailBody";
import { jobAgeDays } from "@/lib/job-meta";
import { FreshStamp, OpenAWhileNote } from "@/components/jobs/Freshness";
import { TrustLine } from "@/components/jobs/TrustLine";
import { closedOnDate, sourceLine } from "@/lib/liveness";

// Real jobs open and close daily: render each page again at most every 5 minutes, never keep it for good.
export const revalidate = 300;

export function generateStaticParams() {
  // Real jobs change daily, so they're rendered when asked for, not at build time.
  if (LIVE) return [];
  return ALL_JOBS.map((job) => ({ category: job.category, slug: job.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const job = await jobBySlug(slug);
  if (!job) return { title: "Role not found" };
  const closed = job.status === "closed";
  return {
    title: `${closed ? "Closed: " : ""}${job.title} at ${job.company}, ${job.city}`,
    description: job.salary ? `${formatSalary(job.salary)}. ${job.summary}` : job.summary,
    // A closed job's page stays up a week for people who saved or shared it; search engines should drop it.
    ...(closed && { robots: { index: false } }),
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category: catSlug, slug } = await params;
  if (!isCategorySlug(catSlug)) notFound();
  const job = await jobBySlug(slug);
  if (!job || job.category !== catSlug) notFound();

  const category = CATEGORY_MAP[job.category];
  const closed = job.status === "closed";
  // Closest first: same specialisation, then newest.
  const related = (await jobsByCategory(job.category))
    .filter((j) => j.id !== job.id && j.id !== job.duplicateOf)
    .sort(
      (a, b) =>
        Number(b.subRole === job.subRole) - Number(a.subRole === job.subRole) ||
        jobAgeDays(a) - jobAgeDays(b),
    )
    .slice(0, 4);

  const posted = new Date();
  posted.setDate(posted.getDate() - jobAgeDays(job));

  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description: [
      job.summary,
      ...job.responsibilities,
      ...job.requirements,
    ].join(" "),
    datePosted: posted.toISOString().slice(0, 10),
    hiringOrganization: { "@type": "Organization", name: job.company },
    ...(job.workMode === "Remote"
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: { "@type": "Country", name: "IN" },
        }
      : {
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: job.city,
              addressCountry: "IN",
            },
          },
        }),
    // Only a salary the company stated goes into search-engine markup; never our estimates.
    ...(job.salary?.label === "stated" && {
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: "INR",
        value: {
          "@type": "QuantitativeValue",
          minValue: job.salary.minLpa * 100000,
          maxValue: job.salary.maxLpa * 100000,
          unitText: "YEAR",
        },
      },
    }),
  };

  return (
    <div className="bg-bg">
      {!closed && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <PageMasthead
        crumbs={[
          { href: "/jobs", label: "Jobs" },
          { href: `/jobs/${category.slug}`, label: category.shortName },
          { label: job.title },
        ]}
        eyebrow={
          <>
            <CompanyLogo
              company={job.company}
              size="sm"
              className="me-2 border-white/20 align-[-7px]"
            />
            <span className="font-medium text-white">{job.company}</span>
            <span className="text-white/75">
              {" "}
              · {job.subRole} · posted{" "}
              {formatPostedAgo(jobAgeDays(job)).toLowerCase()}
              {job.openings ? ` · ${job.openings} openings` : ""}
            </span>
          </>
        }
        title={job.title}
        aside={<FreshStamp job={job} className="size-24 md:-mt-20 md:size-36" />}
        asideBeside
      >
        <div className="mt-7">
          <JobFacts facts={jobFacts(job)} tone="dark" />
        </div>
        {closed ? (
          <div
            role="status"
            className="mt-6 max-w-2xl rounded-2xl border border-white/20 bg-white/10 px-5 py-4"
          >
            <p className="text-[15px] font-semibold text-white">
              This job closed{job.closedAt ? ` on ${closedOnDate(job.closedAt)}` : ""}.
            </p>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              {sourceLine(job).replace(/^From /, "It’s no longer on ")}, so it
              can&rsquo;t be applied for. We keep this page for a week after a
              job closes.
            </p>
            <Link
              href={`/jobs/${category.slug}`}
              className="press mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-ink hover:bg-white/90"
            >
              See open {category.shortName} roles
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ) : (
        <>
        <div className="mt-6 hidden flex-wrap items-center gap-3 sm:flex">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="press inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-ink hover:bg-white/90"
          >
            Apply on {job.company}’s site
            <ArrowUpRight
              className="size-4"
              strokeWidth={2}
              aria-hidden="true"
            />
          </a>
          <Link
            href={`/ats-scanner?job=${job.slug}`}
            className="press inline-flex h-11 items-center gap-2 rounded-full border border-white/25 px-5 text-[15px] font-medium text-white hover:bg-white/10"
          >
            <ScanText
              className="size-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Check my fit
          </Link>
          <SaveJobButton
            jobId={job.id}
            jobTitle={job.title}
            variant="full"
            tone="dark"
          />
        </div>
        <TrustLine job={job} tone="dark" className="mt-4" />
        <OpenAWhileNote job={job} tone="dark" className="mt-3" />
        </>
        )}
      </PageMasthead>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
          <article className="min-w-0">
            <JobDetailBody job={job} />
          </article>

          {related.length > 0 && (
            <aside
              aria-labelledby="related-heading"
              className="lg:sticky lg:top-24"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  id="related-heading"
                  className="text-base font-semibold text-ink"
                >
                  More in {category.shortName}
                </h2>
                <Link
                  href={`/jobs/${category.slug}`}
                  className="text-sm font-medium text-accent-text hover:underline"
                >
                  See all
                </Link>
              </div>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {related.map((rel) => (
                  <li key={rel.id}>
                    <Link
                      href={`/jobs/${rel.category}/${rel.slug}`}
                      className="group flex items-start gap-3 py-3.5"
                    >
                      <CompanyLogo
                        company={rel.company}
                        className="mt-0.5 size-9!"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium leading-snug text-ink transition-colors [overflow-wrap:anywhere] group-hover:text-accent-text">
                          {rel.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-muted">
                          {rel.company} · {rel.city}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                        {formatSalary(rel.salary)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/ats-scanner"
                className="group mt-6 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-[color-mix(in_oklch,var(--accent),transparent_60%)]"
              >
                <ScanText
                  className="size-5 shrink-0 text-accent-text"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 text-sm text-muted">
                  <span className="block font-medium text-ink">
                    Not sure you’re a fit?
                  </span>
                  Score your resume against this role in under a minute.
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </aside>
          )}
        </div>
      </div>

      {/* Phones: keep the apply path one tap away while reading. */}
      {!closed && (
      <div className="no-print sticky bottom-0 z-30 border-t border-line bg-[color-mix(in_oklch,var(--surface),transparent_6%)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:hidden">
        <div className="flex items-center gap-2">
          <SaveJobButton jobId={job.id} jobTitle={job.title} />
          <Link
            href={`/ats-scanner?job=${job.slug}`}
            aria-label="Check my fit"
            className="press flex size-10 shrink-0 items-center justify-center rounded-full border border-line text-ink"
          >
            <ScanText
              className="size-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="press flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-medium text-accent-ink"
          >
            Apply on company site
            <ArrowUpRight
              className="size-4"
              strokeWidth={2}
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
      )}
    </div>
  );
}
