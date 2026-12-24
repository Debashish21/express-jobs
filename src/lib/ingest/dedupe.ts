import { htmlToText } from "@/lib/ingest/normalise/text";

/** What deduplication reads about an open job. */
export interface DedupeJob {
  id: string;
  companyId: string;
  title: string;
  rawLocation: string | null;
  minYears: number | null;
  maxYears: number | null;
  postedAt: string | null;
  firstSeenAt: string;
  descriptionHtml: string | null;
  /** The main listing this job points at now, if any. */
  duplicateOf: string | null;
}

/** A job whose pointer needs to change. */
export interface DuplicateUpdate {
  id: string;
  duplicateOf: string | null;
}

export interface DedupeStore {
  listForDedupe(): Promise<DedupeJob[]>;
  saveDuplicates(updates: DuplicateUpdate[]): Promise<void>;
}

/** Two listings are one job when at least this share of their wording is the same. */
const SAME_TEXT = 0.9;
/** Wording found in over this share of a company's listings is its boilerplate, not the job. */
const BOILERPLATE_SHARE = 0.3;
const BOILERPLATE_MIN_LISTINGS = 8;
/** With fewer three-word runs than this left, the job's own text is too thin to compare. */
const ENOUGH_TEXT = 20;

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu, " ").trim();

/** Every run of three words in a text. */
function runs(text: string): Set<string> {
  const w = words(text).split(" ");
  const out = new Set<string>();
  for (let i = 0; i + 2 < w.length; i += 1) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const x of a) if (b.has(x)) shared += 1;
  const all = a.size + b.size - shared;
  return all === 0 ? 0 : shared / all;
}

/** Every number of years a listing names ("10 to 15 years", "8-13 yrs"), as written, for comparing copies. */
function yearsNamed(text: string): string {
  const found = text.matchAll(/(\d{1,2})\s*(?:\+|-|–|—|to)*\s*(\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b/gi);
  return [...new Set([...found].map((m) => `${m[1]}-${m[2] ?? ""}`))].sort().join(",");
}

const startedAt = (j: DedupeJob) => Date.parse(j.postedAt ?? j.firstSeenAt);
const newestFirst = (a: DedupeJob, b: DedupeJob) => startedAt(b) - startedAt(a) || (a.id < b.id ? -1 : 1);

/**
 * Finds listings that are the same job put up more than once: same company, title, exact location and
 * years (also those named in the text), and at least 90% the same wording once the company's boilerplate is set aside. Returns copy id
 * → id of the newest listing. The same job in another town is another job, and so is the same title
 * with a different description ("Solutions Architect" twice at MongoDB).
 */
export function findDuplicates(jobs: DedupeJob[]): Map<string, string> {
  const companies = new Map<string, Map<string, DedupeJob[]>>();
  for (const job of jobs) {
    const groups = companies.get(job.companyId) ?? new Map<string, DedupeJob[]>();
    companies.set(job.companyId, groups);
    const key = [words(job.title), words(job.rawLocation ?? ""), job.minYears, job.maxYears].join("|");
    groups.set(key, [...(groups.get(key) ?? []), job]);
  }

  const copies = new Map<string, string>();
  for (const groups of companies.values()) {
    if (![...groups.values()].some((g) => g.length > 1)) continue;

    const full = new Map<string, Set<string>>();
    const years = new Map<string, string>();
    // Counted once per group, so a job listed ten times doesn't make its own text look like boilerplate.
    const seenIn = new Map<string, number>();
    for (const group of groups.values()) {
      const inGroup = new Set<string>();
      for (const job of group) {
        const text = htmlToText(job.descriptionHtml ?? "");
        const r = runs(text);
        years.set(job.id, yearsNamed(text));
        full.set(job.id, r);
        for (const x of r) inGroup.add(x);
      }
      for (const x of inGroup) seenIn.set(x, (seenIn.get(x) ?? 0) + 1);
    }
    const limit = groups.size >= BOILERPLATE_MIN_LISTINGS ? groups.size * BOILERPLATE_SHARE : Infinity;
    const own = (id: string) => new Set([...full.get(id)!].filter((x) => seenIn.get(x)! <= limit));

    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const mains: { id: string; own: Set<string> }[] = [];
      for (const job of [...group].sort(newestFirst)) {
        const mine = own(job.id);
        // Too little to go on (no description, or only boilerplate): leave it as its own listing.
        const main = mine.size < ENOUGH_TEXT ? undefined : mains.find((m) => years.get(m.id) === years.get(job.id) && overlap(m.own, mine) >= SAME_TEXT);
        if (main) copies.set(job.id, main.id);
        else mains.push({ id: job.id, own: mine });
      }
    }
  }
  return copies;
}

/** After a run: point every copy at its main listing, and clear pointers that no longer hold. */
export async function markDuplicates(store: DedupeStore): Promise<{ copies: number; changed: number }> {
  const jobs = await store.listForDedupe();
  const copies = findDuplicates(jobs);
  const updates = jobs
    .map((j) => ({ id: j.id, duplicateOf: copies.get(j.id) ?? null, before: j.duplicateOf }))
    .filter((u) => u.duplicateOf !== u.before)
    .map(({ id, duplicateOf }) => ({ id, duplicateOf }));
  if (updates.length > 0) await store.saveDuplicates(updates);
  return { copies: copies.size, changed: updates.length };
}
