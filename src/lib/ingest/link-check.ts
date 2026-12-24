/**
 * The daily link check (S0.6): open a random sample of the jobs we list the way a visitor would, and
 * count how many are dead. It measures, it doesn't close anything: the daily board read decides what's
 * open. A dead link here means the board still lists a job whose page is gone, worth a look.
 */

import { workdayUrls } from "@/lib/ingest/connectors/workday";

export type LinkOutcome = "live" | "dead" | "unsure";

export interface LinkCheckJob {
  id: string;
  sourceSystem: string;
  boardId: string;
  sourceJobId: string;
  applyUrl: string;
  sourceUrl: string;
}

export interface LinkCheckResult {
  jobId: string;
  sourceSystem: string;
  url: string;
  outcome: LinkOutcome;
  httpStatus: number | null;
  reason: string;
}

export interface FetchedPage {
  status: number;
  /** Where the request ended up after redirects. */
  finalUrl: string;
  body: string;
}

/**
 * The link a visitor reaches the job through. SmartRecruiters' apply link (`?oga=true`) refuses
 * automated requests whether or not the job is open, so we open its job page, which says
 * "This job has expired" once it closes.
 */
export function linkToCheck(job: LinkCheckJob): string {
  return job.sourceSystem === "smartrecruiters" ? job.sourceUrl : job.applyUrl;
}

/**
 * A Workday page loads the same whether or not the job is open, so ask the call the page makes for the
 * job itself: 404 once it's gone.
 */
function workdayRecord(job: LinkCheckJob): string {
  const { api, page } = workdayUrls(job.boardId);
  return job.sourceUrl.replace(page, api);
}

/** Live, dead or unsure, from what the page returned. Pure, so each source's quirks are tested. */
export function classifyPage(job: LinkCheckJob, url: string, page: FetchedPage): Omit<LinkCheckResult, "jobId" | "sourceSystem" | "url"> {
  const { status, finalUrl } = page;
  const at = { httpStatus: status };
  if (status === 404 || status === 410) return { ...at, outcome: "dead", reason: `Not found (${status})` };
  if (status === 401 || status === 403 || status === 429) return { ...at, outcome: "unsure", reason: `Blocked (${status})` };
  if (status >= 500) return { ...at, outcome: "unsure", reason: `Server error (${status})` };
  if (status < 200 || status >= 300) return { ...at, outcome: "unsure", reason: `Unexpected status ${status}` };

  // Greenhouse sends a closed job back to the company's board with ?error=true.
  if (/[?&]error=true\b/.test(finalUrl)) return { ...at, outcome: "dead", reason: "Sent back to the jobs list" };
  // Company sites send a closed job to their list of openings: the job's id is gone from the address.
  if (finalUrl !== url && url.includes(job.sourceJobId) && !finalUrl.includes(job.sourceJobId)) {
    return { ...at, outcome: "dead", reason: "Redirected to the jobs list" };
  }
  if (job.sourceSystem === "smartrecruiters" && /this job has expired/i.test(page.body)) {
    return { ...at, outcome: "dead", reason: "Page says the job has expired" };
  }
  if (job.sourceSystem === "keka" && /job posting is not available anymore/i.test(page.body)) {
    return { ...at, outcome: "dead", reason: "Page says the job is no longer available" };
  }
  return { ...at, outcome: "live", reason: "" };
}

const GREENHOUSE_HOSTS = /(^|\.)greenhouse\.io$/;

/**
 * Check one job's link. Many Greenhouse companies show jobs on their own site, and some of those pages
 * load the same whether or not the job exists (Okta), and some refuse automated requests (Coinbase). In
 * both cases Greenhouse's own record of the job settles whether it's gone.
 */
export async function checkLink(
  job: LinkCheckJob,
  fetchPage: (url: string) => Promise<FetchedPage>,
): Promise<LinkCheckResult> {
  const url = job.sourceSystem === "workday" ? workdayRecord(job) : linkToCheck(job);
  const base = { jobId: job.id, sourceSystem: job.sourceSystem, url };
  let page: FetchedPage;
  try {
    page = await fetchPage(url);
  } catch (err) {
    const timedOut = err instanceof Error && /timeout|aborted/i.test(err.message);
    return { ...base, outcome: "unsure", httpStatus: null, reason: timedOut ? "Timed out" : "Request failed" };
  }
  const result = classifyPage(job, url, page);
  const ownSite = !GREENHOUSE_HOSTS.test(new URL(page.finalUrl).host);
  const askGreenhouse = result.outcome === "live" ? ownSite : result.outcome === "unsure" && result.httpStatus !== null;
  if (job.sourceSystem === "greenhouse" && askGreenhouse) {
    const api = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(job.boardId)}/jobs/${encodeURIComponent(job.sourceJobId)}`;
    try {
      const record = await fetchPage(api);
      if (record.status === 404) {
        return { ...base, outcome: "dead", httpStatus: page.status, reason: "Company page loads, but Greenhouse no longer has the job" };
      }
    } catch {
      // The page loaded; keep that answer.
    }
  }
  return { ...base, ...result };
}

/** `n` jobs picked at random without repeats. */
export function pickSample<T>(items: readonly T[], n: number, random: () => number = Math.random): T[] {
  const pool = items.slice();
  const count = Math.min(n, pool.length);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** Dead links as a share of the links we could tell about (unsure ones left out), 0–100. */
export function deadLinkRate(results: readonly LinkCheckResult[]): number | null {
  const known = results.filter((r) => r.outcome !== "unsure");
  if (known.length === 0) return null;
  return (100 * known.filter((r) => r.outcome === "dead").length) / known.length;
}
