"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ScanText,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { CategoryDefinition, JobListing } from "@/types/portal";
import { CATEGORIES } from "@/data/categories";
import {
  COMPANY_STAGES,
  EXPERIENCE_BANDS,
  INDIA_CITIES,
  NOTICE_PERIOD_POLICIES,
  POSTED_WITHIN_OPTIONS,
  SORT_OPTIONS,
  WORK_MODES,
} from "@/data/india-locations";
import { computeQuickSkillMatchScore, filterJobs } from "@/lib/job-filters";
import { PAGE_SIZE, pageNumber, parseJobFilters } from "@/lib/jobs/query";
import type { BoardData } from "@/lib/jobs/board";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { JobDetailDrawer } from "@/components/jobs/JobDetailDrawer";
import { JobRow } from "@/components/jobs/JobRow";
import { Sheet } from "@/components/ui/Sheet";
import { Select } from "@/components/ui/Select";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

interface JobBoardClientProps {
  /** One page of results from the server, for the URL's search and filters. */
  board: BoardData;
  lockedCategory?: CategoryDefinition;
}

const FILTER_KEYS = [
  "category",
  "subRole",
  "city",
  "workMode",
  "experience",
  "companyStage",
  "noticePeriod",
  "postedWithin",
] as const;

function Field({
  id,
  label,
  children,
}: {
  id?: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {id ? (
        <label
          htmlFor={id}
          className="mb-1.5 block text-[13px] font-medium text-ink"
        >
          {label}
        </label>
      ) : (
        <p className="mb-1.5 text-[13px] font-medium text-ink">{label}</p>
      )}
      {children}
    </div>
  );
}

/** A small single-choice group: quicker than a dropdown when there are only a few options. */
function PillGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-wrap gap-1.5"
    >
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(o.value)}
            className={`press inline-flex h-8 items-center rounded-full border px-3 text-[13px] font-medium transition-colors duration-150 ${
              checked
                ? "border-ink bg-ink text-white"
                : "border-line bg-surface text-ink hover:border-[color-mix(in_oklch,var(--ink),transparent_70%)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// One-tap filters for the common asks; on phones they stand in for opening the full filter sheet.
const QUICK_FILTERS = [
  { label: "New today", key: "postedWithin", value: "1" },
  { label: "Remote", key: "workMode", value: "Remote" },
  { label: "Freshers welcome", key: "experience", value: "Intern / Fresher" },
  { label: "Immediate joiners", key: "noticePeriod", value: "Immediate" },
] as const;

/** 1 … 4 5 6 … 12: the first, the last, and the pages either side of the current one. */
function pageList(page: number, count: number): (number | "gap")[] {
  const pages = new Set(
    [1, count, page - 1, page, page + 1].filter((p) => p >= 1 && p <= count),
  );
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

function Pagination({
  page,
  pageCount,
  total,
  onChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const step =
    "press inline-flex h-10 items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label="Pages of results"
      className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
    >
      <p className="text-[14px] tabular-nums text-muted">
        Showing{" "}
        <span className="font-medium text-ink">
          {from}–{to}
        </span>{" "}
        of {total}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          className={step}
        >
          <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
          <span className="max-sm:sr-only">Previous</span>
        </button>
        <ol className="flex items-center gap-1">
          {pageList(page, pageCount).map((p, i) =>
            p === "gap" ? (
              <li
                key={`gap-${i}`}
                aria-hidden="true"
                className="w-6 text-center text-sm text-faint"
              >
                …
              </li>
            ) : (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => onChange(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className={`press flex size-10 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors ${
                    p === page
                      ? "bg-ink text-white"
                      : "text-muted hover:bg-surface-subtle hover:text-ink"
                  }`}
                >
                  {p}
                </button>
              </li>
            ),
          )}
        </ol>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page === pageCount}
          className={step}
        >
          <span className="max-sm:sr-only">Next</span>
          <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

export function JobBoardClient({ board, lockedCategory }: JobBoardClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { resumeSkills } = usePortalState();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  // Hidden filters (no job states that data yet, S0.9) come from the server, which sees every job.
  const { hasStage, hasNotice } = board;
  const filters = useMemo(
    () =>
      parseJobFilters((k) => searchParams.get(k), {
        lockedCategory,
        fitAllowed: resumeSkills.length > 0,
        hasStage,
        hasNotice,
      }),
    [searchParams, lockedCategory, resumeSkills.length, hasStage, hasNotice],
  );

  // Changing the URL asks the server for the matching page; the list dims until it arrives.
  const [navigating, startNavigation] = useTransition();
  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      // Any change to the search or filters starts again from the first page.
      if (Object.keys(changes).some((k) => k !== "page")) next.delete("page");
      for (const [key, value] of Object.entries(changes)) {
        if (key === "page") {
          if (!value || value === "1") next.delete("page");
          else next.set("page", value);
          continue;
        }
        if (
          !value ||
          value === "all" ||
          value === "All" ||
          (key === "sort" && value === "relevance")
        )
          next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      startNavigation(() =>
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
      );
    },
    [pathname, router, searchParams],
  );
  const updateParam = useCallback(
    (key: string, value: string) => updateParams({ [key]: value }),
    [updateParams],
  );

  // Keep typing smooth: write the search to the URL after a short pause.
  const urlQuery = searchParams.get("q") ?? "";
  const lastPushed = useRef(urlQuery);
  useEffect(() => {
    if (urlQuery !== lastPushed.current) {
      lastPushed.current = urlQuery;
      setQuery(urlQuery);
    }
  }, [urlQuery]);
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === lastPushed.current) return;
    const t = setTimeout(() => {
      lastPushed.current = trimmed;
      updateParam("q", trimmed);
    }, 220);
    return () => clearTimeout(t);
  }, [query, updateParam]);

  // Ranking by resume match happens here, so the resume never leaves the browser: fetch every
  // matching job (slim) once per search and rank them. Otherwise the server's page is shown as is.
  const fitMode = filters.sort === "ats-match";
  const matchQuery = useMemo(() => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("page");
    next.delete("sort");
    if (lockedCategory) next.set("track", lockedCategory.slug);
    return next.toString();
  }, [searchParams, lockedCategory]);
  const [fitList, setFitList] = useState<{ query: string; jobs: JobListing[] } | null>(null);
  useEffect(() => {
    if (!fitMode) return;
    const ctrl = new AbortController();
    fetch(`/api/jobs?${matchQuery}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<JobListing[]>) : Promise.reject(new Error(String(r.status)))))
      .then((jobs) => setFitList({ query: matchQuery, jobs }))
      .catch(() => {
        // Keep showing the server's order if ranking can't load.
      });
    return () => ctrl.abort();
  }, [fitMode, matchQuery]);
  const ranked = useMemo(
    () =>
      fitMode && fitList?.query === matchQuery
        ? filterJobs(fitList.jobs, filters, resumeSkills)
        : null,
    [fitMode, fitList, matchQuery, filters, resumeSkills],
  );

  const total = ranked ? ranked.length : board.total;
  const { page, pageCount } = ranked
    ? pageNumber(searchParams.get("page"), total)
    : pageNumber(String(board.page), total);
  const pageJobs = ranked
    ? ranked.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : board.jobs;
  const loading = navigating || (fitMode && !ranked);
  const resultsRef = useRef<HTMLDivElement>(null);
  const goToPage = useCallback(
    (next: number) => {
      updateParams({ page: String(next) });
      // Bring the top of the list back into view, under the sticky header.
      const node = resultsRef.current;
      if (node && node.getBoundingClientRect().top < 0) {
        const reduce = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        window.scrollTo({
          top: window.scrollY + node.getBoundingClientRect().top - 96,
          behavior: reduce ? "auto" : "smooth",
        });
      }
    },
    [updateParams],
  );

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string }[] = [];
    const posted = POSTED_WITHIN_OPTIONS.find(
      (o) => o.value === filters.postedWithin,
    );
    if (!lockedCategory && filters.category !== "all")
      chips.push({
        key: "category",
        label:
          CATEGORIES.find((c) => c.slug === filters.category)?.shortName ?? "",
      });
    if (filters.city !== "all")
      chips.push({ key: "city", label: filters.city as string });
    if (filters.workMode !== "all")
      chips.push({ key: "workMode", label: filters.workMode as string });
    if (filters.experience !== "all")
      chips.push({ key: "experience", label: filters.experience as string });
    if (filters.companyStage !== "all")
      chips.push({
        key: "companyStage",
        label: filters.companyStage as string,
      });
    if (filters.noticePeriod !== "all")
      chips.push({
        key: "noticePeriod",
        label: `Notice: ${filters.noticePeriod}`,
      });
    if (filters.postedWithin !== "all" && posted)
      chips.push({ key: "postedWithin", label: posted.label });
    return chips;
  }, [filters, lockedCategory]);

  const filterCount = activeChips.length + (filters.subRole !== "All" ? 1 : 0);

  const clearFilters = useCallback(() => {
    setQuery("");
    lastPushed.current = "";
    updateParams({
      q: null,
      ...Object.fromEntries(FILTER_KEYS.map((k) => [k, null])),
    });
  }, [updateParams]);

  const openJob = useCallback((job: JobListing) => {
    setSelectedJob(job);
    setDrawerOpen(true);
  }, []);

  const filterControls = (
    <div className="space-y-5">
      <Field id="filter-city" label="City">
        <Select
          id="filter-city"
          value={filters.city}
          onChange={(e) => updateParam("city", e.target.value)}
        >
          <option value="all">Anywhere in India</option>
          {INDIA_CITIES.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Work mode">
        <SegmentedControl
          label="Work mode"
          size="sm"
          fullWidth
          value={(filters.workMode ?? "all") as string}
          onChange={(v) => updateParam("workMode", v)}
          options={[
            { value: "all", label: "Any" },
            ...WORK_MODES.map((m) => ({ value: m as string, label: m })),
          ]}
        />
      </Field>
      <Field label="Experience">
        <PillGroup
          label="Experience"
          value={filters.experience as string}
          onChange={(v) => updateParam("experience", v)}
          options={[
            { value: "all", label: "Any" },
            ...EXPERIENCE_BANDS.map((b) => ({
              value: b as string,
              label: b === "Intern / Fresher" ? "Fresher" : b,
            })),
          ]}
        />
      </Field>
      {hasNotice && (
      <Field label="Notice period you can serve">
        <PillGroup
          label="Notice period"
          value={filters.noticePeriod as string}
          onChange={(v) => updateParam("noticePeriod", v)}
          options={[
            { value: "all", label: "Any" },
            ...NOTICE_PERIOD_POLICIES.map((p) => ({
              value: p as string,
              label: p === "60–90 days accepted" ? "60–90 days" : p,
            })),
          ]}
        />
      </Field>
      )}
      {hasStage && (
      <Field id="filter-stage" label="Company type">
        <Select
          id="filter-stage"
          value={filters.companyStage}
          onChange={(e) => updateParam("companyStage", e.target.value)}
        >
          <option value="all">Any company</option>
          {COMPANY_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </Field>
      )}
      <Field label="Posted">
        <PillGroup
          label="Posted"
          value={filters.postedWithin as string}
          onChange={(v) => updateParam("postedWithin", v)}
          options={POSTED_WITHIN_OPTIONS.map((o) => ({
            value: o.value as string,
            label:
              o.label === "Any time"
                ? "Any time"
                : o.label.replace("Last ", ""),
          }))}
        />
      </Field>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xl">
          <Search
            className="pointer-events-none absolute start-4 top-1/2 size-[18px] -translate-y-1/2 text-faint"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="board-search" className="sr-only">
            Search roles
          </label>
          <input
            id="board-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lockedCategory
                ? `Search ${lockedCategory.shortName} roles`
                : "Title, skill or company"
            }
            className="h-12 w-full rounded-full border border-line bg-surface pe-10 ps-11 text-base text-ink shadow-[var(--shadow-card)] transition-colors placeholder:text-faint focus:border-accent focus:outline-none sm:h-11 sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="press hit-area absolute end-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-subtle hover:text-ink"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 sm:ms-auto">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="press inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-subtle lg:hidden"
          >
            <SlidersHorizontal
              className="size-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Filters
            {filterCount > 0 && (
              <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs font-semibold leading-5 tabular-nums text-accent-ink">
                {filterCount}
              </span>
            )}
          </button>
          <label htmlFor="sort-jobs" className="sr-only">
            Sort by
          </label>
          <Select
            id="sort-jobs"
            wrapperClassName="flex-1 sm:flex-none"
            className="!h-11 !rounded-full font-medium sm:w-52"
            value={filters.sort}
            onChange={(e) => updateParam("sort", e.target.value)}
          >
            {SORT_OPTIONS.map((opt) => {
              const needsResume =
                opt.value === "ats-match" && resumeSkills.length === 0;
              return (
                <option
                  key={opt.value}
                  value={opt.value}
                  disabled={needsResume}
                >
                  {needsResume
                    ? `${opt.label} (check resume first)`
                    : opt.label}
                </option>
              );
            })}
          </Select>
        </div>
      </div>

      {lockedCategory && (
        <div className="-mx-4 mt-5 px-4 sm:mx-0 sm:px-0">
          <SegmentedControl
            label={`${lockedCategory.shortName} specialisations`}
            size="sm"
            value={filters.subRole ?? "All"}
            onChange={(v) => updateParam("subRole", v)}
            options={["All", ...lockedCategory.subRoles].map((s) => ({
              value: s,
              label: s === "All" ? "All roles" : s,
            }))}
          />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside
          aria-label="Filters"
          className="hidden lg:sticky lg:top-24 lg:block"
        >
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Filters</h2>
            {filterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[13px] font-medium text-accent-text hover:underline"
              >
                Clear all
              </button>
            )}
          </div>
          {filterControls}
        </aside>

        <div className="min-w-0">
          <div
            role="group"
            aria-label="Quick filters"
            className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 sm:[mask-image:none] lg:hidden [&::-webkit-scrollbar]:hidden"
          >
            {QUICK_FILTERS.filter((q) => q.key !== "noticePeriod" || hasNotice).map((q) => {
              const on =
                (filters as Record<string, unknown>)[q.key] === q.value;
              return (
                <button
                  key={q.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => updateParam(q.key, on ? "all" : q.value)}
                  className={`press inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors duration-150 ${
                    on
                      ? "border-ink bg-ink text-white"
                      : "border-line bg-surface text-ink"
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          <div
            ref={resultsRef}
            className="mb-3 flex scroll-mt-24 flex-wrap items-center gap-x-3 gap-y-2"
          >
            <p className="text-[15px] text-muted" aria-live="polite">
              <span className="font-semibold tabular-nums text-ink">
                {total}
              </span>{" "}
              {total === 1 ? "role" : "roles"}
              {lockedCategory ? ` in ${lockedCategory.shortName}` : ""}
            </p>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => updateParam(chip.key, "all")}
                className="press inline-flex h-8 items-center gap-1 rounded-full bg-accent-soft pe-2 ps-3 text-[13px] font-medium text-accent-text hover:bg-[color-mix(in_oklch,var(--accent-soft),var(--accent)_10%)]"
                aria-label={`Remove filter: ${chip.label}`}
              >
                {chip.label}
                <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            ))}
            {resumeSkills.length === 0 ? (
              <Link
                href="/ats-scanner"
                className="ms-auto hidden items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline sm:inline-flex"
              >
                <ScanText
                  className="size-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Rank these by fit with your resume
              </Link>
            ) : (
              <span className="ms-auto hidden text-[13px] text-muted sm:inline">
                Match scores use your last resume check
              </span>
            )}
          </div>

          {total === 0 ? (
            <div className="surface-card px-6 py-14 text-center">
              <Search
                className="mx-auto size-6 text-faint"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="mt-4 text-base font-semibold text-ink">
                No roles match all of that
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
                Try a different city, a broader search, or fewer filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="press mt-6 inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover"
              >
                Clear search and filters
              </button>
            </div>
          ) : (
            <>
              <div
                aria-busy={loading}
                className={`surface-card divide-y divide-line overflow-hidden transition-opacity duration-150 ${loading ? "opacity-60" : ""}`}
              >
                {pageJobs.map((job) => (
                  <JobRow
                    key={job.id}
                    job={job}
                    onOpen={openJob}
                    headingLevel="h2"
                    matchScore={
                      resumeSkills.length > 0
                        ? computeQuickSkillMatchScore(job, resumeSkills)
                        : null
                    }
                  />
                ))}
              </div>
              {pageCount > 1 && (
                <Pagination
                  page={page}
                  pageCount={pageCount}
                  total={total}
                  onChange={goToPage}
                />
              )}
            </>
          )}
        </div>
      </div>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        headerActions={
          filterCount > 0 ? (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-full px-3 text-sm font-medium text-accent-text"
            >
              Clear all
            </button>
          ) : undefined
        }
        footer={
          <button
            type="button"
            onClick={() => setFiltersOpen(false)}
            className="press h-12 w-full rounded-full bg-accent text-[15px] font-medium tabular-nums text-accent-ink hover:bg-accent-hover"
          >
            Show {total}{" "}
            {total === 1 ? "role" : "roles"}
          </button>
        }
      >
        <div className="px-5 py-5">{filterControls}</div>
      </Sheet>

      <JobDetailDrawer
        job={selectedJob}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
