/**
 * Express Jobs MCP server: the Model Context Protocol over Streamable HTTP, stateless and read-only.
 * Any MCP client (Claude, ChatGPT, Cursor, VS Code, Claude Code...) can search listings, read a full
 * job description, score a resume against a role and read the 30-day hiring patterns.
 *
 * Kept dependency-free: the transport is plain JSON-RPC 2.0 answered with application/json, which
 * the Streamable HTTP transport allows for servers that never need to stream.
 */
import { ALL_JOBS, getJobById, getJobBySlug } from "@/data/jobs";
import { CATEGORIES, CATEGORY_MAP } from "@/data/categories";
import { EXPERIENCE_BANDS, INDIA_CITIES, WORK_MODES } from "@/data/india-locations";
import { buildJobJdText, filterJobs } from "@/lib/job-filters";
import { computeHiringPatterns } from "@/lib/hiring-patterns";
import { runAtsScan } from "@/lib/ats-engine";
import { buildInterviewPrep } from "@/lib/interview-prep";
import { formatExperienceRange, formatPostedAgo, formatSalary } from "@/lib/format";
import type { CategorySlug, JobFilterParams, JobListing } from "@/types/portal";
import { jobAgeDays } from "@/lib/job-meta";

export const SERVER_INFO = { name: "express-jobs", title: "Express Jobs", version: "1.0.0" } as const;
export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"] as const;
const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

const NOTICE_PERIODS = ["Immediate", "Up to 30 days", "60–90 days accepted"] as const;
const SORTS = { newest: "newest", salary: "ctc-desc", relevance: "relevance" } as const;
const MAX_RESUME_CHARS = 60_000;

const INSTRUCTIONS = `Express Jobs lists open roles in India with the salary (₹ LPA, CTC), notice terms and experience on every listing.
Use search_jobs to find roles, get_job for the full description, check_resume_fit to score a resume against a role before applying, hiring_patterns to see which tracks and cities are hiring in the last 30 days, and interview_prep when someone says they have an interview coming up (e.g. "I have a Bain interview").
Always share the listing URL so the user can apply.`;

// ---------- JSON-RPC types ----------

type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

const ERR = { parse: -32700, invalidRequest: -32600, methodNotFound: -32601, invalidParams: -32602 } as const;

class ToolInputError extends Error {}

// ---------- Tool definitions ----------

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const TOOLS = [
  {
    name: "search_jobs",
    title: "Search jobs",
    description:
      "Search open roles in India. Every result carries the salary range in ₹ LPA (CTC), notice terms, experience, city and a link to the listing. Filters are optional and combine.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match in title, company, skills or description, e.g. 'GenAI' or 'React Razorpay'." },
        track: { type: "string", enum: CATEGORIES.map((c) => c.slug), description: "Job track." },
        city: { type: "string", enum: INDIA_CITIES, description: "City, or 'Remote (India)' for remote roles." },
        work_mode: { type: "string", enum: WORK_MODES },
        experience: { type: "string", enum: EXPERIENCE_BANDS, description: "Experience band the role asks for." },
        notice_period: { type: "string", enum: NOTICE_PERIODS, description: "Notice the employer accepts." },
        posted_within_days: { type: "integer", enum: [1, 7, 30], description: "Only roles posted in the last N days." },
        sort: { type: "string", enum: Object.keys(SORTS), default: "relevance" },
        limit: { type: "integer", minimum: 1, maximum: 25, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: { title: "Search jobs", ...READ_ONLY },
  },
  {
    name: "get_job",
    title: "Get a job",
    description:
      "Full listing for one role: summary, responsibilities, requirements, skills, hiring process, salary, notice terms and the apply link. Pass the slug or id from search_jobs.",
    inputSchema: {
      type: "object",
      properties: { job: { type: "string", description: "Listing slug or id from search_jobs." } },
      required: ["job"],
      additionalProperties: false,
    },
    annotations: { title: "Get a job", ...READ_ONLY },
  },
  {
    name: "check_resume_fit",
    title: "Check resume fit",
    description:
      "Score a resume against a listing (or any pasted job description) the way an applicant tracking system reads it: an overall score out of 100, keyword match, formatting, impact and role fit, the missing skills and the fixes that matter most. The resume is scored in memory and not stored.",
    inputSchema: {
      type: "object",
      properties: {
        resume_text: { type: "string", description: "The resume as plain text." },
        job: { type: "string", description: "Listing slug or id to score against." },
        job_description: { type: "string", description: "Any job description text, if the role isn't on Express Jobs." },
      },
      required: ["resume_text"],
      additionalProperties: false,
    },
    annotations: { title: "Check resume fit", ...READ_ONLY },
  },
  {
    name: "hiring_patterns",
    title: "Hiring patterns",
    description:
      "What the last 30 days of listings say about hiring: postings per week, week-over-week change, which tracks are posting most this week, the busiest city and how many roles are open to freshers. Optionally narrow to one track.",
    inputSchema: {
      type: "object",
      properties: { track: { type: "string", enum: CATEGORIES.map((c) => c.slug) } },
      additionalProperties: false,
    },
    annotations: { title: "Hiring patterns", ...READ_ONLY },
  },
  {
    name: "interview_prep",
    title: "Interview prep",
    description:
      "Prep for an upcoming interview. Give a company (\"Bain\", \"Google\", \"Razorpay\"), a role, or a listing slug. If the company is hiring on Express Jobs, the rounds come from that listing's hiring process and the skill questions from its requirements; otherwise the rounds follow the usual shape for that kind of employer and role. Returns each round, what it tests, practice questions, skills to brush up and any open roles at the company. The questions are practice questions for the kind of round, not questions reported from real interviews: say so when you share them.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Company name, e.g. \"Bain\" or \"Goldman Sachs\"." },
        role: { type: "string", description: "The role, e.g. \"product manager\" or \"backend engineer\"." },
        job: { type: "string", description: "A listing slug from search_jobs, for prep tied to one role." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Interview prep", ...READ_ONLY },
  },
] as const;

// ---------- Tool handlers ----------

type Args = Record<string, unknown>;

function optionalEnum<T extends string | number>(args: Args, key: string, allowed: readonly T[]): T | undefined {
  const value = args[key];
  if (value === undefined || value === null || value === "") return undefined;
  if (!allowed.includes(value as T)) {
    throw new ToolInputError(`"${key}" must be one of: ${allowed.join(", ")}.`);
  }
  return value as T;
}

function optionalString(args: Args, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new ToolInputError(`"${key}" must be a string.`);
  return value.trim() || undefined;
}

function findJob(ref: string): JobListing {
  const job = getJobBySlug(ref) ?? getJobById(ref);
  if (!job) throw new ToolInputError(`No listing matches "${ref}". Use search_jobs to get a slug.`);
  return job;
}

function jobSummary(job: JobListing, origin: string) {
  return {
    id: job.id,
    slug: job.slug,
    title: job.title,
    company: job.company,
    company_stage: job.companyStage,
    track: CATEGORY_MAP[job.category].name,
    city: job.city,
    work_mode: job.workMode,
    experience: formatExperienceRange(job.minYears, job.maxYears),
    salary: formatSalary(job.salary),
    salary_lpa: job.salary
      ? { min: job.salary.minLpa, max: job.salary.maxLpa, source: job.salary.label }
      : null,
    pay_structure: job.salary?.structure ?? null,
    notice_period: job.notice?.policy ?? "not stated",
    posted: formatPostedAgo(jobAgeDays(job)),
    url: `${origin}/jobs/${job.category}/${job.slug}`,
  };
}

const summaryLine = (j: ReturnType<typeof jobSummary>) =>
  `- ${j.title} at ${j.company} · ${j.salary} · ${j.city}${j.work_mode === "Remote" ? "" : ` (${j.work_mode})`} · ${j.experience} · notice: ${j.notice_period} · ${j.posted}\n  slug: ${j.slug} · ${j.url}`;

interface ToolResult {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

function result(text: string, structured: Record<string, unknown>): ToolResult {
  return { content: [{ type: "text", text }], structuredContent: structured };
}

const TOOL_HANDLERS: Record<string, (args: Args, origin: string) => ToolResult> = {
  search_jobs(args, origin) {
    const posted = optionalEnum(args, "posted_within_days", [1, 7, 30] as const);
    const sortKey = optionalEnum(args, "sort", Object.keys(SORTS) as (keyof typeof SORTS)[]) ?? "relevance";
    const rawLimit = args.limit ?? 10;
    if (typeof rawLimit !== "number" || !Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 25) {
      throw new ToolInputError(`"limit" must be a whole number from 1 to 25.`);
    }
    const params: JobFilterParams = {
      q: optionalString(args, "query"),
      category: optionalEnum(args, "track", CATEGORIES.map((c) => c.slug)),
      city: optionalEnum(args, "city", INDIA_CITIES),
      workMode: optionalEnum(args, "work_mode", WORK_MODES),
      experience: optionalEnum(args, "experience", EXPERIENCE_BANDS),
      noticePeriod: optionalEnum(args, "notice_period", NOTICE_PERIODS),
      postedWithin: posted ? (String(posted) as JobFilterParams["postedWithin"]) : undefined,
      sort: SORTS[sortKey],
    };
    const matches = filterJobs(ALL_JOBS, params);
    const jobs = matches.slice(0, rawLimit).map((j) => jobSummary(j, origin));
    const text =
      matches.length === 0
        ? "No open roles match. Try fewer filters or a broader query."
        : `${matches.length} matching role${matches.length === 1 ? "" : "s"}${matches.length > jobs.length ? `, showing ${jobs.length}` : ""}:\n${jobs.map(summaryLine).join("\n")}`;
    return result(text, { total: matches.length, jobs });
  },

  get_job(args, origin) {
    const ref = optionalString(args, "job");
    if (!ref) throw new ToolInputError(`"job" is required.`);
    const job = findJob(ref);
    const summary = jobSummary(job, origin);
    const detail = {
      ...summary,
      summary: job.summary,
      responsibilities: job.responsibilities,
      requirements: job.requirements,
      preferred_skills: job.preferredSkills,
      skills: job.skills,
      hiring_process: job.hiringProcess,
      apply_url: job.applyUrl,
    };
    const text = `${summaryLine(summary)}\n\n${buildJobJdText(job)}\n\nHiring process: ${job.hiringProcess.join(" → ")}\nApply: ${job.applyUrl}`;
    return result(text, detail);
  },

  check_resume_fit(args, origin) {
    const resume = optionalString(args, "resume_text");
    if (!resume) throw new ToolInputError(`"resume_text" is required.`);
    if (resume.length > MAX_RESUME_CHARS) throw new ToolInputError(`"resume_text" is too long (max ${MAX_RESUME_CHARS} characters).`);
    const ref = optionalString(args, "job");
    const pasted = optionalString(args, "job_description");
    if (!ref && !pasted) throw new ToolInputError(`Pass "job" (a listing slug) or "job_description".`);
    const job = ref ? findJob(ref) : null;
    const scan = runAtsScan(resume, job ? buildJobJdText(job) : (pasted as string));
    const p = scan.pillars;
    const failing = scan.checks.filter((c) => !c.passed).map((c) => c.label);
    const structured = {
      job: job ? jobSummary(job, origin) : null,
      score: scan.overallScore,
      verdict: scan.verdict,
      pillars: {
        keywords: `${p.keywordMatch.score}/${p.keywordMatch.max}`,
        formatting: `${p.formatting.score}/${p.formatting.max}`,
        impact: `${p.impactQuality.score}/${p.impactQuality.max}`,
        role_fit: `${p.roleAlignment.score}/${p.roleAlignment.max}`,
      },
      missing_critical_skills: scan.missingCriticalKeywords,
      missing_nice_to_have: scan.missingSecondaryKeywords,
      matched_skills: scan.matchedKeywords,
      failing_checks: failing,
      top_fixes: scan.recommendations.slice(0, 5),
      full_check_url: job ? `${origin}/ats-scanner?job=${job.slug}` : `${origin}/ats-scanner`,
    };
    const lines = [
      `Score: ${scan.overallScore}/100 (${scan.verdict})${job ? ` for ${job.title} at ${job.company}` : ""}.`,
      `Keywords ${structured.pillars.keywords} · Formatting ${structured.pillars.formatting} · Impact ${structured.pillars.impact} · Role fit ${structured.pillars.role_fit}`,
      scan.missingCriticalKeywords.length ? `Missing must-have skills: ${scan.missingCriticalKeywords.join(", ")}.` : "No must-have skills missing.",
      scan.missingSecondaryKeywords.length ? `Missing nice-to-haves: ${scan.missingSecondaryKeywords.join(", ")}.` : "",
      failing.length ? `Checks to fix: ${failing.join("; ")}.` : "All formatting checks pass.",
      ...scan.recommendations.slice(0, 5).map((r) => `- [${r.priority}] ${r.title}: ${r.action}`),
      `Full report: ${structured.full_check_url}`,
    ].filter(Boolean);
    return result(lines.join("\n"), structured);
  },

  hiring_patterns(args) {
    const track = optionalEnum(args, "track", CATEGORIES.map((c) => c.slug)) as CategorySlug | undefined;
    const p = computeHiringPatterns(ALL_JOBS, track);
    const scope = track ? CATEGORY_MAP[track].name : "all tracks";
    const change =
      p.weekOverWeekPct === null ? "" : ` (${p.weekOverWeekPct >= 0 ? "+" : ""}${p.weekOverWeekPct}% on last week)`;
    const text = [
      `Last ${p.windowDays} days, ${scope}: ${p.total} roles at ${p.companies} companies.`,
      `Per week, oldest first: ${p.weeks.map((w) => `${w.label} ${w.count}`).join(", ")}${change}.`,
      track ? "" : `Posting most this week: ${p.tracks.slice(0, 3).map((t) => `${t.name} ${t.thisWeek}`).join(", ")}.`,
      `Busiest city: ${p.topCity.city} with ${p.topCity.count} roles (${p.topCity.sharePct}%).`,
      `Open to freshers: ${p.fresherCount} of ${p.total}.`,
    ]
      .filter(Boolean)
      .join("\n");
    return result(text, { scope, ...p });
  },

  interview_prep(args, origin) {
    const company = optionalString(args, "company");
    const role = optionalString(args, "role");
    const ref = optionalString(args, "job");
    if (!company && !role && !ref) throw new ToolInputError(`Pass "company", "role" or "job".`);
    const prep = buildInterviewPrep({ company, role, job: ref ? findJob(ref) : undefined });
    const open = prep.openRoles.slice(0, 5).map((j) => jobSummary(j, origin));
    const heading = [prep.company, prep.role].filter(Boolean).join(", ");
    const lines = [
      `Interview prep${heading ? `: ${heading}` : ""}.`,
      prep.basisNote,
      "",
      ...prep.rounds.flatMap((r, i) => [
        `${i + 1}. ${r.name}: ${r.tests}`,
        ...r.practice.map((q) => `   - ${q}`),
      ]),
      prep.skills.length ? "\nSkills to brush up, from the listing:" : "",
      ...prep.skills.map((s) => `- ${s.skill}: ${s.question}`),
      open.length ? `\nOpen roles at ${prep.company}:` : "",
      ...open.map(summaryLine),
      "",
      "These are practice questions for each kind of round, not questions reported from real interviews.",
      prep.job ? `Before applying, score your resume: check_resume_fit with job "${prep.job.slug}".` : "",
    ].filter((l) => l !== "");
    return result(lines.join("\n"), {
      company: prep.company,
      role: prep.role,
      basis: prep.basis,
      basis_note: prep.basisNote,
      rounds: prep.rounds,
      skills: prep.skills,
      open_roles: open,
      note: "Practice questions for each kind of round, not questions reported from real interviews.",
    });
  },
};

// ---------- Dispatch ----------

function rpcError(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

/** Handles one JSON-RPC message. Returns null for notifications, which get no response. */
export function handleMcpMessage(message: unknown, origin: string): JsonRpcResponse | null {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return rpcError(null, ERR.invalidRequest, "Invalid request");
  }
  const msg = message as Partial<JsonRpcRequest> & { result?: unknown; error?: unknown };
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;

  // Responses from the client (to requests we never send) and notifications need no answer.
  if (typeof msg.method !== "string") {
    return isNotification || "result" in msg || "error" in msg ? null : rpcError(id, ERR.invalidRequest, "Invalid request");
  }
  if (msg.jsonrpc !== "2.0") return isNotification ? null : rpcError(id, ERR.invalidRequest, "jsonrpc must be \"2.0\"");
  if (isNotification) return null;

  const params = (msg.params ?? {}) as Record<string, unknown>;

  switch (msg.method) {
    case "initialize": {
      const requested = params.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested as (typeof SUPPORTED_PROTOCOL_VERSIONS)[number])
        ? requested
        : LATEST_PROTOCOL_VERSION;
      return {
        jsonrpc: "2.0",
        id,
        result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    case "tools/call": {
      const name = params.name;
      const handler = typeof name === "string" ? TOOL_HANDLERS[name] : undefined;
      if (!handler) return rpcError(id, ERR.invalidParams, `Unknown tool: ${String(name)}`);
      const args = params.arguments ?? {};
      if (typeof args !== "object" || Array.isArray(args)) return rpcError(id, ERR.invalidParams, "arguments must be an object");
      try {
        return { jsonrpc: "2.0", id, result: handler(args as Args, origin) };
      } catch (err) {
        // Bad input is reported inside the result, so the model can read it and correct the call.
        const text = err instanceof ToolInputError ? err.message : "Something went wrong running this tool.";
        const res: ToolResult = { content: [{ type: "text", text }], isError: true };
        return { jsonrpc: "2.0", id, result: res };
      }
    }
    default:
      return rpcError(id, ERR.methodNotFound, `Method not found: ${msg.method}`);
  }
}

export { ERR as JSON_RPC_ERRORS };
