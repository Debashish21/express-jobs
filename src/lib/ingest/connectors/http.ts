import type { ConnectorContext, RawJob } from "@/lib/ingest/types";

/** Fetch JSON through the polite fetch, with an error message that says which board failed and why. */
export async function getJson<T>(ctx: ConnectorContext, url: string, what: string): Promise<T> {
  let res: Response;
  try {
    res = await ctx.fetch(url);
  } catch (err) {
    throw new Error(`${what}: request failed (${err instanceof Error ? err.message : String(err)})`);
  }
  if (res.status === 404) throw new Error(`${what}: board not found (404)`);
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error(`${what}: response was not JSON`);
  }
}

export type Sleep = (ms: number) => Promise<void>;
const RETRY_WAIT_MS = 15_000;
const wait: Sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * JSON from a careers page's own calls, POSTed when there's a `body`. One retry after a pause when the
 * site says "too many requests"; anything else that fails is an error.
 */
export async function askJson<T>(ctx: ConnectorContext, url: string, what: string, { body, sleep = wait }: { body?: unknown; sleep?: Sleep } = {}): Promise<T> {
  const init: RequestInit | undefined = body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined;
  for (let attempt = 0; ; attempt += 1) {
    let res: Response;
    try {
      res = await ctx.fetch(url, init);
    } catch (err) {
      throw new Error(`${what}: request failed (${err instanceof Error ? err.message : String(err)})`);
    }
    if (res.status === 429 && attempt === 0) {
      const asked = Number(res.headers.get("retry-after")) * 1000;
      await sleep(Math.min(asked > 0 ? asked : RETRY_WAIT_MS, 60_000));
      continue;
    }
    if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error(`${what}: response was not JSON`);
    }
  }
}

/** For a board whose list loaded while some job pages didn't: "Partly read: 3 of 20 job pages failed (…: HTTP 403)". */
export function notePartlyRead(ctx: ConnectorContext, failed: number, asked: number, lastError: unknown): void {
  if (failed === 0) return;
  ctx.note?.(`Partly read: ${failed} of ${asked} job pages failed (last: ${lastError instanceof Error ? lastError.message : String(lastError)})`);
}

/** ISO timestamp from a date string or epoch milliseconds; null when missing or unreadable. */
export function toIso(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const ms = typeof value === "number" ? value : Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/**
 * Do two timestamps name the same moment? Compare times, not text: the database hands dates back as
 * "2026-04-29T06:07:19.629+00:00" while sources send "2026-04-29T06:07:19.629Z".
 */
export function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  const x = Date.parse(a);
  return !Number.isNaN(x) && x === Date.parse(b);
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0",
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", hellip: "…",
};

/** Undo HTML entity escaping (Greenhouse sends its HTML escaped). */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Non-empty, trimmed, de-duplicated strings, optionally leaving out one value (e.g. the main location). */
export function cleanList(values: Array<string | null | undefined>, except?: string): string[] | undefined {
  const seen = new Set<string>(except ? [except.trim().toLowerCase()] : []);
  const out: string[] = [];
  for (const v of values) {
    const t = v?.trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out.length ? out : undefined;
}

/** Drop undefined optional fields so raw jobs compare cleanly in tests and logs. */
export function compact(job: RawJob): RawJob {
  return Object.fromEntries(Object.entries(job).filter(([, v]) => v !== undefined)) as unknown as RawJob;
}

const DAY_MS = 86_400_000;

/**
 * Whether a saved job is due for its weekly refresh today. Each job gets a fixed weekday from its id,
 * so about a seventh of a board is fetched again each day and every saved copy is at most a week old.
 */
export function dueForRefresh(sourceJobId: string, today: Date, everyDays = 7): boolean {
  let h = 0;
  for (const ch of sourceJobId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % everyDays === Math.floor(today.getTime() / DAY_MS) % everyDays;
}
