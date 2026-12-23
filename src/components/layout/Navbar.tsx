"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Menu,
  ScanText,
  X,
} from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { CATEGORY_ICONS } from "@/data/category-icons";
import type { SiteCounts } from "@/lib/jobs/source";
import {
  usePortalState,
  type PortalTheme,
} from "@/components/providers/PortalStateProvider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { BrandLogo } from "@/components/ui/BrandMark";
import { formatCount, plural } from "@/lib/format";
import { usePresence } from "@/lib/use-presence";

interface NavbarProps {
  /** Null when the numbers couldn't be read; the menu then shows none. */
  counts: SiteCounts | null;
  /** The typical pay ranges describe the sample jobs, so they're off for real listings. */
  showPay: boolean;
}

function Swatch({ theme }: { theme: PortalTheme }) {
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10"
      style={{
        backgroundColor:
          theme === "blue" ? "var(--swatch-blue)" : "var(--swatch-green)",
      }}
    />
  );
}

const THEME_OPTIONS = [
  {
    value: "blue" as const,
    label: (
      <>
        <Swatch theme="blue" />
        Blue
      </>
    ),
    ariaLabel: "Blue theme",
  },
  {
    value: "green" as const,
    label: (
      <>
        <Swatch theme="green" />
        Green
      </>
    ),
    ariaLabel: "Green theme",
  },
];

function TrackList({
  pathname,
  counts,
  showPay,
  onNavigate,
}: NavbarProps & {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="py-1.5">
      {CATEGORIES.map((category) => {
        const Icon = CATEGORY_ICONS[category.slug];
        const active = pathname.startsWith(`/jobs/${category.slug}`);
        return (
          <li key={category.slug}>
            <Link
              href={`/jobs/${category.slug}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 hover:bg-surface-subtle ${
                active ? "bg-surface-subtle" : ""
              }`}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors group-hover:text-accent-text">
                <Icon
                  className="size-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  {category.name}
                </span>
                {(counts || showPay) && (
                  <span className="block text-[13px] tabular-nums text-muted">
                    {[
                      counts &&
                        plural(counts.byTrack[category.slug] ?? 0, "role"),
                      showPay && category.typicalCtcLabel,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Navbar({ counts, showPay }: NavbarProps) {
  const pathname = usePathname();
  const { theme, setTheme, savedJobIds, setSavedDrawerOpen, lastAtsScore } =
    usePortalState();
  const [scrolled, setScrolled] = useState(false);
  const [tracksOpen, setTracksOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const tracksRef = useRef<HTMLDivElement>(null);
  const tracksButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const tracksPresence = usePresence(tracksOpen, 160);
  // Mouse users get the menu on hover. A short delay each way stops it flickering open as the
  // pointer passes over, and keeps it open while the pointer crosses the gap to the panel.
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const openedByHover = useRef(false);
  function hoverTracks(open: boolean) {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(
      () => {
        if (open && !tracksOpen) openedByHover.current = true;
        setTracksOpen(open);
      },
      open ? 90 : 180,
    );
  }
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  useEffect(() => {
    if (!tracksOpen) openedByHover.current = false;
  }, [tracksOpen]);
  const menuPresence = usePresence(menuOpen, 200);

  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 12);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  useEffect(() => {
    setTracksOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!tracksOpen && !menuOpen) return;
    function handlePointer(e: PointerEvent) {
      const target = e.target as Node;
      if (tracksRef.current && !tracksRef.current.contains(target))
        setTracksOpen(false);
      // The mobile menu hangs below the bar, so anything outside the header is "outside".
      if (headerRef.current && !headerRef.current.contains(target))
        setMenuOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (tracksOpen) {
        setTracksOpen(false);
        tracksButtonRef.current?.focus();
      }
      if (menuOpen) {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [tracksOpen, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [menuOpen]);

  const solid = scrolled || menuOpen;
  const isTrackRoute = pathname.startsWith("/jobs/");
  const isJobsRoute = pathname === "/jobs";
  const isAuditRoute = pathname.startsWith("/ats-scanner");
  const isMcpRoute = pathname.startsWith("/mcp");

  const linkClass = (active: boolean) =>
    `inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium transition-colors duration-150 ${
      solid
        ? active
          ? "text-ink"
          : "text-muted hover:text-ink"
        : active
          ? "text-white"
          : "text-white/75 hover:text-white"
    }`;

  const iconButton = `press flex size-10 items-center justify-center rounded-full ${
    solid ? "text-ink hover:bg-surface-subtle" : "text-white hover:bg-white/10"
  }`;

  return (
    <header
      ref={headerRef}
      className={`no-print fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,box-shadow] duration-200 ${
        solid
          ? "border-b border-line bg-[color-mix(in_oklch,var(--surface),transparent_8%)] text-ink backdrop-blur-xl"
          : "on-dark border-b border-white/10 bg-transparent text-white"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/"
          className={`press inline-flex items-center justify-self-start rounded-full py-1 pe-2 ${solid ? "text-ink" : "text-white"}`}
          aria-label="Express Jobs home"
        >
          <BrandLogo
            markClassName={`size-6 transition-colors duration-200 ${solid ? "text-accent" : "text-white"}`}
          />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          <div
            className="relative"
            ref={tracksRef}
            onPointerEnter={(e) =>
              e.pointerType === "mouse" && hoverTracks(true)
            }
            onPointerLeave={(e) =>
              e.pointerType === "mouse" && hoverTracks(false)
            }
          >
            <button
              ref={tracksButtonRef}
              type="button"
              onClick={() => {
                clearTimeout(hoverTimer.current);
                // A click right after hover opened the menu shouldn't snap it shut again.
                if (openedByHover.current) {
                  openedByHover.current = false;
                  setTracksOpen(true);
                  return;
                }
                setTracksOpen((v) => !v);
              }}
              aria-expanded={tracksOpen}
              aria-controls="nav-tracks"
              className={linkClass(isTrackRoute || tracksOpen)}
            >
              Tracks
              <ChevronDown
                className={`size-3.5 transition-transform duration-200 ${tracksOpen ? "rotate-180" : ""}`}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
            {tracksPresence.mounted && (
              <div
                id="nav-tracks"
                data-state={tracksPresence.state}
                style={{ "--origin": "top center" } as React.CSSProperties}
                className="popover absolute start-1/2 top-[calc(100%+10px)] w-[340px] before:absolute before:inset-x-0 before:-top-3 before:h-3 before:content-[''] -translate-x-1/2 rounded-2xl border border-line bg-surface p-1.5 text-ink shadow-[var(--shadow-popover)]"
              >
                <TrackList
                  pathname={pathname}
            counts={counts}
            showPay={showPay}
                  onNavigate={() => setTracksOpen(false)}
                />
                <Link
                  href="/jobs"
                  onClick={() => setTracksOpen(false)}
                  className="group flex items-center justify-between rounded-xl border-t border-line px-3 py-2.5 text-sm font-medium text-accent-text transition-colors hover:bg-accent-soft"
                >
                  <span className="tabular-nums">
                    {counts ? `All ${formatCount(counts.open)} open roles` : "All open roles"}
                  </span>
                  <ArrowRight
                    className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            )}
          </div>
          <Link
            href="/jobs"
            aria-current={isJobsRoute ? "page" : undefined}
            className={linkClass(isJobsRoute)}
          >
            All jobs
          </Link>
          <Link
            href="/ats-scanner"
            aria-current={isAuditRoute ? "page" : undefined}
            className={linkClass(isAuditRoute)}
          >
            Resume check
          </Link>
          {/* Fourth link only where there's room for it beside the theme switch and CTA. */}
          <span className="hidden lg:contents">
            <Link
              href="/mcp"
              aria-current={isMcpRoute ? "page" : undefined}
              className={linkClass(isMcpRoute)}
            >
              Use with AI
            </Link>
          </span>
        </nav>

        <div className="flex items-center justify-end gap-1 sm:gap-2">
          <div className="hidden md:block">
            <SegmentedControl
              label="Colour theme"
              size="sm"
              tone={solid ? "light" : "dark"}
              options={THEME_OPTIONS}
              value={theme}
              onChange={setTheme}
            />
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === "blue" ? "green" : "blue")}
            aria-label={`Switch to ${theme === "blue" ? "green" : "blue"} theme`}
            className={`${iconButton} md:hidden`}
          >
            <span
              aria-hidden="true"
              className="size-[18px] rounded-full ring-2 ring-current/20 transition-transform duration-300"
              style={{
                background:
                  "linear-gradient(135deg, var(--swatch-blue) 50%, var(--swatch-green) 50%)",
                transform: theme === "green" ? "rotate(180deg)" : "none",
                transitionTimingFunction: "var(--ease-in-out)",
              }}
            />
          </button>

          <button
            type="button"
            onClick={() => setSavedDrawerOpen(true)}
            aria-label={`Saved roles, ${savedJobIds.length}`}
            className={`press relative flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium ${
              solid
                ? "text-ink hover:bg-surface-subtle"
                : "text-white hover:bg-white/10"
            }`}
          >
            <Bookmark
              className="size-[18px]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">Saved</span>
            {savedJobIds.length > 0 && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 tabular-nums ${
                  solid ? "bg-accent text-accent-ink" : "bg-white text-ink"
                }`}
              >
                {savedJobIds.length}
              </span>
            )}
          </button>

          <Link
            href="/ats-scanner"
            className={`press hidden h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium lg:inline-flex ${
              solid
                ? "bg-ink text-white hover:bg-accent"
                : "bg-white text-ink hover:bg-white/90"
            }`}
          >
            {lastAtsScore !== null ? (
              <>
                <span className="xl:hidden">Score</span>
                <span className="hidden xl:inline">Resume score</span>
                <span className="tabular-nums opacity-70">{lastAtsScore}</span>
              </>
            ) : (
              <>
                <span className="xl:hidden">Check resume</span>
                <span className="hidden xl:inline">Check my resume</span>
              </>
            )}
          </Link>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className={`${iconButton} md:hidden`}
          >
            {menuOpen ? (
              <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuPresence.mounted && (
        <nav
          id="mobile-menu"
          aria-label="Menu"
          data-state={menuPresence.state}
          style={{ "--origin": "top center" } as React.CSSProperties}
          className="popover absolute inset-x-0 top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-b border-line bg-surface px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-ink shadow-[var(--shadow-popover)] md:hidden"
        >
          <div className="flex items-center justify-between gap-3 px-3 py-1">
            <span className="text-sm font-medium text-muted">Theme</span>
            <SegmentedControl
              label="Colour theme"
              size="sm"
              options={THEME_OPTIONS}
              value={theme}
              onChange={setTheme}
            />
          </div>
          <div className="mt-2 border-t border-line pt-2">
            <Link
              href="/jobs"
              onClick={() => setMenuOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-medium hover:bg-surface-subtle"
            >
              All jobs
              <span className="text-sm tabular-nums text-muted">
                {counts && formatCount(counts.open)}
              </span>
            </Link>
          </div>
          <Link
            href="/mcp"
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-medium hover:bg-surface-subtle"
          >
            Use with AI
            <span className="text-sm text-muted">MCP</span>
          </Link>
          <p className="mt-2 px-3 pt-2 text-sm font-medium text-muted">
            Tracks
          </p>
          <TrackList
            pathname={pathname}
            counts={counts}
            showPay={showPay}
            onNavigate={() => setMenuOpen(false)}
          />
          <Link
            href="/ats-scanner"
            onClick={() => setMenuOpen(false)}
            className="press mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-medium text-white"
          >
            <ScanText
              className="size-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {lastAtsScore !== null
              ? `Resume score ${lastAtsScore}`
              : "Check my resume"}
          </Link>
        </nav>
      )}
    </header>
  );
}
