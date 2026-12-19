"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CompanyLogo } from "@/components/ui/CompanyLogo";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Download,
  FileText,
  LoaderCircle,
  Printer,
  RotateCcw,
  ScanText,
  Upload,
} from "lucide-react";
import { ALL_JOBS, getJobBySlug } from "@/data/jobs";
import { CATEGORIES } from "@/data/categories";
import { ROLE_JD_TEMPLATES, SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";
import { buildJobJdText, computeQuickSkillMatchScore } from "@/lib/job-filters";
import { buildMarkdownAuditReport, runAtsScan } from "@/lib/ats-engine";
import { parseResumeFileClient } from "@/lib/resume-parser";
import { formatPageCount, formatSalary, plural } from "@/lib/format";
import { usePortalState } from "@/components/providers/PortalStateProvider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { MatchBadge } from "@/components/jobs/JobRow";
import type { AtsScanResult } from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

type JdMode = "portal-job" | "template" | "custom";

const SAMPLE_FILE_NAME = "Sample resume (Aarav Sharma).txt";

const RUBRIC = [
  {
    name: "Keywords and skills",
    points: 40,
    summary:
      "How many of the role’s required and preferred skills your resume mentions. Common synonyms count.",
  },
  {
    name: "Formatting",
    points: 25,
    summary:
      "Readable contact details, a profile link, standard section headings and a sensible length.",
  },
  {
    name: "Measurable impact",
    points: 20,
    summary:
      "Bullets that start with a strong verb and include a number, scale or outcome.",
  },
  {
    name: "Role fit",
    points: 15,
    summary:
      "Whether your years of experience and job titles line up with what the role asks for.",
  },
];

const TIPS = [
  "PDF with selectable text, DOCX or TXT",
  "One to two pages (roughly 220 to 980 words)",
  "Headings like Experience, Skills and Education",
];

const PRIORITY_STYLE = {
  High: { label: "Fix first", className: "text-danger" },
  Medium: { label: "Worth doing", className: "text-warning" },
  Low: { label: "Nice to have", className: "text-muted" },
} as const;

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

function scoreTone(score: number) {
  if (score >= 80) return "text-success";
  if (score >= 65) return "text-accent-text";
  if (score >= 45) return "text-warning";
  return "text-danger";
}

function barTone(pct: number) {
  if (pct >= 70) return "bg-accent";
  if (pct >= 45) return "bg-warning";
  return "bg-danger";
}

// A real report for the sample resume, shown before the first scan so people see what they'll get.
const PREVIEW_TARGET = ROLE_JD_TEMPLATES[0];
const PREVIEW = runAtsScan(SAMPLE_RESUME_TEXT, PREVIEW_TARGET.jdText);

/** Plain words for the number: is this resume ready to send for this role? */
function readiness(score: number) {
  if (score >= 80)
    return {
      label: "Job-ready",
      line: "This should read well to a hiring filter for this role.",
    };
  if (score >= 65)
    return {
      label: "Almost job-ready",
      line: "A few targeted fixes and it’s ready to send.",
    };
  if (score >= 45)
    return {
      label: "Needs tailoring",
      line: "Tailor it to this role before you apply.",
    };
  return {
    label: "Not ready yet",
    line: "It’s missing much of what this role asks for.",
  };
}

function ringTone(score: number) {
  if (score >= 80) return "stroke-success";
  if (score >= 65) return "stroke-accent";
  if (score >= 45) return "stroke-warning";
  return "stroke-danger";
}

function buildPillars(result: AtsScanResult) {
  return [
    {
      label: "Keywords and skills",
      score: result.pillars.keywordMatch.score,
      max: result.pillars.keywordMatch.max,
      note: `${result.pillars.keywordMatch.ratio}% of the role’s skills found`,
    },
    {
      label: "Formatting",
      score: result.pillars.formatting.score,
      max: result.pillars.formatting.max,
      note: `${plural(result.detectedSections.length, "standard heading")} found`,
    },
    {
      label: "Measurable impact",
      score: result.pillars.impactQuality.score,
      max: result.pillars.impactQuality.max,
      note:
        result.stats.bulletCount === 0
          ? "No bullet points found"
          : `${result.stats.quantifiedBulletCount} of ${plural(result.stats.bulletCount, "bullet")} include a number`,
    },
    {
      label: "Role fit",
      score: result.pillars.roleAlignment.score,
      max: result.pillars.roleAlignment.max,
      note:
        result.stats.detectedYearsExp !== null
          ? `About ${result.stats.detectedYearsExp} years of experience detected`
          : "Years of experience not stated",
    },
  ];
}

/** The score as a ring that fills to its value, and re-fills when the score changes. */
function ScoreRing({
  score,
  size = "lg",
}: {
  score: number;
  size?: "sm" | "lg";
}) {
  const r = 48;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(score));
    return () => cancelAnimationFrame(id);
  }, [score]);
  return (
    <div
      className={`relative shrink-0 ${size === "lg" ? "size-[7.5rem]" : "size-16"}`}
    >
      <svg
        viewBox="0 0 112 112"
        className="size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          strokeWidth={size === "lg" ? 9 : 11}
          className="stroke-surface-subtle"
        />
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          strokeWidth={size === "lg" ? 9 : 11}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          className={`${ringTone(score)} transition-[stroke-dashoffset] duration-[900ms] ease-[cubic-bezier(0.25,0.8,0.25,1)] motion-reduce:transition-none`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink ${size === "lg" ? "text-[38px]" : "text-[20px]"}`}
        >
          {score}
        </span>
        {size === "lg" && (
          <span className="mt-1 text-[12px] font-medium text-muted">
            of 100
          </span>
        )}
      </span>
    </div>
  );
}

const SCAN_STEP_MS = 360;

/** A short reveal while the report comes together. The work itself is instant; this shows what was checked. */
function ScanProgress({
  step,
  result,
  target,
}: {
  step: number;
  result: AtsScanResult;
  target: string;
}) {
  const roleSkills =
    result.matchedKeywords.length +
    result.missingCriticalKeywords.length +
    result.missingSecondaryKeywords.length;
  const steps = [
    { label: "Reading your resume", detail: `${result.stats.wordCount} words` },
    {
      label: "Finding the skills the role asks for",
      detail: plural(roleSkills, "skill"),
    },
    {
      label: "Checking the format",
      detail: plural(result.checks.length, "check"),
    },
    { label: "Scoring against the job", detail: "out of 100" },
  ];
  return (
    <section
      className="surface-card grid gap-8 p-6 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:p-8"
      aria-busy="true"
    >
      <h2 className="sr-only">Scanning your resume</h2>
      {/* A page with a scan line passing over it. */}
      <div
        aria-hidden="true"
        className="relative mx-auto h-44 w-36 overflow-hidden rounded-xl border border-line bg-bg p-4"
      >
        <span className="block h-2 w-1/2 rounded-full bg-[color-mix(in_oklch,var(--line),var(--ink)_14%)]" />
        <span className="mt-2 block h-2 w-1/3 rounded-full bg-line" />
        <span className="mt-5 block space-y-2">
          {["90%", "75%", "84%", "60%", "80%", "70%", "86%"].map((w, i) => (
            <span
              key={i}
              className="block h-1.5 rounded-full bg-line"
              style={{ width: w }}
            />
          ))}
        </span>
        <span className="scan-sweep absolute inset-x-0 top-0 h-10 border-b-2 border-accent bg-[linear-gradient(180deg,transparent,color-mix(in_oklab,var(--accent),transparent_82%))]" />
      </div>
      <div className="min-w-0">
        <p className="text-[13px] text-muted">Scanning against {target}</p>
        <ol className="mt-4 space-y-3">
          {steps.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li
                key={s.label}
                className={`flex items-center gap-3 transition-opacity duration-200 ${i > step ? "opacity-40" : ""}`}
              >
                <span className="flex size-6 shrink-0 items-center justify-center">
                  {done ? (
                    <CircleCheck
                      className="size-[18px] text-success"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : active ? (
                    <LoaderCircle
                      className="size-[18px] animate-spin text-accent-text"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="size-2 rounded-full bg-line" />
                  )}
                </span>
                <span className="text-[15px] font-medium text-ink">
                  {s.label}
                </span>
                {done && (
                  <span className="ms-auto text-[13px] tabular-nums text-muted">
                    {s.detail}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function StepHeading({
  n,
  children,
}: {
  n: number;
  children: React.ReactNode;
}) {
  return (
    <h2 className="flex items-center gap-2.5 text-base font-semibold text-ink">
      <span className="flex size-6 items-center justify-center rounded-full bg-ink text-[12px] font-semibold tabular-nums text-white">
        {n}
      </span>
      {children}
    </h2>
  );
}

function Card({
  title,
  aside,
  children,
  id,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="surface-card scroll-mt-24 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        {aside && (
          <div className="shrink-0 text-[13px] text-muted">{aside}</div>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function KeywordGroup({
  label,
  items,
  tone,
  empty,
}: {
  label: string;
  items: string[];
  tone: "danger" | "muted" | "success";
  empty: string;
}) {
  const chip =
    tone === "danger"
      ? "bg-danger-soft text-danger"
      : tone === "success"
        ? "bg-success-soft text-success"
        : "bg-surface-subtle text-muted";
  return (
    <div>
      <p className="text-[13px] font-medium text-ink">
        {label}{" "}
        <span className="font-normal tabular-nums text-muted">
          ({items.length})
        </span>
      </p>
      {items.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {items.map((k) => (
            <li
              key={k}
              className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${chip}`}
            >
              {k}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-muted">{empty}</p>
      )}
    </div>
  );
}

export function AtsScannerClient() {
  const searchParams = useSearchParams();
  const { saveScannedResumeProfile, clearScannedResumeProfile, pushToast } =
    usePortalState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const exportTimerRef = useRef<number | null>(null);

  const initialJob = searchParams.get("job")
    ? getJobBySlug(searchParams.get("job") as string)
    : undefined;
  const initialTemplate =
    ROLE_JD_TEMPLATES.find((t) => t.id === searchParams.get("template")) ??
    ROLE_JD_TEMPLATES[0];
  const isDemo = searchParams.get("demo") === "1";

  const [jdMode, setJdMode] = useState<JdMode>(
    initialJob ? "portal-job" : "template",
  );
  const [selectedJobSlug, setSelectedJobSlug] = useState(
    initialJob?.slug ?? ALL_JOBS[0].slug,
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    initialTemplate.id,
  );
  const [customJdText, setCustomJdText] = useState("");

  const [resumeText, setResumeText] = useState(
    isDemo ? SAMPLE_RESUME_TEXT : "",
  );
  const [fileName, setFileName] = useState<string | null>(
    isDemo ? SAMPLE_FILE_NAME : null,
  );
  const [parse, setParse] = useState<{
    loading: boolean;
    error: string | null;
    info: string | null;
  }>({
    loading: false,
    error: null,
    info: null,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<AtsScanResult | null>(null);
  const [live, setLive] = useState(isDemo);
  const [dragActive, setDragActive] = useState(false);
  const [exported, setExported] = useState(false);
  const [scanStep, setScanStep] = useState<number | null>(null);
  const scanTimers = useRef<number[]>([]);

  // Plays the short scan reveal. Live re-scores while editing skip it.
  function playScan() {
    scanTimers.current.forEach((t) => window.clearTimeout(t));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScanStep(null);
      return;
    }
    setScanStep(0);
    scanTimers.current = [1, 2, 3, 4].map((i) =>
      window.setTimeout(
        () => setScanStep(i === 4 ? null : i),
        i * SCAN_STEP_MS,
      ),
    );
  }

  const target = useMemo(() => {
    if (jdMode === "portal-job") {
      const job = getJobBySlug(selectedJobSlug) ?? ALL_JOBS[0];
      return {
        label: `${job.title}, ${job.company}`,
        text: buildJobJdText(job),
        job,
      };
    }
    if (jdMode === "template") {
      const tpl =
        ROLE_JD_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
        ROLE_JD_TEMPLATES[0];
      return { label: tpl.title, text: tpl.jdText, job: null };
    }
    return {
      label: "Your pasted job description",
      text: customJdText,
      job: null,
    };
  }, [jdMode, selectedJobSlug, selectedTemplateId, customJdText]);

  const runScan = useCallback(
    (resume: string, jd: string) => {
      const next = runAtsScan(resume, jd);
      setResult(next);
      saveScannedResumeProfile(next.extractedResumeSkills, next.overallScore);
      return next;
    },
    [saveScannedResumeProfile],
  );

  useEffect(
    () => () => {
      if (exportTimerRef.current !== null)
        window.clearTimeout(exportTimerRef.current);
      scanTimers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  // Once a check has run, edits to the resume or target re-score after a short pause.
  useEffect(() => {
    if (
      !live ||
      resumeText.trim().length < 40 ||
      target.text.trim().length < 30
    )
      return;
    const timer = window.setTimeout(
      () => runScan(resumeText, target.text),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [live, resumeText, target.text, runScan]);

  // On one-column layouts the results sit below the form, so bring them into view.
  // `always` is for actions taken from inside the results column.
  function revealResults(always = false) {
    if (always || window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({
          behavior: scrollBehavior(),
          block: "start",
        }),
      );
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setParse({ loading: true, error: null, info: null });
    setFormError(null);
    try {
      const parsed = await parseResumeFileClient(file);
      setResumeText(parsed.text);
      setFileName(parsed.fileName);
      setParse({
        loading: false,
        error: null,
        info: `Read ${parsed.fileType.toUpperCase()}${parsed.pageCount ? `, ${formatPageCount(parsed.pageCount)}` : ""}. Check the text below looks right.`,
      });
    } catch (err) {
      setParse({
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "We couldn’t read text from that file. Try a DOCX, or paste the text below.",
        info: null,
      });
    }
  }

  function handleClear() {
    setResumeText("");
    setFileName(null);
    setParse({ loading: false, error: null, info: null });
    setFormError(null);
    setResult(null);
    setLive(false);
    scanTimers.current.forEach((t) => window.clearTimeout(t));
    setScanStep(null);
    clearScannedResumeProfile();
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleRun() {
    setFormError(null);
    if (resumeText.trim().length < 40) {
      setFormError(
        "Add your resume first: upload a file or paste at least a few lines of text.",
      );
      return;
    }
    if (target.text.trim().length < 30) {
      setFormError("Pick a listing, or paste a longer job description.");
      return;
    }
    setLive(true);
    runScan(resumeText, target.text);
    playScan();
    revealResults();
  }

  function handleSample() {
    setResumeText(SAMPLE_RESUME_TEXT);
    setFileName(SAMPLE_FILE_NAME);
    setParse({
      loading: false,
      error: null,
      info: "Loaded a sample full-stack engineer resume.",
    });
    setFormError(null);
    setLive(true);
    runScan(SAMPLE_RESUME_TEXT, target.text);
    playScan();
    revealResults();
  }

  function handleDownload() {
    if (!result) return;
    const blob = new Blob([buildMarkdownAuditReport(result, target.label)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "express-jobs-resume-check.md";
    a.click();
    // Safari can cancel the download if the URL is revoked in the same tick.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported(true);
    if (exportTimerRef.current !== null)
      window.clearTimeout(exportTimerRef.current);
    exportTimerRef.current = window.setTimeout(() => setExported(false), 1800);
  }

  const recommendedJobs = useMemo(() => {
    if (!result || result.extractedResumeSkills.length === 0) return [];
    return ALL_JOBS.map((job) => ({
      job,
      match: computeQuickSkillMatchScore(job, result.extractedResumeSkills),
    }))
      .filter((r) => r.match > 0)
      .sort(
        (a, b) =>
          b.match - a.match || jobAgeDays(a.job) - jobAgeDays(b.job),
      )
      .slice(0, 6);
  }, [result]);

  const wordCount = useMemo(() => {
    const t = resumeText.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [resumeText]);

  const pillars = useMemo(() => (result ? buildPillars(result) : []), [result]);
  const previewPillars = useMemo(() => buildPillars(PREVIEW), []);
  const ready = result ? readiness(result.overallScore) : null;
  const fixFirst = result
    ? result.recommendations.filter((r) => r.priority === "High").length
    : 0;

  const hasDocument = resumeText.trim().length > 0 || fileName !== null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <aside className="no-print lg:sticky lg:top-24">
          <div className="surface-card divide-y divide-line">
            <section className="p-5">
              <div className="flex items-center justify-between gap-2">
                <StepHeading n={1}>Your resume</StepHeading>
                {hasDocument ? (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="press inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-muted hover:bg-surface-subtle hover:text-ink"
                  >
                    <RotateCcw
                      className="size-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Start over
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSample}
                    className="press inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-accent-text hover:bg-accent-soft"
                  >
                    <FileText
                      className="size-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Use a sample
                  </button>
                )}
              </div>

              <label
                htmlFor="resume-file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`mt-3 flex cursor-pointer items-center gap-3.5 rounded-xl border border-dashed p-4 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                  dragActive
                    ? "border-accent bg-accent-soft"
                    : "border-[color-mix(in_oklch,var(--line),var(--ink)_14%)] bg-bg hover:bg-surface-subtle"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="resume-file"
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={(e) => void handleFile(e.target.files?.[0])}
                  className="sr-only"
                  disabled={parse.loading}
                />
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-muted shadow-[var(--shadow-card)]">
                  {parse.loading ? (
                    <LoaderCircle
                      className="size-[18px] animate-spin"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Upload
                      className="size-[18px]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {parse.loading
                      ? "Reading your file…"
                      : (fileName ?? "Upload PDF, DOCX or TXT")}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {fileName ? "Choose a different file" : "or drag it here"}
                  </span>
                </span>
              </label>

              {parse.error && (
                <p
                  role="alert"
                  className="mt-2.5 flex items-start gap-1.5 text-[13px] text-danger"
                >
                  <CircleAlert
                    className="mt-px size-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {parse.error}
                </p>
              )}
              {parse.info && (
                <p className="mt-2.5 text-[13px] text-muted">{parse.info}</p>
              )}

              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="resume-text"
                    className="text-[13px] font-medium text-ink"
                  >
                    Resume text
                  </label>
                  <span className="text-[13px] tabular-nums text-muted">
                    {wordCount} words
                    {live && wordCount >= 40 ? " · updates as you edit" : ""}
                  </span>
                </div>
                <textarea
                  id="resume-text"
                  rows={8}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume here, or upload a file above."
                  className="mt-1.5 w-full resize-y rounded-xl border border-line bg-bg p-3.5 text-base leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:text-sm"
                />
              </div>
            </section>

            <section className="p-5">
              <StepHeading n={2}>The job you want</StepHeading>
              <div className="mt-3">
                <SegmentedControl
                  label="Where the job description comes from"
                  size="sm"
                  fullWidth
                  value={jdMode}
                  onChange={setJdMode}
                  options={[
                    { value: "portal-job", label: "A listing" },
                    { value: "template", label: "Role template" },
                    { value: "custom", label: "Paste one" },
                  ]}
                />
              </div>

              {jdMode === "portal-job" && (
                <div className="mt-4">
                  <label
                    htmlFor="target-job"
                    className="mb-1.5 block text-[13px] font-medium text-ink"
                  >
                    Listing ({ALL_JOBS.length} open)
                  </label>
                  <Select
                    id="target-job"
                    value={selectedJobSlug}
                    onChange={(e) => setSelectedJobSlug(e.target.value)}
                  >
                    {CATEGORIES.map((cat) => (
                      <optgroup key={cat.slug} label={cat.name}>
                        {ALL_JOBS.filter((j) => j.category === cat.slug).map(
                          (job) => (
                            <option key={job.slug} value={job.slug}>
                              {job.title}, {job.company}
                              {job.salary && ` (${formatSalary(job.salary)})`}
                            </option>
                          ),
                        )}
                      </optgroup>
                    ))}
                  </Select>
                  {target.job && (
                    <Link
                      href={`/jobs/${target.job.category}/${target.job.slug}`}
                      className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-accent-text hover:underline"
                    >
                      View this listing
                      <ArrowRight
                        className="size-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </div>
              )}

              {jdMode === "template" && (
                <div className="mt-4">
                  <label
                    htmlFor="target-template"
                    className="mb-1.5 block text-[13px] font-medium text-ink"
                  >
                    Typical role
                  </label>
                  <Select
                    id="target-template"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                  >
                    {ROLE_JD_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.title} ({tpl.experienceHint}, {tpl.ctcHint})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {jdMode === "custom" && (
                <div className="mt-4">
                  <label
                    htmlFor="target-custom"
                    className="mb-1.5 block text-[13px] font-medium text-ink"
                  >
                    Job description
                  </label>
                  <textarea
                    id="target-custom"
                    rows={6}
                    value={customJdText}
                    onChange={(e) => setCustomJdText(e.target.value)}
                    placeholder="Paste the title, responsibilities and requirements."
                    className="w-full resize-y rounded-xl border border-line bg-bg p-3.5 text-base leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              {formError && (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-1.5 text-[13px] text-danger"
                >
                  <CircleAlert
                    className="mt-px size-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {formError}
                </p>
              )}

              <button
                type="button"
                onClick={handleRun}
                className="press mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-medium text-accent-ink hover:bg-accent-hover"
              >
                <ScanText
                  className="size-[18px]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {result ? "Scan again" : "Scan my resume"}
              </button>
            </section>
          </div>
        </aside>

        <div ref={resultsRef} className="scroll-mt-20 space-y-5">
          {/* Announce only the headline number; the panel itself re-renders on every edit. */}
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {result && scanStep === null
              ? `Score ${result.overallScore} out of 100. ${readiness(result.overallScore).label}.`
              : ""}
          </p>
          {!result ? (
            <section className="surface-card overflow-hidden">
              <div className="p-6 pb-5 sm:p-8 sm:pb-6">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink">
                  Your report, in seconds
                </h2>
                <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
                  Add your resume and pick a job. You’ll see how a hiring filter
                  scores it, what’s missing and what to fix first.
                </p>
              </div>

              {/* A real report for the sample resume: the hero is the report, the one satellite is what's missing. */}
              <div
                aria-hidden="true"
                className="relative mx-3 h-[17.5rem] overflow-hidden rounded-2xl bg-[color-mix(in_oklab,var(--accent-soft),var(--surface)_45%)] sm:mx-4"
              >
                <div className="absolute bottom-[-2px] end-[-6%] start-5 top-5 rounded-t-xl border border-line bg-surface p-4 pe-[calc(6%+1rem)] shadow-[var(--shadow-float)] sm:start-6 sm:top-6 sm:p-5">
                  <div className="flex items-center gap-3.5">
                    <ScoreRing score={PREVIEW.overallScore} size="sm" />
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-ink">
                        {readiness(PREVIEW.overallScore).label}
                      </p>
                      <p className="truncate text-[13px] text-muted">
                        {PREVIEW_TARGET.title}
                      </p>
                    </div>
                  </div>
                  <ul className="mt-4 max-w-[19rem] space-y-2.5">
                    {previewPillars.map((p) => (
                      <li
                        key={p.label}
                        className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 text-[12px] text-muted"
                      >
                        <span className="truncate">{p.label}</span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                          <span
                            className={`block h-full rounded-full ${barTone((p.score / p.max) * 100)}`}
                            style={{ width: `${(p.score / p.max) * 100}%` }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                  {PREVIEW.missingCriticalKeywords.length > 0 && (
                    <p className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3.5 text-[12px] font-semibold text-danger">
                      <span className="me-1">Required, but missing</span>
                      {PREVIEW.missingCriticalKeywords.slice(0, 3).map((k) => (
                        <span
                          key={k}
                          className="rounded-full bg-danger-soft px-2 py-0.5 font-medium"
                        >
                          {k}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </div>
              <p className="px-6 pt-2.5 text-[12px] text-muted sm:px-8">
                Sample report: the sample resume against a typical role.
              </p>

              <div className="p-6 pt-6 sm:p-8 sm:pt-7">
                <h3 className="text-[15px] font-semibold text-ink">
                  What the score is made of
                </h3>
                <ul className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
                  {RUBRIC.map((item) => (
                    <li key={item.name} className="bg-surface p-4">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="text-[15px] font-medium text-ink">
                          {item.name}
                        </span>
                        <span className="shrink-0 text-[13px] font-semibold tabular-nums text-muted">
                          {item.points} pts
                        </span>
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted">
                        {item.summary}
                      </p>
                    </li>
                  ))}
                </ul>
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                  {TIPS.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-center gap-1.5 text-[13px] text-muted"
                    >
                      <Check
                        className="size-3.5 shrink-0 text-success"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      {tip}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={handleSample}
                  className="press mt-7 inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-surface-subtle"
                >
                  <FileText
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Try it with a sample resume
                </button>
              </div>
            </section>
          ) : scanStep !== null ? (
            <ScanProgress
              step={scanStep}
              result={result}
              target={target.label}
            />
          ) : (
            <>
              <h2 className="sr-only">Your results</h2>
              <section className="surface-card p-5 sm:p-6">
                <div>
                  <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                    <ScoreRing score={result.overallScore} />
                    <div className="min-w-0">
                      <p
                        className={`text-[22px] font-semibold tracking-[-0.03em] sm:text-2xl ${scoreTone(result.overallScore)}`}
                      >
                        {ready!.label}
                      </p>
                      <p className="mt-1 text-[15px] leading-snug text-ink">
                        {ready!.line}
                      </p>
                      <p className="mt-2 hidden text-[13px] text-muted sm:block">
                        Against <span className="text-ink">{target.label}</span>
                      </p>
                    </div>
                  </div>
                  {/* On phones the target sits here, full width, instead of squeezed beside the ring. */}
                  <p className="mt-4 text-[13px] text-muted sm:hidden">
                    Against <span className="text-ink">{target.label}</span>
                  </p>
                  <p className="mt-1 text-[13px] tabular-nums text-muted sm:ms-[calc(7.5rem+1.25rem)] sm:mt-1">
                    {result.stats.wordCount} words (
                    {formatPageCount(result.stats.estimatedPages)}) ·{" "}
                    {result.extractedResumeSkills.length} skills found
                    {fixFirst > 0 && (
                      <>
                        {" · "}
                        <a
                          href="#fixes"
                          className="font-medium text-danger underline-offset-4 hover:underline"
                        >
                          {plural(fixFirst, "fix", "fixes")} to make first
                        </a>
                      </>
                    )}
                  </p>
                </div>

                <ul className="mt-6 divide-y divide-line border-t border-line">
                  {pillars.map((p) => {
                    const ratio = p.score / p.max;
                    return (
                      <li
                        key={p.label}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_120px_auto]"
                      >
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-ink">
                            {p.label}
                          </p>
                          <p className="mt-0.5 text-[13px] text-muted">
                            {p.note}
                          </p>
                        </div>
                        <div
                          className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle sm:col-span-1 sm:row-start-auto"
                          aria-hidden="true"
                        >
                          <div
                            className={`bar-fill h-full rounded-full ${barTone(ratio * 100)}`}
                            style={{ transform: `scaleX(${ratio})` }}
                          />
                        </div>
                        <span className="text-end text-sm font-semibold tabular-nums text-ink">
                          {p.score}
                          <span className="font-normal text-muted">
                            /{p.max}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="no-print mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="press inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3.5 text-[13px] font-medium text-ink hover:bg-surface-subtle"
                  >
                    {exported ? (
                      <Check
                        className="size-4 text-success"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ) : (
                      <Download
                        className="size-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    {exported ? "Downloaded" : "Download report"}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    aria-label="Print report"
                    className="press flex size-10 items-center justify-center rounded-full border border-line text-ink hover:bg-surface-subtle"
                  >
                    <Printer
                      className="size-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                  <p className="ms-auto text-[13px] text-muted">
                    Edit your resume text and the score updates.
                  </p>
                </div>
              </section>

              <Card
                title="Skills"
                aside={`${result.matchedKeywords.length} matched`}
              >
                <div className="space-y-5">
                  <KeywordGroup
                    label="Required, but missing"
                    items={result.missingCriticalKeywords}
                    tone="danger"
                    empty="Your resume mentions every required skill."
                  />
                  <KeywordGroup
                    label="Nice to have, but missing"
                    items={result.missingSecondaryKeywords}
                    tone="muted"
                    empty="No gaps here."
                  />
                  <KeywordGroup
                    label="Already on your resume"
                    items={result.matchedKeywords}
                    tone="success"
                    empty="None of the role’s skills were found yet."
                  />
                </div>
              </Card>

              {result.recommendations.length > 0 && (
                <Card title="What to change" id="fixes">
                  <ol className="divide-y divide-line border-t border-line">
                    {result.recommendations.map((rec) => {
                      const style = PRIORITY_STYLE[rec.priority];
                      return (
                        <li key={rec.title} className="py-3.5 last:pb-0">
                          <p
                            className={`text-[13px] font-medium ${style.className}`}
                          >
                            {style.label}
                          </p>
                          <p className="mt-0.5 text-[15px] font-medium text-ink">
                            {rec.title}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-muted">
                            {rec.action}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </Card>
              )}

              <Card
                title="Formatting checks"
                aside={`${result.checks.filter((c) => c.passed).length} of ${result.checks.length} pass`}
              >
                <ul className="divide-y divide-line border-t border-line">
                  {result.checks.map((chk) => (
                    <li
                      key={chk.id}
                      className="flex items-start gap-3 py-3 last:pb-0"
                    >
                      {chk.passed ? (
                        <CircleCheck
                          className="mt-0.5 size-[18px] shrink-0 text-success"
                          strokeWidth={1.75}
                          aria-label="Passed"
                        />
                      ) : (
                        <CircleAlert
                          className="mt-0.5 size-[18px] shrink-0 text-warning"
                          strokeWidth={1.75}
                          aria-label="Needs work"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[15px] font-medium text-ink">
                          {chk.label}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-muted">
                          {chk.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>

              {recommendedJobs.length > 0 && (
                <section className="no-print surface-card p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="text-base font-semibold text-ink">
                      Roles that fit this resume
                    </h3>
                    <Link
                      href="/jobs?sort=ats-match"
                      className="shrink-0 text-[13px] font-medium text-accent-text hover:underline"
                    >
                      See all, ranked
                    </Link>
                  </div>
                  <ul className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
                    {recommendedJobs.map(({ job, match }) => (
                      <li
                        key={job.id}
                        className="flex flex-col justify-between gap-3 bg-surface p-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <Link
                              href={`/jobs/${job.category}/${job.slug}`}
                              className="text-[15px] font-medium leading-snug text-ink transition-colors hover:text-accent-text"
                            >
                              {job.title}
                            </Link>
                            <MatchBadge score={match} />
                          </div>
                          <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[13px] text-muted">
                            <CompanyLogo
                              company={job.company}
                              size="sm"
                              className="me-1"
                            />
                            {job.company} · {job.city} ·{" "}
                            <span className="font-medium tabular-nums text-ink">
                              {formatSalary(job.salary)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setJdMode("portal-job");
                            setSelectedJobSlug(job.slug);
                            setLive(true);
                            runScan(resumeText, buildJobJdText(job));
                            playScan();
                            pushToast(`Now checking against ${job.title}`);
                            revealResults(true);
                          }}
                          className="press inline-flex h-9 w-fit items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-medium text-ink hover:border-[color-mix(in_oklch,var(--accent),transparent_55%)] hover:text-accent-text"
                        >
                          <ScanText
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Check against this role
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
