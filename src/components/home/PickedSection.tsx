"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  ListChecks,
  Pause,
  Play,
  ScanText,
  type LucideIcon,
} from "lucide-react";
import { SectionHeading } from "@/components/home/SectionHeading";
import { SwapText } from "@/components/home/SwapText";

/**
 * "Hundreds apply. Be the one they pick." One still grid of applicants. Nothing moves: at each
 * cut the people who don't make it fade to an outline, so you can see how few are left, until
 * only you remain. Each cut pairs with the Express Jobs habit that gets you through it.
 * The grid is an illustration, not a statistic.
 */

const STEPS: {
  icon: LucideIcon;
  title: string;
  body: string;
  label: string;
  ms: number;
}[] = [
  {
    icon: Clock,
    title: "Be early",
    body: "Every opening draws a crowd, and early applications get read first. New roles land here daily, newest on top.",
    label: "applied",
    ms: 2800,
  },
  {
    icon: ScanText,
    title: "Clear the filter",
    body: "Software reads your resume before a person does. Check it against the exact listing before you apply.",
    label: "got past the filter",
    ms: 3000,
  },
  {
    icon: ListChecks,
    title: "Look like the fit",
    body: "Skills, experience and location laid out the same way on every listing, so you only apply where you already match.",
    label: "made the shortlist",
    ms: 3000,
  },
  {
    icon: CalendarCheck,
    title: "Get the call",
    body: "Fewer, sharper applications. That’s how you end up the one they pick.",
    label: "got the call",
    ms: 4400,
  },
];

// ---------- The grid ----------

const COLS = 12;
const ROWS = 10;
const TOTAL = COLS * ROWS;
const YOU = 4; // first row: you applied early
const KEEP = [TOTAL, 30, 6, 1]; // still in the running after each cut

// Who survives each cut is fixed (seeded), and each shortlist sits inside the one before it.
const RANK = (() => {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const order = Array.from({ length: TOTAL }, (_, i) => i)
    .filter((i) => i !== YOU)
    .map((i) => ({ i, r: rand() }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.i);
  const rank = new Array<number>(TOTAL);
  rank[YOU] = 0;
  order.forEach((i, k) => (rank[i] = k + 1));
  return rank;
})();

function dotStyle(i: number, step: number): CSSProperties {
  const you = i === YOU;
  const kept = RANK[i] < KEEP[step];
  const background = you
    ? "var(--accent)"
    : !kept
      ? "transparent"
      : step === 0
        ? "color-mix(in oklab, var(--ink) 16%, var(--surface))"
        : "color-mix(in oklab, var(--accent) 40%, var(--surface))";
  const ring = you
    ? "0 0 0 4px color-mix(in oklab, var(--accent), transparent 78%)"
    : kept
      ? "inset 0 0 0 1.5px transparent"
      : "inset 0 0 0 1.5px var(--line)";
  // The cut sweeps through in reading order, so you can follow it.
  const delay = step === 0 ? 0 : 120 + i * 6;
  return {
    background,
    boxShadow: ring,
    scale: you && step === 3 ? "1.4" : "1",
    transition: `background-color 380ms ease ${delay}ms, box-shadow 380ms ease ${delay}ms, scale 500ms var(--ease-out) ${you ? 500 : 0}ms`,
    "--delay": `${i * 7}ms`,
  } as CSSProperties;
}

// ---------- Section ----------

export function PickedSection() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [loop, setLoop] = useState(0); // replays the fill-in
  const [run, setRun] = useState(0); // restarts the step timer
  const [entered, setEntered] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReduced(true);
      setPlaying(false);
      setEntered(true);
    }
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(e.isIntersecting),
      { threshold: 0.35 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (onScreen && !entered) setEntered(true);
  }, [onScreen, entered]);

  const running = playing && onScreen && entered;

  function goTo(next: number) {
    if (next === 0) setLoop((l) => l + 1);
    setStep(next);
    setRun((r) => r + 1);
  }

  return (
    <section aria-labelledby="picked-heading" className="bg-bg py-20 sm:py-28">
      <div
        className={`mx-auto grid max-w-6xl grid-cols-1 gap-x-16 gap-y-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${running ? "" : "is-paused"}`}
      >
        <div className="lg:col-start-1 lg:row-start-1">
          <SectionHeading
            id="picked-heading"
            lead="Hundreds apply."
            tail="Be the one they pick."
          />
          <p className="mt-5 max-w-[44ch] text-pretty text-base leading-relaxed text-muted sm:text-[17px]">
            A filter reads first, a recruiter skims, a few get the call. Express
            Jobs helps you through every cut.
          </p>
        </div>

        {/* The stage */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div
            ref={stageRef}
            role="img"
            aria-label={`Illustration: ${TOTAL} people apply. ${KEEP[1]} get past the filter, ${KEEP[2]} make the shortlist, and one gets the call: you.`}
            className="relative flex flex-col rounded-[28px] border border-line bg-surface shadow-[var(--shadow-card)]"
          >
            {/* The count */}
            <div
              aria-hidden="true"
              className="flex items-baseline gap-3 px-6 pt-6 sm:px-8 sm:pt-8"
            >
              <span className="font-display text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink sm:text-[52px]">
                <SwapText swapKey={String(KEEP[step])}>{KEEP[step]}</SwapText>
              </span>
              <span className="text-[15px] font-medium text-muted">
                <SwapText swapKey={STEPS[step].label}>
                  {STEPS[step].label}
                </SwapText>
              </span>
            </div>

            {/* The grid */}
            <div
              aria-hidden="true"
              className="relative flex flex-1 items-center justify-center px-6 py-8 sm:px-8 sm:py-10"
            >
              <div
                key={loop}
                className="grid w-full max-w-[34rem] grid-cols-12 gap-[6px] sm:gap-2.5"
              >
                {Array.from({ length: TOTAL }, (_, i) => (
                  <span
                    key={i}
                    className={`aspect-square rounded-full ${entered ? "dot-in" : "opacity-0"}`}
                    style={dotStyle(i, step)}
                  />
                ))}
              </div>

              {/* The payoff, over the cut rows at the bottom. */}
              {step === 3 && (
                <div
                  key={run}
                  className="stage-pop absolute bottom-6 start-1/2 flex w-max -translate-x-1/2 items-center gap-3 rounded-2xl border border-line bg-surface py-3 pe-5 ps-3 shadow-[var(--shadow-float)] sm:bottom-10 rtl:translate-x-1/2"
                  style={{ animationDelay: "900ms" }}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
                    <CalendarCheck className="size-5" strokeWidth={1.9} />
                  </span>
                  <span className="text-start">
                    <span className="block text-[15px] font-semibold leading-tight text-ink">
                      Interview invite
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted">
                      You made the shortlist.
                    </span>
                  </span>
                </div>
              )}
            </div>

            {/* Legend and pause */}
            <div className="flex items-center justify-between gap-4 border-t border-line px-6 py-3.5 sm:px-8">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
                <span>Illustration. Each dot is one applicant.</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full bg-accent"
                  />
                  You
                </span>
              </p>
              {!reduced && (
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={
                    playing ? "Pause the animation" : "Play the animation"
                  }
                  className="press hit-area relative flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-subtle"
                >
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
              )}
            </div>

            {/* Drives the steps; pausing the section pauses this too. */}
            {!reduced && (
              <span
                key={`${run}-${step}`}
                aria-hidden="true"
                className="phase-tick pointer-events-none absolute size-0"
                style={{ "--ms": `${STEPS[step].ms}ms` } as CSSProperties}
                onAnimationEnd={() => goTo((step + 1) % STEPS.length)}
              />
            )}
          </div>
        </div>

        {/* Steps, in sync with the stage */}
        <div className="lg:col-start-1 lg:row-start-2">
          {/* A rail: each step's icon on a line, and the line below the current step fills as it plays. */}
          <ol>
            {STEPS.map((s, i) => {
              const state = i < step ? "done" : i === step ? "active" : "next";
              const last = i === STEPS.length - 1;
              const Icon = s.icon;
              return (
                <li key={s.title}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={state === "active" ? "step" : undefined}
                    className="group/step flex w-full gap-4 text-start"
                  >
                    <span
                      aria-hidden="true"
                      className="flex flex-col items-center"
                    >
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,color,box-shadow] duration-300 ${
                          state === "active"
                            ? "border-accent bg-accent text-accent-ink shadow-[0_0_0_5px_color-mix(in_oklab,var(--accent),transparent_85%)]"
                            : state === "done"
                              ? "border-transparent bg-accent-soft text-accent-text"
                              : "border-line bg-surface text-muted group-hover/step:border-[color-mix(in_oklch,var(--accent),transparent_55%)] group-hover/step:text-ink"
                        }`}
                      >
                        <Icon className="size-[18px]" strokeWidth={1.9} />
                      </span>
                      {!last && (
                        <span className="my-1.5 w-[2px] flex-1 overflow-hidden rounded-full bg-line">
                          {state === "done" && (
                            <span className="block size-full bg-accent" />
                          )}
                          {state === "active" && (
                            <span
                              key={run}
                              className={`block size-full origin-top bg-accent ${reduced ? "scale-y-0" : "step-progress-y"}`}
                              style={{ "--ms": `${s.ms}ms` } as CSSProperties}
                            />
                          )}
                        </span>
                      )}
                    </span>
                    <span
                      className={`min-w-0 flex-1 pt-2 ${last ? "" : "pb-7"}`}
                    >
                      <span
                        className={`block text-[16px] font-semibold tracking-[-0.015em] transition-colors duration-200 ${
                          state === "next"
                            ? "text-muted group-hover/step:text-ink"
                            : "text-ink"
                        }`}
                      >
                        {s.title}
                      </span>
                      <span
                        className={`grid transition-[grid-template-rows] duration-300 [transition-timing-function:var(--ease-out)] ${
                          state === "active"
                            ? "grid-rows-[1fr]"
                            : "grid-rows-[0fr]"
                        }`}
                      >
                        <span className="overflow-hidden">
                          <span className="block max-w-[44ch] pt-1.5 text-[15px] leading-relaxed text-muted">
                            {s.body}
                          </span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/jobs?sort=newest"
              className="press group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-white hover:bg-accent"
            >
              See the newest roles
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/ats-scanner"
              className="inline-flex h-11 items-center rounded-full px-4 text-[15px] font-medium text-muted transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              Check your resume
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
