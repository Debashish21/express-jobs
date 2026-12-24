/** What the site needs to know about a job to group it with its copies (S0.7). */
export interface CopyRow {
  id: string;
  duplicateOf: string | null;
  postedAt: string | null;
  firstSeenAt: string;
}

export interface Listed {
  /** How many identical listings the company has open, this one included. */
  openings: number;
  /** When the oldest of them went up. */
  openSince: string;
}

const startedAt = (r: CopyRow) => r.postedAt ?? r.firstSeenAt;

/**
 * Open listings, one entry per job to show: its id → how many copies are open and since when. A copy
 * whose main listing isn't among them (it closed after the last check) is shown as itself.
 */
export function groupCopies(open: CopyRow[]): Map<string, Listed> {
  const ids = new Set(open.map((r) => r.id));
  const out = new Map<string, Listed>();
  for (const r of open) {
    const main = r.duplicateOf && ids.has(r.duplicateOf) ? r.duplicateOf : r.id;
    const so = out.get(main);
    const at = startedAt(r);
    out.set(main, {
      openings: (so?.openings ?? 0) + 1,
      openSince: so && Date.parse(so.openSince) <= Date.parse(at) ? so.openSince : at,
    });
  }
  return out;
}
