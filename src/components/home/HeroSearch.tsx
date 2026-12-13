"use client";

import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { INDIA_CITIES } from "@/data/india-locations";
import { ALL_JOBS } from "@/data/jobs";

// Built from the listings themselves so the strip never names a company we don't list.
const HIRING_COMPANIES = Array.from(new Set(ALL_JOBS.map((j) => j.company)))
  .filter((name) => name.length <= 14)
  .slice(0, 16);

const QUICK_FILTERS = [
  { label: "GenAI", href: "/jobs?q=GenAI" },
  { label: "Freshers", href: "/jobs?experience=Intern+%2F+Fresher" },
  { label: "Remote", href: "/jobs?workMode=Remote" },
];

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("all");

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city !== "all") params.set("city", city);
    const qs = params.toString();
    router.push(qs ? `/jobs?${qs}` : "/jobs");
  }

  return (
    <section className="sky-hero on-dark overflow-x-clip">
      <div className="guide-lines mx-auto max-w-6xl px-4 pb-12 pt-32 text-center sm:px-6 sm:pb-16 sm:pt-40">
        <Link
          href="/jobs"
          style={delay(0)}
          className="reveal group inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.08] py-1 pe-1.5 ps-3.5 text-[13px] text-white/90 backdrop-blur-md transition-colors duration-200 hover:bg-white/[0.13]"
        >
          <span className="tabular-nums">
            {ALL_JOBS.length} open roles across India
          </span>
          <span className="inline-flex h-7 items-center gap-1 rounded-full border-s border-white/15 ps-3 pe-2 font-medium text-white">
            Browse
            <ArrowRight
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </Link>

        <h1 className="font-display mx-auto mt-7 max-w-3xl text-[length:var(--text-hero)] font-semibold leading-[1.05] tracking-[-0.035em]">
          <span
            style={delay(80)}
            className="reveal block text-balance text-white"
          >
            Your job is hard enough.
          </span>
          <span
            style={delay(160)}
            className="reveal block text-balance text-[var(--sky-tint)]"
          >
            Switching shouldn’t be.
          </span>
        </h1>

        <p
          style={delay(260)}
          className="reveal mx-auto mt-5 max-w-[34rem] text-pretty text-base leading-relaxed text-white/80 sm:text-lg"
        >
          Find open roles across India, then check your resume against the one
          you want before you apply.
        </p>

        <div className="relative mx-auto mt-9 max-w-xl">
          <div
            aria-hidden="true"
            className="fade-in pointer-events-none absolute -inset-x-10 -inset-y-8 rounded-[48px] bg-[radial-gradient(closest-side,oklch(1_0_0/0.3),transparent)]"
            style={delay(420)}
          />
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Search jobs"
            style={delay(380)}
            className="card-in relative rounded-2xl bg-surface p-2 text-start text-ink shadow-[var(--shadow-float)] transition-shadow duration-200 focus-within:shadow-[var(--shadow-float),0_0_0_3px_color-mix(in_oklch,var(--accent),transparent_70%)]"
          >
            <div className="flex items-center gap-2.5 px-3">
              <Search
                className="size-[18px] shrink-0 text-faint"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <label htmlFor="hero-job-search" className="sr-only">
                Role, skill or company
              </label>
              <input
                id="hero-job-search"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Role, skill or company"
                className="h-12 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line px-1 pt-2">
              <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto pe-6 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] [scrollbar-width:none] sm:pe-0 sm:[mask-image:none] [&::-webkit-scrollbar]:hidden">
                <div className="relative shrink-0">
                  <MapPin
                    className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <label htmlFor="hero-city" className="sr-only">
                    City
                  </label>
                  <select
                    id="hero-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-9 appearance-none rounded-full bg-surface-subtle pe-7 ps-7 text-base font-medium text-ink transition-colors sm:text-[13px] hover:bg-[color-mix(in_oklch,var(--surface-subtle),var(--ink)_6%)] focus:outline-none focus-visible:outline-2"
                  >
                    <option value="all">All India</option>
                    {INDIA_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-muted"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                {QUICK_FILTERS.map((f) => (
                  <Link
                    key={f.label}
                    href={f.href}
                    className="press inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-medium text-muted hover:bg-accent-soft hover:text-accent-text"
                  >
                    {f.label}
                  </Link>
                ))}
              </div>

              <button
                type="submit"
                aria-label="Search jobs"
                className="press flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink hover:bg-accent-hover"
              >
                <ArrowRight
                  className="size-[18px]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 pb-10 pt-6 sm:flex-row sm:pt-10 sm:gap-10 sm:px-6 sm:pb-14">
        <p className="shrink-0 text-[13px] leading-snug text-muted sm:w-40">
          Open roles this week at
        </p>
        <div className="marquee-mask w-full min-w-0 flex-1">
          <ul
            className="marquee-track items-center py-1"
            aria-label="Companies with open roles"
          >
            {[0, 1].map((copy) =>
              HIRING_COMPANIES.map((company) => (
                <li
                  key={`${company}-${copy}`}
                  aria-hidden={copy === 1 || undefined}
                  className="flex shrink-0 items-center gap-2.5 pe-10 text-[15px] font-semibold tracking-[-0.015em] text-[color-mix(in_oklch,var(--ink),transparent_30%)]"
                >
                  <CompanyLogo
                    company={company}
                    size="sm"
                    className="size-8! rounded-lg! border-0! bg-transparent! p-0! mix-blend-multiply"
                  />
                  {company}
                </li>
              )),
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
