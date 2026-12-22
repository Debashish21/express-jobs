import { CATEGORIES, CATEGORY_MAP, OTHER_CATEGORY } from "@/data/categories";
import type { CategorySlug } from "@/types/portal";

/**
 * The AI track step (S0.5): Gemini decides the track for jobs our rules couldn't (see `needsAi`).
 * Free tier, so it is built to be stingy and to fail soft: batches of jobs per request, a per-minute
 * limit per model, a cap per run, and any error just leaves the jobs for the next run. When a model is
 * busy it switches to the next one in `fallbackModels` (each model has its own free-tier limits).
 */

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
/**
 * Used when the main model is busy. Scored 2026-12-22 on all six labelled sets (rules + AI): level
 * with the main model, and 90.0% vs 86.3% on fresh-80b, the one set neither had been tuned on.
 */
export const DEFAULT_FALLBACK_MODEL = "gemini-3.1-flash-lite";
const API = "https://generativelanguage.googleapis.com/v1beta";

/** One job as the AI sees it: public posting text only, never user data. */
export interface TrackInput {
  id: string;
  title: string;
  company: string;
  departments: string[];
  /** The role part of the description (no company blurb), clipped. */
  text: string;
}

export interface TrackAnswer {
  category: CategorySlug;
  subRole: string;
}

export interface ClassifyResult {
  answers: Map<string, TrackAnswer>;
  requests: number;
  /** Why it stopped early, if it did. Unanswered jobs stay pending for the next run. */
  stopped: string | null;
}

export interface GeminiOptions {
  apiKey: string;
  model?: string;
  /** Tried in order when the models before it are busy or over their limit. */
  fallbackModels?: string[];
  /** Jobs per request. */
  batchSize?: number;
  /**
   * Most requests started in any 60 seconds, per model. The free tier allows 15 for the flash-lite
   * models; 14 leaves one spare.
   */
  requestsPerMinute?: number;
  /** Most requests in one run. The free tier allows 500 a day for the whole project. */
  maxRequests?: number;
  /** Characters of description per job. */
  maxTextChars?: number;
  /** Per request. Bigger models think longer. */
  timeoutMs?: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  log?: (line: string) => void;
}

const ALL = [...CATEGORIES, OTHER_CATEGORY];
const SLUGS = ALL.map((c) => c.slug);

/** Waits when every model failed: a busy model ("high demand") gives no hint of how long to wait. */
const RETRY_WAITS_MS = [30_000, 60_000, 120_000];
/** Longest we honour a "retry in N s" from Google before treating the model as out for this run. */
const MAX_RETRY_DELAY_MS = 120_000;
const WINDOW_MS = 60_000;

const sleepFor = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function trackPrompt(jobs: TrackInput[], maxTextChars = 1200): string {
  const tracks = ALL.map((c) => `- ${c.slug}: ${c.name}. ${c.description} Sub-roles: ${c.subRoles.join("; ")}.`).join("\n");
  const list = jobs
    .map((j, i) => {
      const dept = j.departments.length ? `\nDepartment: ${j.departments.join(" / ")}` : "";
      const text = j.text.replace(/\s+/g, " ").trim().slice(0, maxTextChars);
      return `### Job ${i + 1}\nTitle: ${j.title}\nCompany: ${j.company}${dept}\nDescription: ${text}`;
    })
    .join("\n\n");
  return `You sort job postings from Indian company careers pages into career tracks for a job site.

Tracks:
${tracks}

How to decide (our labelling guide):
- Go by the actual day-to-day work in the description, not by words in the company name or blurb.
- software-cloud-security: software engineering in any industry (including automotive and embedded software such as BSW, AUTOSAR, ECU and firmware), QA and testing, SRE and DevOps, security, IT and enterprise systems, solutions architects, technical support and implementation.
- ai-ml-data: data engineering, analytics and BI, machine learning, AI. Engineers whose main job is building LLM, AI agent or ML systems are ai-ml-data; software engineers for whom AI is one feature of the product are software-cloud-security. Working at an AI company, or using AI tools at work, does not make a job ai-ml-data.
- product-design: product managers and designers.
- marketing-sales-growth: sales, account management, business development, marketing and content.
- consulting-ops-hr: consulting, business analysts, purchasing, supply chain and operations, HR and recruiting, program and project managers.
- finance-banking: accounting, finance, risk, compliance, KYC, credit and collections.
- other: hardware, electronics, mechanical, plant and manufacturing, quality, legal, and jobs that fit no track. Systems, validation (V&V, HIL), calibration and test engineering for vehicles, machines or electronics is other, unless the role is clearly software (SW, BSW, AUTOSAR, embedded software, software test automation).
- A word like "operations", "consultant" or "manager" in a title doesn't decide it; the field of the work does. A consultant who implements a software product is software.
- Pick the sub-role from that track's list; if none fits, use the first one.

Answer with one entry per job. "id" is the job's number only, e.g. "3" for Job 3.

${list}`;
}

const RESPONSE_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      category: { type: "string", enum: SLUGS },
      subRole: { type: "string" },
    },
    required: ["id", "category", "subRole"],
  },
};

/** Reads the model's JSON reply. Bad entries are dropped; a sub-role outside the track's list becomes its first. */
export function parseTrackAnswers(text: string, jobs: TrackInput[]): Map<string, TrackAnswer> {
  const answers = new Map<string, TrackAnswer>();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return answers;
  }
  if (!Array.isArray(parsed)) return answers;
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const { id, category, subRole } = entry as Record<string, unknown>;
    // "3" or "Job 3": the model sometimes echoes the heading.
    const n = Number(String(id ?? "").match(/\d+/)?.[0]);
    const job = Number.isInteger(n) ? jobs[n - 1] : undefined;
    if (!job || typeof category !== "string" || !(category in CATEGORY_MAP)) continue;
    const def = CATEGORY_MAP[category as CategorySlug];
    const sub = typeof subRole === "string" && def.subRoles.includes(subRole) ? subRole : def.subRoles[0];
    answers.set(job.id, { category: category as CategorySlug, subRole: sub });
  }
  return answers;
}

function headers(apiKey: string) {
  return { "content-type": "application/json", "x-goog-api-key": apiKey };
}

function errorText(status: number, body: string): string {
  try {
    const message = (JSON.parse(body) as { error?: { message?: string } }).error?.message;
    if (message) return `HTTP ${status}: ${message.slice(0, 300)}`;
  } catch {
    // not JSON
  }
  return `HTTP ${status}`;
}

/**
 * Checks the model still exists for this key. Google renames and retires models often, so the
 * run says so plainly instead of failing every request.
 */
export async function checkModel(opts: Pick<GeminiOptions, "apiKey" | "model" | "fetch">): Promise<void> {
  const model = opts.model ?? DEFAULT_MODEL;
  const doFetch = opts.fetch ?? fetch;
  const res = await doFetch(`${API}/models/${encodeURIComponent(model)}`, {
    headers: headers(opts.apiKey),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 404) {
    throw new Error(`Gemini model "${model}" not found. Pick a current one in AI Studio and set GEMINI_MODEL.`);
  }
  if (!res.ok) throw new Error(`Checking Gemini model "${model}": ${errorText(res.status, await res.text().catch(() => ""))}`);
  const info = (await res.json()) as { supportedGenerationMethods?: string[] };
  if (info.supportedGenerationMethods && !info.supportedGenerationMethods.includes("generateContent")) {
    throw new Error(`Gemini model "${model}" doesn't support generateContent. Set GEMINI_MODEL to a text model.`);
  }
}

type Attempt =
  | { ok: true; text: string }
  | { ok: false; retry: boolean; error: string; status: number; retryAfterMs: number | null };

/**
 * How long Google asks us to wait, from a Retry-After header or the RetryInfo detail of a 429
 * ({"@type": ".../google.rpc.RetryInfo", "retryDelay": "37s"}).
 */
export function retryAfterMs(res: Pick<Response, "headers">, body: string): number | null {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  try {
    const details = (JSON.parse(body) as { error?: { details?: Array<{ "@type"?: string; retryDelay?: string }> } }).error?.details ?? [];
    const delay = details.find((d) => d["@type"]?.endsWith("RetryInfo"))?.retryDelay;
    const seconds = delay ? Number.parseFloat(delay) : NaN;
    if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1000);
  } catch {
    // not JSON
  }
  return null;
}

async function requestBatch(jobs: TrackInput[], model: string, opts: GeminiOptions): Promise<Attempt> {
  const doFetch = opts.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: headers(opts.apiKey),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: trackPrompt(jobs, opts.maxTextChars) }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
    });
  } catch (err) {
    return { ok: false, retry: true, status: 0, retryAfterMs: null, error: `request failed (${err instanceof Error ? err.message : err})` };
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return {
      ok: false,
      retry: res.status === 429 || res.status >= 500,
      status: res.status,
      retryAfterMs: res.status === 429 ? retryAfterMs(res, body) : null,
      error: errorText(res.status, body),
    };
  }
  const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
  const text = (data.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  return { ok: true, text };
}

/**
 * At most `limit` request starts in any 60 seconds. Waits only when the window is full, so requests
 * that take a while to answer don't add a pause on top.
 */
export function minuteWindow(limit: number, now: () => number, sleep: (ms: number) => Promise<void>) {
  const starts: number[] = [];
  return async function take(): Promise<void> {
    for (;;) {
      const t = now();
      while (starts.length && starts[0] <= t - WINDOW_MS) starts.shift();
      if (starts.length < limit) {
        starts.push(t);
        return;
      }
      await sleep(starts[0] + WINDOW_MS - t);
    }
  };
}

/** Classifies jobs in batches. Never throws: problems end the run early and are reported in `stopped`. */
export async function classifyTracks(jobs: TrackInput[], opts: GeminiOptions): Promise<ClassifyResult> {
  const { batchSize = 20, requestsPerMinute = 14, maxRequests = 100, log = () => {} } = opts;
  const sleep = opts.sleep ?? sleepFor;
  const now = opts.now ?? Date.now;
  const models = [...new Set([opts.model ?? DEFAULT_MODEL, ...(opts.fallbackModels ?? [])])];
  const windows = new Map(models.map((m) => [m, minuteWindow(requestsPerMinute, now, sleep)]));
  /** A model that asked us to wait isn't tried again before this time. */
  const restUntil = new Map<string, number>();
  const answers = new Map<string, TrackAnswer>();
  const byModel = new Map<string, number>();
  let requests = 0;
  // Stay with whichever model last worked; move on only when it fails.
  let current = 0;

  const done = (stopped: string | null): ClassifyResult => {
    if (models.length > 1) log(`Gemini answers by model: ${[...byModel].map(([m, n]) => `${m} ${n}`).join(", ") || "none"}`);
    return { answers, requests, stopped };
  };

  /** One pass over the models, starting with the current one. Returns the reply, or the failures. */
  async function tryModels(batch: TrackInput[]): Promise<{ text: string } | { failures: Array<Attempt & { ok: false }> }> {
    const failures: Array<Attempt & { ok: false }> = [];
    for (let k = 0; k < models.length; k += 1) {
      const i = (current + k) % models.length;
      const model = models[i];
      if ((restUntil.get(model) ?? 0) > now()) continue;
      if (requests >= maxRequests) break;
      await windows.get(model)!();
      requests += 1;
      const attempt = await requestBatch(batch, model, opts);
      if (attempt.ok) {
        current = i;
        byModel.set(model, (byModel.get(model) ?? 0) + 1);
        return { text: attempt.text };
      }
      failures.push(attempt);
      if (!attempt.retry) return { failures };
      if (attempt.retryAfterMs !== null) restUntil.set(model, now() + Math.min(attempt.retryAfterMs, MAX_RETRY_DELAY_MS));
      if (k < models.length - 1) log(`Gemini ${model}: ${attempt.error}; trying the next model`);
    }
    return { failures };
  }

  for (let i = 0; i < jobs.length; i += batchSize) {
    if (requests >= maxRequests) return done(`reached the cap of ${maxRequests} requests for one run`);
    const batch = jobs.slice(i, i + batchSize);
    let result = await tryModels(batch);
    // Every model failed. A rate limit says how long to wait; a busy model ("high demand" is common on
    // the free tier) doesn't, so wait longer each time. Still failing means a bad day; the next run retries.
    for (const backoff of RETRY_WAITS_MS) {
      if ("text" in result) break;
      const last = result.failures.at(-1);
      if ((last && !last.retry) || requests >= maxRequests) break;
      const rested = Math.min(...models.map((m) => restUntil.get(m) ?? 0)) - now();
      const wait = rested > 0 ? rested : backoff;
      log(`Gemini: ${last?.error ?? "every model is resting"}; retrying in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      result = await tryModels(batch);
    }
    if (!("text" in result)) {
      const last = result.failures.at(-1);
      return done(last ? `Gemini ${last.error}` : `reached the cap of ${maxRequests} requests for one run`);
    }
    const got = parseTrackAnswers(result.text, batch);
    if (got.size < batch.length) log(`Gemini: answered ${got.size} of ${batch.length} jobs in one batch; the rest wait for the next run`);
    for (const [id, answer] of got) answers.set(id, answer);
  }
  return done(null);
}
