import { describe, expect, it } from "vitest";
import { findDuplicates, markDuplicates, type DedupeJob, type DuplicateUpdate } from "@/lib/ingest/dedupe";
import { groupCopies } from "@/lib/jobs/copies";
import { freshnessOf } from "@/lib/freshness";
import { ALL_JOBS } from "@/data/jobs";

const text = (seed: string, n = 60) => `<p>${Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ")}</p>`;
let next = 0;
const job = (over: Partial<DedupeJob> = {}): DedupeJob => ({
  id: `job-${(next += 1)}`,
  companyId: "bosch",
  title: "Sr.Data Engineer",
  rawLocation: "bengaluru, , India",
  minYears: 5,
  maxYears: 8,
  postedAt: "2026-12-10T06:00:00Z",
  firstSeenAt: "2026-12-10T07:00:00Z",
  descriptionHtml: text("duty"),
  duplicateOf: null,
  ...over,
});

describe("finding copies of the same job", () => {
  it("points copies at the newest listing, however far apart they were posted", () => {
    const old = job({ postedAt: "2026-08-01T06:00:00Z" });
    const newest = job({ postedAt: "2026-12-20T06:00:00Z", title: "Sr. Data Engineer" });
    const mid = job();
    expect(findDuplicates([old, newest, mid])).toEqual(new Map([[mid.id, newest.id], [old.id, newest.id]]));
  });

  it("keeps jobs apart when the town, the years, the company or the description differ", () => {
    const base = job();
    for (const other of [
      job({ rawLocation: "Pune, MH, India" }),
      job({ minYears: 10, maxYears: 12 }),
      job({ companyId: "swiggy" }),
      job({ descriptionHtml: text("other") }),
      job({ descriptionHtml: `${text("duty")}<p>10 to 15 years</p>`, minYears: 5, maxYears: 8 }),
    ])
      expect(findDuplicates([base, other]).size).toBe(0);
  });

  it("doesn't merge on boilerplate alone, or with no description", () => {
    const about = text("about", 200);
    const others = Array.from({ length: 9 }, (_, i) => job({ title: `Role ${i}`, descriptionHtml: about + text(`r${i}x`) }));
    const a = job({ descriptionHtml: about + text("alpha") });
    const b = job({ descriptionHtml: about + text("beta") });
    expect(findDuplicates([...others, a, b]).size).toBe(0);
    expect(findDuplicates([job({ descriptionHtml: null }), job({ descriptionHtml: null })]).size).toBe(0);
    // A true copy is still found next to the same boilerplate.
    expect(findDuplicates([...others, a, { ...a, id: "copy" }]).size).toBe(1);
  });

  it("writes only what changed, and clears a mark that no longer holds", async () => {
    const main = job({ postedAt: "2026-12-20T06:00:00Z" });
    const marked = job({ duplicateOf: main.id });
    const fresh = job();
    const stale = job({ title: "Another role", descriptionHtml: text("z"), duplicateOf: main.id });
    const saved: DuplicateUpdate[] = [];
    const result = await markDuplicates({
      listForDedupe: async () => [main, marked, fresh, stale],
      saveDuplicates: async (u) => void saved.push(...u),
    });
    expect(result).toEqual({ copies: 2, changed: 2 });
    expect(saved).toEqual([{ id: fresh.id, duplicateOf: main.id }, { id: stale.id, duplicateOf: null }]);
  });
});

describe("showing copies once", () => {
  const row = (id: string, duplicateOf: string | null, postedAt: string) => ({ id, duplicateOf, postedAt, firstSeenAt: postedAt });

  it("counts openings and remembers the oldest; a copy whose main closed shows as itself", () => {
    const shown = groupCopies([
      row("a", null, "2026-12-20T06:00:00Z"),
      row("b", "a", "2026-10-01T06:00:00Z"),
      row("c", "a", "2026-12-19T06:00:00Z"),
      row("d", "closed", "2026-12-01T06:00:00Z"),
    ]);
    expect([...shown]).toEqual([
      ["a", { openings: 3, openSince: "2026-10-01T06:00:00Z" }],
      ["d", { openings: 1, openSince: "2026-12-01T06:00:00Z" }],
    ]);
  });

  it("gives no stamp to a new copy of a job that's been open for weeks", () => {
    const seen = "2026-12-23T00:30:00Z";
    const base = {
      ...ALL_JOBS[0],
      source: { ...ALL_JOBS[0].source, system: "greenhouse" as const },
      status: "open" as const,
      postedAt: "2026-12-22T06:00:00Z",
      firstSeenAt: "2026-12-22T07:00:00Z",
      lastSeenAt: seen,
    };
    const tier = (openSince?: string) => freshnessOf({ ...base, openSince }, Date.parse(seen)).tier;
    expect(tier()).toBe("fresh");
    expect(tier("2026-12-21T06:00:00Z")).toBe("fresh");
    expect(tier("2026-11-25T06:00:00Z")).toBe("active");
    expect(tier("2026-10-25T06:00:00Z")).toBe("while");
  });
});
