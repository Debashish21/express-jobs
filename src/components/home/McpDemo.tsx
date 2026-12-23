"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, LoaderCircle } from "lucide-react";

export interface DemoJob {
  title: string;
  company: string;
  /** Pay if the listing states it, otherwise when it was posted. */
  note: string;
  slug: string;
}

export type McpDemoScript =
  | {
      kind: "search";
      ask: string;
      jobs: DemoJob[];
      fit: { score: number; verdict: string };
    }
  | {
      kind: "prep";
      ask: string;
      company: string;
      fromListing: boolean;
      rounds: string[];
      practice: { round: string; question: string };
    };

/**
 * Stories in four beats each (ask, tool call, results, payoff), a held payoff, then a quick exit.
 * Runs alternate between the scripts: finding a role, then prepping for its interview.
 * Built as a stage in the Stageshow sense: the finished frame works as a still, the window bleeds
 * off the stage, only the strings the story needs are real, and the score is the one satellite.
 */
const BEATS = [400, 1300, 2300, 3900] as const; // ms from the start of each run
const HOLD_MS = 3200;
const EXIT_MS = 450;
const RUN_MS = BEATS[3] + HOLD_MS + EXIT_MS;

function describe(script: McpDemoScript) {
  return script.kind === "search"
    ? `asked "${script.ask}", an AI app calls search_jobs on Express Jobs, lists ${script.jobs.length} roles, then scores the resume ${script.fit.score} out of 100`
    : `asked "${script.ask}", an AI app calls interview_prep, lists the ${script.rounds.length} ${script.fromListing ? `rounds from ${script.company}'s listing` : `usual rounds for ${script.company}`} and gives a practice question for the ${script.practice.round.toLowerCase()}`;
}

export function McpDemo({ scripts }: { scripts: McpDemoScript[] }) {
  // Default to the finished frame: that's what the server renders and what reduced motion keeps.
  const [beat, setBeat] = useState(4);
  const [exiting, setExiting] = useState(false);
  const [run, setRun] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setAnimate(true);
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(e.isIntersecting),
      { threshold: 0.4 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!animate || !onScreen) return;
    setBeat(0);
    setExiting(false);
    const timers = BEATS.map((at, i) => setTimeout(() => setBeat(i + 1), at));
    timers.push(setTimeout(() => setExiting(true), BEATS[3] + HOLD_MS));
    timers.push(setTimeout(() => setRun((r) => r + 1), RUN_MS));
    return () => timers.forEach(clearTimeout);
  }, [animate, onScreen, run]);

  const enter = animate ? "stage-in" : "";
  const toolDone = beat >= 3;
  const script = scripts[animate ? run % scripts.length : 0];
  const tool = script.kind === "search" ? "search_jobs" : "interview_prep";
  const toolNote =
    script.kind === "search"
      ? `${script.jobs.length} roles`
      : `${script.rounds.length} rounds`;

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={`Example. ${scripts.map(describe).join(". Then, ")}.`}
      className="relative h-full"
    >
      {/* Hero window: pinned inside the stage, bleeding off the right and bottom edges. */}
      <div
        aria-hidden="true"
        className="absolute bottom-[-2px] end-[-12%] start-5 top-7 overflow-hidden rounded-t-2xl border border-line bg-surface shadow-[var(--shadow-float)] sm:start-9 sm:top-9"
      >
        <div className="flex h-[38px] items-center justify-between gap-3 border-b border-line px-4 pe-[calc(12%+1rem)] text-[13px]">
          <span className="font-medium text-muted">Your AI app</span>
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="size-1.5 rounded-full bg-success" />
            Express Jobs connected
          </span>
        </div>
        {/* Only the conversation fades between runs; the window stays, so the stage is never empty. */}
        <div
          key={run}
          className={`flex flex-col gap-3 p-4 pe-[calc(12%+1rem)] text-[14px] leading-[1.35] transition-opacity duration-300 ${exiting ? "opacity-0" : ""}`}
        >
          {beat >= 1 && (
            <p
              className={`${enter} ms-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-surface-subtle px-3.5 py-2.5 text-ink`}
            >
              {script.ask}
            </p>
          )}
          {beat >= 2 && (
            <p
              className={`${enter} flex items-center gap-2 text-[13px] text-muted`}
            >
              {toolDone ? (
                <Check
                  className="size-4 shrink-0 text-success"
                  strokeWidth={2.25}
                />
              ) : (
                <LoaderCircle
                  className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
                  strokeWidth={2}
                />
              )}
              <span>
                <span className="font-mono font-semibold text-ink">{tool}</span>
                {toolDone ? ` · ${toolNote}` : ""}
              </span>
            </p>
          )}
          {beat >= 3 && script.kind === "prep" && (
            <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {script.rounds.map((round, i) => (
                <li
                  key={round}
                  className={`${enter} flex items-baseline gap-2.5 px-3 py-2.5`}
                  style={{ "--delay": `${i * 60}ms` } as CSSProperties}
                >
                  <span className="text-[13px] font-semibold tabular-nums text-muted">
                    {i + 1}
                  </span>
                  <span className="min-w-0 truncate font-semibold text-ink">
                    {round}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {beat >= 3 && script.kind === "search" && (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {script.jobs.map((job, i) => (
                <li
                  key={job.slug}
                  className={`${enter} flex items-center justify-between gap-3 px-3 py-3`}
                  style={{ "--delay": `${i * 60}ms` } as CSSProperties}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">
                      {job.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">
                      {job.company}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {job.note}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div
        className={`transition-opacity duration-300 ${exiting ? "opacity-0" : ""}`}
      >
        {/* Satellite: the payoff, straddling the window's lower-left edge. */}
        {beat >= 4 && script.kind === "prep" && (
          <div
            key={`prep-${run}`}
            aria-hidden="true"
            className={`${animate ? "stage-pop" : ""} absolute bottom-4 start-1 w-[15.5rem] rounded-2xl border border-line bg-surface p-3.5 shadow-[var(--shadow-float)] sm:start-3`}
          >
            <p className="text-[12px] font-semibold text-accent-text">
              Practice · {script.practice.round}
            </p>
            <p className="mt-1.5 text-[13px] leading-[1.4] text-ink">
              {script.practice.question}
            </p>
          </div>
        )}
        {beat >= 4 && script.kind === "search" && (
          <div
            key={`fit-${run}`}
            aria-hidden="true"
            className={`${animate ? "stage-pop" : ""} absolute bottom-5 start-1 w-[13rem] rounded-2xl border border-line bg-surface p-3.5 shadow-[var(--shadow-float)] sm:start-3`}
          >
            <p className="font-mono text-[12px] font-semibold text-muted">
              check_resume_fit
            </p>
            <p className="mt-1.5 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
                {script.fit.score}
              </span>
              <span className="text-[13px] text-muted">
                /100 · {script.fit.verdict}
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
