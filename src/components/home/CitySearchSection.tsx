"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { computeHubMetrics } from "@/lib/job-filters";
import { plural } from "@/lib/format";
import { SectionHeading } from "@/components/home/SectionHeading";
import { CityLandmark, hasLandmark } from "@/components/home/CityLandmarks";
import { InViewSection } from "@/components/ui/InViewSection";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import type { IndiaCity } from "@/types/portal";

const REMOTE: IndiaCity = "Remote (India)";

// Worked out once from the listings, busiest city first.
const CITIES = computeHubMetrics(ALL_JOBS).map((hub) => {
  const jobs = ALL_JOBS.filter((j) => j.city === hub.city);
  // Companies hiring here, most roles first.
  const byCompany = new Map<string, number>();
  for (const j of jobs) byCompany.set(j.company, (byCompany.get(j.company) ?? 0) + 1);
  return {
    ...hub,
    label: hub.city === REMOTE ? "Remote" : hub.city,
    companies: [...byCompany.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name),
  };
});
type City = (typeof CITIES)[number];

// Cities with a landmark and a few roles get a postcard; the rest get a chip.
const POSTCARDS = CITIES.filter((c) => hasLandmark(c.city) && c.openCount >= 3);
const CHIPS = CITIES.filter((c) => !POSTCARDS.includes(c));

const cityHref = (city: IndiaCity) => `/jobs?${new URLSearchParams({ city }).toString()}`;

function SearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set("city", city);
    if (query.trim()) params.set("q", query.trim());
    router.push(`/jobs${params.size ? `?${params}` : ""}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Search roles by city"
      className="flex flex-col gap-2 rounded-[22px] border border-line bg-surface p-2 shadow-[var(--shadow-card)] transition-shadow duration-200 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent),transparent_75%)] sm:flex-row sm:items-center sm:rounded-full"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5 ps-3.5">
        <Search className="size-[18px] shrink-0 text-faint" strokeWidth={1.75} aria-hidden="true" />
        <label htmlFor="city-search" className="sr-only">
          Role, skill or company
        </label>
        <input
          id="city-search"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Role, skill or company"
          className="h-11 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:flex-none">
          <MapPin
            className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="city-select" className="sr-only">
            City
          </label>
          <select
            id="city-select"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="h-11 w-full appearance-none rounded-full bg-surface-subtle pe-9 ps-10 text-[15px] font-medium text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
          >
            <option value="">Any city</option>
            {CITIES.map((c) => (
              <option key={c.city} value={c.city}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        <button
          type="submit"
          className="press inline-flex h-11 shrink-0 items-center rounded-full bg-ink px-5 text-[15px] font-medium text-white hover:bg-accent"
        >
          Search
        </button>
      </div>
    </form>
  );
}

/** A small two-bump cloud. Clouds drift a little when the card is hovered. */
function Cloud({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 18"
      className={`absolute h-auto fill-[var(--surface)] opacity-90 transition-transform duration-700 [transition-timing-function:var(--ease-out)] ${className}`}
    >
      <path d="M10 18a7 7 0 0 1-1.2-13.9A10 10 0 0 1 27 3.5 8 8 0 0 1 40.5 9 4.5 4.5 0 0 1 43.5 18Z" />
    </svg>
  );
}

function Postcard({ city, index }: { city: City; index: number }) {
  const remote = city.city === REMOTE;
  // Alternate the clouds so a row of cards doesn't repeat itself.
  const flip = index % 2 === 1;
  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_oklab,var(--accent),transparent_60%)] hover:shadow-[var(--shadow-card)]">
      {/* The scene: a pale sky and two clouds that drift on hover, over the landmark. */}
      <div className="relative overflow-hidden bg-[linear-gradient(180deg,var(--landmark-sky)_0%,var(--surface)_100%)] px-3 pt-6 sm:px-6 sm:pt-8">
        <Cloud className={`top-5 w-10 group-hover:translate-x-3 sm:top-7 sm:w-14 ${flip ? "end-[10%]" : "start-[10%]"}`} />
        <Cloud
          className={`top-10 w-7 group-hover:-translate-x-2 sm:top-14 sm:w-10 ${flip ? "start-[24%]" : "end-[24%]"}`}
        />
        <CityLandmark
          city={city.city}
          className="relative mx-auto block h-auto w-full max-w-[17rem] text-[var(--landmark-ink)] transition-transform duration-300 [transition-timing-function:var(--ease-out)] group-hover:-translate-y-1"
          // Each card starts drawing a beat after the one before it.
          style={{ "--card-delay": `${index * 140}ms` } as CSSProperties}
        />
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-2 sm:px-6 sm:pb-6 sm:pt-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display min-w-0 truncate text-lg font-semibold tracking-[-0.03em] text-ink sm:text-2xl">
            <Link
              href={cityHref(city.city)}
              className="outline-none after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
            >
              {city.label}
            </Link>
          </h3>
          <ArrowRight
            className="hidden size-5 shrink-0 text-accent-text transition-transform duration-200 group-hover:translate-x-0.5 sm:block"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        <p className="mb-4 mt-0.5 text-[13px] text-muted sm:mb-5 sm:text-[14px]">
          {plural(city.openCount, "open role")}
          {remote && <span className="hidden sm:inline">, anywhere in India</span>}
        </p>


        {/* Who's hiring here: a stack of logos, then the count. */}
        <p className="mt-auto flex items-center gap-2.5 border-t border-line pt-3 text-[13px] text-muted sm:pt-3.5">
          <span aria-hidden="true" className="flex">
            {city.companies.slice(0, 4).map((name, i) => (
              <CompanyLogo
                key={name}
                company={name}
                size="sm"
                className={`rounded-full! ring-2 ring-surface ${i > 0 ? "-ms-1.5" : ""} ${i > 2 ? "max-sm:hidden!" : ""}`}
              />
            ))}
          </span>
          <span className="min-w-0 truncate">
            <span className="sr-only">Hiring: </span>
            {city.companies.length === 1 ? (
              city.companies[0]
            ) : (
              <>
                <span className="hidden sm:inline">{city.companies[0]} and </span>
                <span className="sm:hidden">
                  {city.companies.length > 3 && <span aria-hidden="true">+{city.companies.length - 3}</span>}
                  <span className="sr-only">{city.companies.length} companies</span>
                </span>
                <span className="hidden sm:inline">{city.companies.length - 1} more</span>
              </>
            )}
          </span>
        </p>
      </div>
    </article>
  );
}

export function CitySearchSection() {
  return (
    <InViewSection aria-labelledby="cities-heading" className="bg-bg py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end lg:gap-16">
          <SectionHeading id="cities-heading" lead="Search by city." tail="Or skip the commute." />
          <SearchBar />
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-12 lg:grid-cols-3 lg:gap-5">
          {POSTCARDS.map((c, i) => (
            <li key={c.city} className="min-w-0">
              <Postcard city={c} index={i} />
            </li>
          ))}
        </ul>

        {CHIPS.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[14px] text-muted">Also hiring in</span>
            {CHIPS.map((c) => (
              <Link
                key={c.city}
                href={cityHref(c.city)}
                className="press inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[14px] font-medium text-ink hover:border-[color-mix(in_oklab,var(--accent),transparent_55%)] hover:text-accent-text"
              >
                <MapPin className="size-3.5 text-faint" strokeWidth={1.75} aria-hidden="true" />
                {c.label}
                <span className="tabular-nums text-muted">{c.openCount}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </InViewSection>
  );
}
