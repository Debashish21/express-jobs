"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import { SalaryFigure } from "@/components/jobs/JobRow";
import type { SalaryInfo } from "@/types/portal";

export type AskAiExample =
  | {
      kind: "search";
      label: string;
      ask: string;
      tool: string;
      jobs: {
        title: string;
        company: string;
        salary: SalaryInfo | null;
        detail: string;
        href: string;
      }[];
    }
  | {
      kind: "fit";
      label: string;
      ask: string;
      tool: string;
      role: string;
      score: number;
      verdict: string;
      missing: string[];
      fixes: string[];
    }
  | {
      kind: "prep";
      label: string;
      ask: string;
      tool: string;
      company: string;
      /** False when the rounds are the usual ones for this kind of employer. */
      fromListing: boolean;
      rounds: { name: string; question: string }[];
    };

function Answer({ example }: { example: AskAiExample }) {
  switch (example.kind) {
    case "search":
      return (
        <ul className="divide-y divide-line">
          {example.jobs.map((job) => {
            return (
              <li key={job.href}>
                <Link
                  href={job.href}
                  className="group flex items-center gap-3 py-3"
                >
                  <CompanyLogo company={job.company} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[15px] font-semibold leading-snug text-ink group-hover:text-accent-text sm:line-clamp-1">
                      {job.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">
                      {job.company} · {job.detail}
                    </span>
                    <span className="mt-1 block text-[15px] sm:hidden">
                      <SalaryFigure salary={job.salary} />
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-[15px] sm:block">
                    <SalaryFigure salary={job.salary} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      );
    case "fit":
      return (
        <div className="py-1">
          <p className="text-[13px] text-muted">{example.role}</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink">
              {example.score}
            </span>
            <span className="text-[14px] text-muted">
              /100 · {example.verdict}
            </span>
          </p>
          {example.missing.length > 0 && (
            <>
              <p className="mt-5 text-[13px] font-medium text-muted">
                Missing from your resume
              </p>
              <p className="mt-2 flex flex-wrap gap-1.5">
                {example.missing.map((k) => (
                  <span
                    key={k}
                    className="rounded-md bg-danger-soft px-2 py-0.5 text-[13px] font-medium text-danger"
                  >
                    {k}
                  </span>
                ))}
              </p>
            </>
          )}
          {example.fixes.length > 0 && (
            <>
              <p className="mt-5 text-[13px] font-medium text-muted">
                Fix first
              </p>
              <ol className="mt-2 space-y-1.5">
                {example.fixes.map((f, i) => (
                  <li
                    key={f}
                    className="flex gap-2.5 text-[15px] leading-snug text-ink"
                  >
                    <span className="w-4 shrink-0 tabular-nums text-muted">
                      {i + 1}.
                    </span>
                    {f}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      );
    case "prep":
      return (
        <ol className="divide-y divide-line">
          {example.rounds.map((r, i) => (
            <li key={r.name} className="flex gap-3 py-3">
              <span className="w-4 shrink-0 pt-px text-[14px] font-semibold tabular-nums text-muted">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink">
                  {r.name}
                </span>
                <span className="mt-1 block text-[14px] leading-relaxed text-muted">
                  Practise: {r.question}
                </span>
              </span>
            </li>
          ))}
        </ol>
      );
  }
}

function note(example: AskAiExample): string {
  switch (example.kind) {
    case "search":
      return "Every result links to the full listing, with the apply link.";
    case "fit":
      return "Scored against the listing’s own requirements. The resume is not stored.";
    case "prep":
      return `${example.fromListing ? "Rounds from the company’s listing here." : "The usual rounds for this kind of employer."} The questions are practice questions, not ones reported from real interviews.`;
  }
}

export function AskAiExamples({ examples }: { examples: AskAiExample[] }) {
  const [index, setIndex] = useState(0);
  const id = useId();
  const example = examples[index];

  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-[var(--shadow-card)]">
      <div
        role="tablist"
        aria-label="Things to ask"
        className="flex gap-1 border-b border-line p-2"
      >
        {examples.map((e, i) => (
          <button
            key={e.kind}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === index}
            aria-controls={`${id}-panel`}
            onClick={() => setIndex(i)}
            className={`h-9 flex-1 whitespace-nowrap rounded-xl px-2 text-[13px] font-medium sm:px-3 sm:text-[14px] transition-colors duration-150 ${
              i === index
                ? "bg-surface-subtle text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${index}`}
        className="px-5 pb-5 pt-6 sm:px-7 sm:pb-6 sm:pt-7"
      >
        <p className="text-[13px] font-medium text-muted">You ask</p>
        <p
          key={`ask-${index}`}
          className="fade-in mt-1.5 text-pretty text-[19px] font-medium leading-snug tracking-[-0.015em] text-ink"
        >
          “{example.ask}”
        </p>

        <div className="mt-6 flex items-center gap-2 text-[13px] text-muted">
          <span>Express Jobs answers with</span>
          <code className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[12px] font-semibold text-ink">
            {example.tool}
          </code>
        </div>
        <div key={`answer-${index}`} className="fade-in mt-2 min-h-[15rem]">
          <Answer example={example} />
        </div>

        <p className="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
          {note(example)}
        </p>
      </div>
    </div>
  );
}
