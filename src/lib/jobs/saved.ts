import type { JobListing } from "@/types/portal";

/** Most saved jobs one request may ask for; the browser splits a longer list. */
export const SAVED_BATCH = 200;

/** The ids in a request body, without repeats; null when the body isn't a list of ids we'd accept. */
export function readSavedIds(body: unknown): string[] | null {
  const ids = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(ids) || ids.length > SAVED_BATCH) return null;
  if (!ids.every((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 100)) return null;
  return [...new Set(ids)];
}

/** What the server said about each saved id: the job, or null when it's no longer on the site. */
export type SavedLookup = Record<string, JobListing | null>;

/** Splits saved ids, in saved order, into jobs to show, ids that are gone, and ids not looked up yet. */
export function splitSaved(ids: string[], known: SavedLookup) {
  const jobs: JobListing[] = [];
  const gone: string[] = [];
  const pending: string[] = [];
  for (const id of ids) {
    const job = known[id];
    if (job) jobs.push(job);
    else if (job === null) gone.push(id);
    else pending.push(id);
  }
  return { jobs, gone, pending };
}

/** Looks saved ids up on the server. Sent in the body, so what someone saved stays out of URLs and logs. */
export async function fetchSaved(ids: string[], signal: AbortSignal): Promise<SavedLookup> {
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += SAVED_BATCH) batches.push(ids.slice(i, i + SAVED_BATCH));
  const found = await Promise.all(
    batches.map(async (batch) => {
      const res = await fetch("/api/jobs/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: batch }),
        signal,
      });
      if (!res.ok) throw new Error(`Saved jobs: HTTP ${res.status}`);
      return (await res.json()) as JobListing[];
    }),
  );
  const byId = new Map(found.flat().map((job) => [job.id, job]));
  return Object.fromEntries(ids.map((id) => [id, byId.get(id) ?? null]));
}
