import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";
import { buildJobJdText, filterJobs } from "@/lib/job-filters";
import { runAtsScan } from "@/lib/ats-engine";
import { buildInterviewPrep } from "@/lib/interview-prep";
import { formatExperienceRange } from "@/lib/format";
import { SectionHeading } from "@/components/home/SectionHeading";
import { McpEndpoint } from "@/components/mcp/McpConnect";
import { WorksWith } from "@/components/mcp/AppLogo";
import {
  AskAiExamples,
  type AskAiExample,
} from "@/components/home/AskAiExamples";

/**
 * Use with AI, on the home page. Three things people ask, and what the Express Jobs server
 * actually returns for each, computed at build time from the same listings and engines the
 * server uses. No mock chat window: the question, then the answer.
 */

const SEARCH = filterJobs(ALL_JOBS, {
  city: "Remote (India)",
  sort: "ctc-desc",
}).slice(0, 3);

const FIT_JOB = ALL_JOBS.find((j) => j.featured) ?? ALL_JOBS[0];
const FIT = runAtsScan(SAMPLE_RESUME_TEXT, buildJobJdText(FIT_JOB));

const PREP = buildInterviewPrep({ company: "Bain" });

const EXAMPLES: AskAiExample[] = [
  {
    kind: "search",
    label: "Find roles",
    ask: "Remote roles in India, best paid first.",
    tool: "search_jobs",
    jobs: SEARCH.map((j) => ({
      title: j.title,
      company: j.company,
      salary: j.salary,
      detail: [formatExperienceRange(j.minYears, j.maxYears), j.notice && `notice: ${j.notice.policy.toLowerCase()}`]
        .filter(Boolean)
        .join(" · "),
      href: `/jobs/${j.category}/${j.slug}`,
    })),
  },
  {
    kind: "fit",
    label: "Resume fit",
    ask: `Here’s my resume. Score it against the ${FIT_JOB.company} role and tell me what to fix.`,
    tool: "check_resume_fit",
    role: `${FIT_JOB.title}, ${FIT_JOB.company}`,
    score: FIT.overallScore,
    verdict: FIT.verdict,
    missing: FIT.missingCriticalKeywords.slice(0, 3),
    fixes: FIT.recommendations.slice(0, 2).map((r) => r.title),
  },
  {
    kind: "prep",
    label: "Prepare",
    ask: "I have a Bain interview next week. Help me prepare.",
    tool: "interview_prep",
    company: PREP.company,
    rounds: PREP.rounds.slice(0, 3).map((r) => ({
      name: r.name,
      question: [...r.practice].sort((a, b) => a.length - b.length)[0],
    })),
  },
];

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-semibold tabular-nums text-white"
    >
      {n}
    </span>
  );
}

export function AskAiSection() {
  return (
    <section aria-labelledby="ask-ai-heading" className="bg-bg py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          id="ask-ai-heading"
          lead="Already use ChatGPT or Claude?"
          tail="Search jobs from there."
        />

        <div className="mt-12 grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col">
            <p className="max-w-[42ch] text-pretty text-base leading-relaxed text-muted sm:text-[17px]">
              Connect Express Jobs once and your assistant can search these
              listings, score your resume against one and help you prepare for
              the interview.
            </p>

            <ol className="mb-9 mt-9 space-y-7">
              <li className="flex gap-4">
                <StepNumber n={1} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                    Copy the server URL
                  </p>
                  <McpEndpoint tone="light" className="mt-3" />
                </div>
              </li>
              <li className="flex gap-4">
                <StepNumber n={2} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                    Add it to your AI app
                  </p>
                  <WorksWith className="mt-3" />
                </div>
              </li>
              <li className="flex gap-4">
                <StepNumber n={3} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                    Ask in your own words
                  </p>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">
                    Your assistant picks the right tool.{" "}
                    <span className="lg:hidden">Examples below.</span>
                    <span className="max-lg:hidden">
                      Examples on the right.
                    </span>
                  </p>
                </div>
              </li>
            </ol>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-6 lg:mt-auto">
              <Link
                href="/mcp"
                className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-accent-text"
              >
                Step-by-step setup for each app
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
              <span className="text-sm text-muted">
                Free. Read-only. No account.
              </span>
            </div>
          </div>

          <AskAiExamples examples={EXAMPLES} />
        </div>
      </div>
    </section>
  );
}
