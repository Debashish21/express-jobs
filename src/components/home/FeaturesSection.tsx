import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { ALL_JOBS } from "@/data/jobs";
import { SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";
import { buildJobJdText, filterJobs } from "@/lib/job-filters";
import { computeHiringPatterns } from "@/lib/hiring-patterns";
import { runAtsScan } from "@/lib/ats-engine";
import { buildInterviewPrep } from "@/lib/interview-prep";
import { formatLpaRange } from "@/lib/format";
import { SectionHeading } from "@/components/home/SectionHeading";
import { McpDemo, type McpDemoScript } from "@/components/home/McpDemo";
import { InViewSection } from "@/components/ui/InViewSection";

// ---------- Data: all computed at build time from the real listings and the real engine ----------

const DEMO_JOBS = filterJobs(ALL_JOBS, {
  category: "software-cloud-security",
  city: "Remote (India)",
  sort: "ctc-desc",
}).slice(0, 2);
const DEMO_SCAN = runAtsScan(SAMPLE_RESUME_TEXT, buildJobJdText(DEMO_JOBS[0]));
const PREP = buildInterviewPrep({ company: "Bain" });
const PREP_ROUND = PREP.rounds.find((r) => r.kind === "case") ?? PREP.rounds[0];
const SCRIPTS: McpDemoScript[] = [
  {
    kind: "search",
    ask: "Remote engineering roles, best paid first",
    jobs: DEMO_JOBS.map((j) => ({
      title: j.title,
      company: j.company,
      salary: formatLpaRange(j.ctcMinLpa, j.ctcMaxLpa),
      slug: j.slug,
    })),
    fit: { score: DEMO_SCAN.overallScore, verdict: DEMO_SCAN.verdict },
  },
  {
    kind: "prep",
    ask: "I have a Bain interview next week. Help me prep.",
    company: PREP.company,
    rounds: PREP.rounds.map((r) => r.name),
    // The shortest of the round's practice questions: it has to read at a glance.
    practice: {
      round: PREP_ROUND.name,
      question: [...PREP_ROUND.practice].sort((a, b) => a.length - b.length)[0],
    },
  },
];

const SAMPLE = runAtsScan(
  SAMPLE_RESUME_TEXT,
  buildJobJdText(ALL_JOBS.find((j) => j.featured) ?? ALL_JOBS[0]),
);
const MISSING = SAMPLE.missingCriticalKeywords.slice(0, 2);

const PATTERNS = computeHiringPatterns(ALL_JOBS);
const MAX_WEEK = Math.max(...PATTERNS.weeks.map((w) => w.count));

const STAGE_TINT =
  "bg-[color-mix(in_oklab,var(--accent-soft),var(--surface)_45%)]";

// ---------- Stage parts ----------

/** Neutral filler: where a real product has text the story doesn't need, a bar stands in. */
function Bar({ w, tone = "line" }: { w: string; tone?: "line" | "strong" }) {
  return (
    <span
      className={`block h-2 rounded-full ${tone === "strong" ? "bg-[color-mix(in_oklch,var(--line),var(--ink)_14%)]" : "bg-line"}`}
      style={{ width: w }}
    />
  );
}

/**
 * Every small card shows the same thing: one product panel on a tinted ground, bleeding off the
 * bottom, with a header row (what it is, and the one number that matters) and the picture below.
 */
function Panel({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative mt-auto h-56 overflow-hidden rounded-2xl ${STAGE_TINT}`}
    >
      <div className="absolute inset-x-5 bottom-[-2px] top-5 rounded-t-xl border border-line bg-surface shadow-[var(--shadow-card)] transition-transform duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] group-hover/card:-translate-y-1">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-[13px]">
          <span className="font-medium text-muted">{label}</span>
          <span className="font-semibold text-ink">{value}</span>
        </div>
        <div className="px-4 pt-4">{children}</div>
      </div>
    </div>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-accent-text">
      {children}
    </p>
  );
}

function FeatureCard({
  eyebrow,
  title,
  body,
  href,
  panel,
  className = "",
}: {
  eyebrow: ReactNode;
  title: string;
  body: string;
  href?: string;
  panel: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`group/card relative flex flex-col gap-7 rounded-3xl border border-line bg-surface p-3 pt-6 transition-colors duration-200 sm:pt-7 ${
        href
          ? "hover:border-[color-mix(in_oklch,var(--accent),transparent_65%)]"
          : ""
      } ${className}`}
    >
      <div className="px-3 sm:px-4">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h3 className="font-display text-balance text-xl font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[22px]">
          {href ? (
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        <p className="mt-2 max-w-[44ch] text-pretty text-[15px] leading-relaxed text-muted">
          {body}
        </p>
      </div>
      {panel}
    </article>
  );
}

// ---------- Section ----------

export function FeaturesSection() {
  return (
    <InViewSection
      aria-labelledby="features-heading"
      // A soft wash of the theme's sky: a change of light, not a wall of colour.
      className="relative overflow-hidden border-y border-line bg-[linear-gradient(180deg,var(--bg)_0%,color-mix(in_oklch,var(--sky-5),var(--bg)_35%)_45%,var(--bg)_100%)] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          id="features-heading"
          lead="More than a list of jobs."
          tail="Four tools for the whole switch."
        />

        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {/* MCP: the headline, full width with its demo beside the copy. */}
          <article className="relative grid overflow-hidden rounded-3xl border border-line bg-surface md:col-span-2 lg:col-span-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="flex flex-col p-6 sm:p-9">
              <Eyebrow>Use with AI</Eyebrow>
              <h3 className="font-display text-balance text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[28px]">
                Your job search, inside your AI app.
              </h3>
              <p className="mt-3 max-w-[40ch] text-pretty text-[15px] leading-relaxed text-muted sm:text-base">
                Connect Claude, ChatGPT or Cursor to every listing here. Find
                roles, score your resume and prepare for the interview without
                leaving the chat.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3 lg:mt-auto lg:pt-8">
                <Link
                  href="/mcp"
                  className="press group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-white hover:bg-accent"
                >
                  Connect your AI app
                  <ArrowRight
                    className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
                <span className="text-sm text-muted">Free. No API key.</span>
              </div>
            </div>
            <div
              className={`relative h-[22rem] overflow-hidden sm:h-[24rem] lg:h-auto lg:min-h-[25rem] ${STAGE_TINT}`}
            >
              <McpDemo scripts={SCRIPTS} />
            </div>
          </article>

          <FeatureCard
            eyebrow="Resume check"
            title="Know your score first."
            body="Your resume read the way a hiring filter reads it, against the exact listing. It never leaves your browser."
            href="/ats-scanner"
            panel={
              <Panel
                label="Match score"
                value={<span className="text-success">{SAMPLE.verdict}</span>}
              >
                <p className="flex items-baseline gap-1">
                  <span className="font-display text-[34px] font-semibold leading-none tracking-[-0.035em] tabular-nums text-ink">
                    {SAMPLE.overallScore}
                  </span>
                  <span className="text-[13px] font-medium text-muted">
                    /100
                  </span>
                </p>
                <span className="mt-3 block h-2 overflow-hidden rounded-full bg-line">
                  <span
                    className="grow-x block h-full rounded-full bg-success"
                    style={
                      {
                        width: `${SAMPLE.overallScore}%`,
                        "--delay": "150ms",
                      } as CSSProperties
                    }
                  />
                </span>
                {MISSING.length > 0 && (
                  <>
                    <p className="mt-4 text-[12px] font-medium text-muted">
                      Missing from your resume
                    </p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {MISSING.map((k) => (
                        <span
                          key={k}
                          className="rounded-md bg-danger-soft px-2 py-0.5 text-[12px] font-medium text-danger"
                        >
                          {k}
                        </span>
                      ))}
                    </p>
                  </>
                )}
              </Panel>
            }
          />

          <FeatureCard
            eyebrow="Hiring patterns"
            title="Apply while they’re hiring."
            body={`${PATTERNS.windowDays} days of postings by week, track and city, so you move while a team is growing.`}
            href="/jobs?postedWithin=7&sort=newest"
            panel={
              <Panel
                label="Roles posted per week"
                value={
                  PATTERNS.weekOverWeekPct !== null && (
                    <span className="tabular-nums text-success">
                      {PATTERNS.weekOverWeekPct >= 0 ? "+" : ""}
                      {PATTERNS.weekOverWeekPct}%
                    </span>
                  )
                }
              >
                <ol className="flex h-[8.5rem] items-end gap-3">
                  {PATTERNS.weeks.map((w, i) => (
                    <li
                      key={w.label}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                    >
                      <span className="text-[13px] font-semibold tabular-nums text-ink">
                        {w.count}
                      </span>
                      <span
                        className={`grow-y block w-full rounded-t-md ${
                          w.weeksAgo === 0
                            ? "bg-accent"
                            : "bg-[color-mix(in_oklab,var(--accent),var(--surface)_70%)]"
                        }`}
                        style={
                          {
                            height: `${(w.count / MAX_WEEK) * 58}%`,
                            "--delay": `${120 + i * 90}ms`,
                          } as CSSProperties
                        }
                      />
                      <span
                        className={`text-[11px] font-medium ${w.weeksAgo === 0 ? "text-accent-text" : "text-muted"}`}
                      >
                        {w.weeksAgo === 0 ? "This wk" : `${w.weeksAgo}w ago`}
                      </span>
                    </li>
                  ))}
                </ol>
              </Panel>
            }
          />

          <FeatureCard
            eyebrow={
              <>
                Referrals
                <span className="font-medium text-muted">
                  · Premium, coming soon
                </span>
              </>
            }
            title="See who can refer you."
            body="The teammate who can refer you, the recruiter and the hiring manager, for each role you want."
            className="md:col-span-2 lg:col-span-1"
            panel={
              <Panel
                label="Contacts"
                value={
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Lock className="size-3.5" strokeWidth={2} />
                    Premium
                  </span>
                }
              >
                <ul className="-mx-4 -mt-4 divide-y divide-line">
                  {[
                    { role: "Teammate", cta: true },
                    { role: "Recruiter", cta: false },
                    { role: "Hiring manager", cta: false },
                  ].map((c, i) => (
                    <li
                      key={c.role}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <span
                        className="size-8 shrink-0 rounded-full"
                        style={{
                          background: `color-mix(in oklab, var(--accent) ${45 - i * 12}%, var(--surface))`,
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <Bar w="60%" tone="strong" />
                        <span className="mt-1.5 block text-[13px] text-muted">
                          {c.role}
                        </span>
                      </span>
                      {c.cta && (
                        <span className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[12px] font-medium text-white">
                          Ask for intro
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            }
          />
        </div>
      </div>
    </InViewSection>
  );
}
