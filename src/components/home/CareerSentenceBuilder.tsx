"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  FileCheck2,
  GraduationCap,
  MapPin,
  Pause,
  Play,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { CATEGORIES, CATEGORY_MAP } from "@/data/categories";
import { CATEGORY_ICONS } from "@/data/category-icons";
import { filterJobs } from "@/lib/job-filters";
import { useInViewOnce } from "@/lib/use-in-view";
import { SwapText } from "@/components/home/SwapText";
import { SalaryFigure } from "@/components/jobs/JobRow";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { TrackGlyph } from "@/components/ui/TrackGlyph";
import type {
  CategorySlug,
  IndiaCity,
  JobFilterParams,
  JobListing,
} from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

interface TrackOption {
  slug: CategorySlug;
  word: string;
  templateId: string;
}

const TRACKS: TrackOption[] = [
  {
    slug: "software-cloud-security",
    word: "engineering",
    templateId: "tpl-sde",
  },
  { slug: "ai-ml-data", word: "AI / ML", templateId: "tpl-genai" },
  { slug: "product-design", word: "product", templateId: "tpl-pm" },
  {
    slug: "marketing-sales-growth",
    word: "marketing",
    templateId: "tpl-perf-marketing",
  },
  {
    slug: "consulting-ops-hr",
    word: "consulting",
    templateId: "tpl-consulting",
  },
  { slug: "finance-banking", word: "finance", templateId: "tpl-ib-finance" },
];

interface PlaceOption {
  lead: string;
  word: string;
  city: IndiaCity;
  icon: LucideIcon;
}

const PLACES: PlaceOption[] = [
  { lead: "in", word: "Bengaluru", city: "Bengaluru", icon: MapPin },
  { lead: "in", word: "Mumbai", city: "Mumbai", icon: MapPin },
  { lead: "working", word: "remotely", city: "Remote (India)", icon: Wifi },
  { lead: "in", word: "Hyderabad", city: "Hyderabad", icon: MapPin },
  { lead: "in", word: "Gurugram", city: "Gurugram / NCR", icon: MapPin },
  { lead: "in", word: "Pune", city: "Pune", icon: MapPin },
];

interface GoalOption {
  id: "ats" | "fresher" | "immediate";
  lead: string;
  word: string;
  icon: LucideIcon;
  /** How a close-but-not-exact role falls short of this goal. */
  miss: string | null;
}

// Each lead-in changes with its word, so every combination still reads as a sentence.
const GOALS: GoalOption[] = [
  {
    id: "fresher",
    lead: "open to",
    word: "freshers",
    icon: GraduationCap,
    miss: "Needs experience",
  },
  {
    id: "immediate",
    lead: "starting",
    word: "this month",
    icon: CalendarCheck,
    miss: "Longer notice",
  },
  {
    id: "ats",
    lead: "with a resume that",
    word: "clears ATS",
    icon: FileCheck2,
    miss: null,
  },
];

function goalParams(goal: GoalOption["id"]): Partial<JobFilterParams> {
  if (goal === "fresher") return { experience: "Intern / Fresher" };
  if (goal === "immediate") return { noticePeriod: "Immediate" };
  return {};
}

type Combo = [track: number, place: number, goal: number];

const newestFirst = (jobs: JobListing[]) =>
  [...jobs].sort((a, b) => jobAgeDays(a) - jobAgeDays(b));

function exactMatches([t, p, g]: Combo) {
  return newestFirst(
    filterJobs(ALL_JOBS, {
      category: TRACKS[t].slug,
      city: PLACES[p].city,
      ...goalParams(GOALS[g].id),
    }),
  );
}

// The shuffle only lands on sentences that at least one real listing satisfies.
const PLAYABLE: Combo[] = TRACKS.flatMap((_, t) =>
  PLACES.flatMap((_, p) => GOALS.map((_, g) => [t, p, g] as Combo)),
).filter((combo) => exactMatches(combo).length > 0);

const sameCombo = (a: Combo, b: Combo) =>
  a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const slotsChanged = (a: Combo, b: Combo) =>
  a.filter((v, i) => v !== b[i]).length;

/** Swap one word at a time where possible, so each beat reads as a single edit to the sentence. */
function nextCombo(current: Combo, previous: Combo | null): Combo {
  const fresh = PLAYABLE.filter(
    (c) => !sameCombo(c, current) && !(previous && sameCombo(c, previous)),
  );
  const oneWord = fresh.filter((c) => slotsChanged(c, current) === 1);
  const pool = oneWord.length > 0 ? oneWord : fresh;
  return pool[Math.floor(Math.random() * pool.length)];
}

const ROWS_SHOWN = 3;

/**
 * Exact matches first. If there are fewer than three, fill with the nearest real roles and say how each
 * one differs, rather than inventing listings.
 */
function rolesFor(combo: Combo) {
  const [t, p, g] = combo;
  const track = TRACKS[t];
  const place = PLACES[p];
  const goal = GOALS[g];
  const exact = exactMatches(combo);
  const placeMiss =
    place.city === "Remote (India)" ? "Not remote" : "Other city";
  const tiers: { jobs: JobListing[]; miss: string | null }[] = [
    { jobs: exact, miss: null },
    {
      jobs: filterJobs(ALL_JOBS, { category: track.slug, city: place.city }),
      miss: goal.miss,
    },
    {
      jobs: filterJobs(ALL_JOBS, {
        category: track.slug,
        ...goalParams(goal.id),
      }),
      miss: placeMiss,
    },
    { jobs: filterJobs(ALL_JOBS, { category: track.slug }), miss: placeMiss },
  ];
  const rows: { job: JobListing; miss: string | null }[] = [];
  for (const tier of tiers) {
    for (const job of newestFirst(tier.jobs)) {
      if (rows.length === ROWS_SHOWN) break;
      if (!rows.some((r) => r.job.id === job.id))
        rows.push({ job, miss: tier.miss });
    }
  }
  return { rows, exactCount: exact.length };
}

// Short beat, quick swap: the sentence should feel like it is flicking through options, not presenting them.
const BEAT_MS = 2000;
const START: Combo = [1, 0, 2];
const TILE_TILTS = ["-6deg", "-2deg", "3deg", "-3deg", "4deg", "-4deg"];

function HandArrow({
  className = "",
  animate,
}: {
  className?: string;
  animate: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 20C10 19 20 15 26 6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        pathLength={1}
        className={animate ? "draw" : undefined}
        style={{ "--delay": "900ms", "--duration": "500ms" } as CSSProperties}
      />
      <path
        d="M21 6.5L26.5 5.5L27.5 11"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={animate ? "draw" : undefined}
        style={{ "--delay": "1350ms", "--duration": "250ms" } as CSSProperties}
      />
    </svg>
  );
}

export function CareerSentenceBuilder() {
  const [combo, setCombo] = useState<Combo>(START);
  const previousRef = useRef<Combo | null>(null);
  const [beat, setBeat] = useState(0);
  // `playing` is the visitor's choice; hover, focus and scrolling away only hold it temporarily.
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState({ hover: false, focus: false });
  const [onScreen, setOnScreen] = useState(false);
  const { ref: sectionRef, inView } = useInViewOnce<HTMLElement>();
  const tileRowRef = useRef<HTMLDivElement>(null);
  const [labelX, setLabelX] = useState<number | null>(null);

  const [t, p, g] = combo;
  const track = TRACKS[t];
  const place = PLACES[p];
  const goal = GOALS[g];
  const PlaceIcon = place.icon;
  const GoalIcon = goal.icon;
  const TrackIcon = CATEGORY_ICONS[track.slug];
  const selectedTile = CATEGORIES.findIndex((c) => c.slug === track.slug);
  const running = playing && onScreen && !held.hover && !held.focus;

  // Motion-sensitive visitors start paused; the play button is still there.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setPlaying(false);
  }, []);

  // Only shuffle while the section is actually being looked at.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.35 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [sectionRef]);

  // Keep the "yours" label over whichever tile matches the chosen track.
  useEffect(() => {
    const row = tileRowRef.current;
    if (!row) return;
    const measure = () => {
      const tile = row.children[selectedTile] as HTMLElement | undefined;
      if (tile) setLabelX(tile.offsetLeft + tile.offsetWidth / 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    return () => ro.disconnect();
  }, [selectedTile]);

  const advance = useCallback(() => {
    setCombo((current) => {
      const next = nextCombo(current, previousRef.current);
      previousRef.current = current;
      return next;
    });
    setBeat((b) => b + 1);
  }, []);

  // A tap on a word steers by hand: that slot moves on and the shuffle pauses so the choice stays put.
  function steer(slot: 0 | 1 | 2) {
    const sizes = [TRACKS.length, PLACES.length, GOALS.length];
    setPlaying(false);
    setCombo((current) => {
      previousRef.current = current;
      const next = [...current] as Combo;
      next[slot] = (current[slot] + 1) % sizes[slot];
      return next;
    });
  }

  const { rows, exactCount } = useMemo(() => rolesFor(combo), [combo]);
  const trackCount = useMemo(
    () => ALL_JOBS.filter((j) => j.category === track.slug).length,
    [track.slug],
  );

  const primary = useMemo(() => {
    if (goal.id === "ats") {
      return {
        href: `/ats-scanner?template=${track.templateId}`,
        label: "Check my resume",
      };
    }
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(goalParams(goal.id)))
      params.set(k, String(v));
    params.set("city", place.city);
    return {
      href: `/jobs/${track.slug}?${params.toString()}`,
      label: exactCount > 0 ? "See the roles" : "Widen the search",
    };
  }, [goal.id, track.templateId, track.slug, place.city, exactCount]);

  const comboKey = combo.join("-");

  return (
    <section
      ref={sectionRef}
      aria-labelledby="sentence-heading"
      className="border-b border-line bg-bg py-20 sm:py-28"
      onPointerEnter={(e) =>
        e.pointerType === "mouse" && setHeld((h) => ({ ...h, hover: true }))
      }
      onPointerLeave={(e) =>
        e.pointerType === "mouse" && setHeld((h) => ({ ...h, hover: false }))
      }
      onFocus={() => setHeld((h) => ({ ...h, focus: true }))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setHeld((h) => ({ ...h, focus: false }));
      }}
    >
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
        <div className="relative mx-auto mb-9 w-fit pt-7" aria-hidden="true">
          {inView && labelX !== null && (
            <span
              className="absolute top-0 flex items-end gap-0.5 text-[13px] font-semibold italic text-muted transition-transform duration-200"
              style={{
                transform: `translateX(${labelX}px) translateX(-50%)`,
                left: 0,
                transitionTimingFunction: "var(--ease-out)",
              }}
            >
              <span
                className="fade-in"
                style={{ "--delay": "700ms" } as CSSProperties}
              >
                yours
              </span>
              <HandArrow
                animate
                className="mb-[-6px] h-4 w-7 text-accent-text"
              />
            </span>
          )}
          <div
            ref={tileRowRef}
            className="flex items-end justify-center gap-2.5 sm:gap-3.5"
          >
            {CATEGORIES.map((c, i) => {
              const selected = i === selectedTile;
              return (
                <span
                  key={c.slug}
                  style={
                    {
                      "--tilt": TILE_TILTS[i],
                      "--delay": `${i * 60}ms`,
                    } as CSSProperties
                  }
                  data-on={selected || undefined}
                  className={`${inView ? "tile" : "opacity-0"} track-tile relative flex size-12 items-center justify-center rounded-[14px] border transition-colors duration-150 sm:size-14 sm:rounded-[16px] ${
                    selected
                      ? "border-[color-mix(in_oklch,var(--marker-ink),transparent_20%)] bg-marker text-marker-ink"
                      : "border-line bg-surface text-[color-mix(in_oklch,var(--ink),var(--muted)_45%)]"
                  }`}
                >
                  <TrackGlyph
                    key={selected ? "on" : "off"}
                    slug={c.slug}
                    className="size-6 sm:size-7"
                  />
                </span>
              );
            })}
          </div>
        </div>

        <h2
          id="sentence-heading"
          className="font-display mx-auto text-balance text-[length:var(--text-swap)] font-bold leading-[1.22] tracking-[-0.035em]"
        >
          <span className="block text-ink">
            Land your next{" "}
            <button
              type="button"
              className="marker-chip"
              onClick={() => steer(0)}
              aria-label={`Track: ${track.word}. Change track`}
            >
              <SwapText swapKey={track.slug}>
                <TrackIcon
                  className="size-[0.78em] shrink-0"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                {track.word}
              </SwapText>
            </button>{" "}
            role
          </span>
          <span className="block text-[color-mix(in_oklch,var(--muted),var(--bg)_15%)]">
            <SwapText swapKey={place.lead}>{place.lead}</SwapText>{" "}
            <button
              type="button"
              className="marker-chip"
              onClick={() => steer(1)}
              aria-label={`Location: ${place.word}. Change location`}
            >
              <SwapText swapKey={place.word}>
                <PlaceIcon
                  className="size-[0.78em] shrink-0"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                {place.word}
              </SwapText>
            </button>
            ,
          </span>
          <span className="block text-[color-mix(in_oklch,var(--muted),var(--bg)_15%)]">
            <SwapText swapKey={goal.lead}>{goal.lead}</SwapText>{" "}
            <button
              type="button"
              className="marker-chip"
              onClick={() => steer(2)}
              aria-label={`Goal: ${goal.lead} ${goal.word}. Change goal`}
            >
              <SwapText swapKey={goal.id}>
                <GoalIcon
                  className="size-[0.78em] shrink-0"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                {goal.word}
              </SwapText>
            </button>
            .
          </span>
        </h2>

        <div
          className={`mt-6 flex items-center justify-center gap-2.5 ${running ? "" : "is-paused"}`}
        >
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            aria-label={playing ? "Pause the shuffle" : "Play the shuffle"}
            className="press hit-area relative flex size-8 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-subtle"
          >
            <svg
              viewBox="0 0 32 32"
              className="absolute inset-0 size-8 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="16"
                cy="16"
                r="14.5"
                fill="none"
                stroke="var(--line)"
                strokeWidth="1.5"
              />
              {playing && (
                <circle
                  key={beat}
                  cx="16"
                  cy="16"
                  r="14.5"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  pathLength={1}
                  className="tick-ring"
                  style={{ "--beat": `${BEAT_MS}ms` } as CSSProperties}
                  onAnimationEnd={advance}
                />
              )}
            </svg>
            {playing ? (
              <Pause
                className="size-3.5"
                strokeWidth={2}
                fill="currentColor"
                aria-hidden="true"
              />
            ) : (
              <Play
                className="ms-0.5 size-3.5"
                strokeWidth={2}
                fill="currentColor"
                aria-hidden="true"
              />
            )}
          </button>
          <p aria-live="polite" className="text-sm text-muted">
            {playing
              ? "Shuffling real listings. Tap a word to steer."
              : "Paused. Tap a highlighted word to swap it."}
          </p>
        </div>

        {/* The roles that fit the sentence, right underneath it. */}
        <div className="mx-auto mt-10 max-w-4xl text-start">
          <h3 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Roles that fit
          </h3>
          <ul
            key={comboKey}
            className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
          >
            {rows.map(({ job, miss }, i) => {
              return (
                <li
                  key={job.id}
                  className="row-in"
                  style={{ "--delay": `${i * 50}ms` } as CSSProperties}
                >
                  <Link
                    href={`/jobs/${job.category}/${job.slug}`}
                    className="press-soft group flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] transition-colors duration-150 hover:border-[color-mix(in_oklch,var(--accent),transparent_60%)]"
                  >
                    <span className="flex items-center gap-2 text-[13px] text-muted">
                      <CompanyLogo company={job.company} size="sm" />
                      <span className="truncate">
                        <span className="font-semibold text-ink">
                          {job.company}
                        </span>
                        <span aria-hidden="true" className="px-1.5 text-faint">
                          ·
                        </span>
                        {job.city === "Remote (India)" ? "Remote" : job.city}
                      </span>
                    </span>
                    <span className="mt-2 line-clamp-2 min-h-[2.75em] text-[15px] font-semibold leading-[1.375] tracking-[-0.012em] text-ink group-hover:text-accent-text">
                      {job.title}
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-[15px]">
                        <SalaryFigure salary={job.salary} />
                      </span>
                      {miss ? (
                        <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-muted">
                          {miss}
                        </span>
                      ) : (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-text">
                          Exact match
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href={primary.href}
            className="press group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-accent"
          >
            {primary.label}
            <ArrowRight
              className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
          <Link
            href={`/jobs/${track.slug}`}
            className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            All {trackCount} {CATEGORY_MAP[track.slug].shortName} roles
          </Link>
        </div>
      </div>
    </section>
  );
}
