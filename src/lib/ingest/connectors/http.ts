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

/** ISO timestamp from a date string or epoch milliseconds; null when missing or unreadable. */
export function toIso(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const ms = typeof value === "number" ? value : Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Undo HTML entity escaping (Greenhouse sends its HTML escaped). */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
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
