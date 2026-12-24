import { describe, expect, it } from "vitest";
import { isLocalHost, qualityReport, whyFailed, type LinkRow, type QualityInput, type QualityJob, type RunRow } from "@/lib/quality";

const now = Date.parse("2026-12-24T09:00:00Z"); // 14:30 IST
const run = (over: Partial<RunRow> = {}): RunRow => ({
  runId: "r1", companyId: "a", startedAt: "2026-12-24T00:30:20Z", finishedAt: null, ok: true, created: 1, closed: 2, error: null, ...over,
});
const link = (over: Partial<LinkRow> = {}): LinkRow => ({
  jobId: "j", checkedAt: "2026-12-24T00:33:00Z", outcome: "live", url: "https://x.test", reason: "", ...over,
});
const job = (id: string, over: Partial<QualityJob> = {}): QualityJob => ({
  id, companyId: "a", company: "Acme", system: "lever", category: "software", noSummary: false, noDuties: false, noRequirements: false,
  statedSalary: false, statedNotice: false, noExperience: false, waitingForAi: false, postedAt: null,
  firstSeenAt: "2026-12-20T06:00:00Z", lastSeenAt: "2026-12-24T00:31:00Z", duplicateOf: null, ...over,
});
const report = (over: Partial<QualityInput> = {}) =>
  qualityReport({
    now, companies: [{ id: "a", name: "Acme", system: "lever" }, { id: "b", name: "Beta", system: "keka" }], open: [], past: [], runs: [], links: [], ...over,
  });

describe("the quality report", () => {
  it("puts a 00:30 IST run on the right India day and adds up a day's runs", () => {
    const q = report({
      runs: [
        run(), run({ companyId: "b", startedAt: "2026-12-24T00:30:10Z" }),
        run({ runId: "r2", startedAt: "2026-12-24T06:33:00Z", ok: false, error: "timed out", created: 0, closed: 0 }),
        run({ runId: "r0", startedAt: "2026-12-22T19:00:00Z" }), // 00:30 IST on the 23rd
      ],
    });
    expect(q.days).toHaveLength(7);
    expect(q.days[0]).toMatchObject({ date: "2026-12-24", created: 2, closed: 4, failedCompanies: ["Acme"] });
    expect(q.days[0].runs).toEqual(["2026-12-24T00:30:10Z", "2026-12-24T06:33:00Z"]);
    expect(q.days[1]).toMatchObject({ date: "2026-12-23", created: 1 });
    // The latest run decides whether a board has a problem now, and those come first.
    expect(q.companies.map((c) => [c.name, c.problem])).toEqual([["Acme", "timed out"], ["Beta", null]]);
  });

  it("counts jobs open at the end of each day, including ones closed since", () => {
    const q = report({
      open: [job("1"), job("2", { firstSeenAt: "2026-12-24T00:31:00Z" })],
      past: [{ firstSeenAt: "2026-12-20T06:00:00Z", closedAt: "2026-12-24T00:31:00Z" }],
    });
    expect(q.days.slice(0, 2).map((d) => d.openAtEnd)).toEqual([2, 2]);
  });

  it("counts good days in a row: a day waiting for its run doesn't break the streak, a bad one does", () => {
    const good = (d: string) => ({ runs: [run({ runId: d, startedAt: `${d}T01:00:00Z` })], links: [link({ checkedAt: `${d}T01:05:00Z` })] });
    const a = good("2026-12-23");
    const b = good("2026-12-22");
    const both = { runs: [...a.runs, ...b.runs], links: [...a.links, ...b.links] };
    expect(report(both).goodDays).toBe(2);
    expect(report({ ...both, runs: [...both.runs, run()], links: [...both.links, link({ outcome: "dead" })] }).goodDays).toBe(0);
    // Unsure links are neither live nor dead.
    expect(report({ runs: [run()], links: [link(), link({ outcome: "unsure" })] }).days[0]).toMatchObject({ deadRate: 0, good: true });
  });

  it("counts copies, unseen jobs and missing sections", () => {
    const q = report({
      open: [job("1", { noDuties: true }), job("2", { duplicateOf: "1" }), job("3", { companyId: "b", lastSeenAt: "2026-12-23T06:00:00Z", category: "other" })],
    });
    expect(q).toMatchObject({ openListings: 3, shownJobs: 2, copies: 1, unseen: 1, noDuties: 1, unclassified: 1, companiesHiring: 2 });
  });

  it("counts failed and partly read boards per hiring system, with days in a row", () => {
    const at = (day: number, over: Partial<RunRow>) => run({ runId: `r${day}`, startedAt: `2026-12-${day}T00:30:00Z`, ...over });
    const bad = { ok: false, error: 'Lever board "acme": HTTP 403' };
    const q = report({
      companies: [
        { id: "a", name: "Acme", system: "lever" }, { id: "b", name: "Beta", system: "lever" },
        { id: "c", name: "Cee", system: "workday" }, { id: "d", name: "Dee", system: "keka" },
      ],
      open: [job("1")],
      runs: [
        at(21, bad), at(22, { ok: true }), at(23, bad), at(24, bad), at(24, { companyId: "b" }),
        at(24, { companyId: "c", error: "Partly read: 1 of 9 job pages failed (last: Workday job x: HTTP 429)" }),
      ],
    });
    expect(q.systems.map((s) => [s.system, s.companies, s.read, s.partly.length, s.failed.length, s.notRunYet, s.openJobs])).toEqual([
      ["lever", 2, 1, 0, 1, 0, 1], ["workday", 1, 1, 1, 0, 0, 0], ["keka", 1, 0, 0, 0, 1, 0],
    ]);
    expect(q.systems[0].failed[0]).toEqual({ name: "Acme", why: "Refused us", error: bad.error, days: 2 });
    expect(q.systems[1].partly[0]).toMatchObject({ name: "Cee", why: "Asked us to slow down", days: 1 });
  });

  it("puts failures in plain words", () => {
    expect(whyFailed('Greenhouse board "x": board not found (404)')).toMatch(/not found/);
    expect(whyFailed('Ashby board "x": request failed (The operation was aborted due to timeout)')).toBe("Too slow to answer");
    expect(whyFailed('Keka board "x": request failed (fetch failed)')).toBe("No answer (network)");
    expect(whyFailed('Workday job 4290: HTTP 503')).toBe("Their server had an error");
    expect(whyFailed(null)).toBe("Other error");
  });

  it("opens only from this computer", () => {
    for (const h of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "localhost"]) expect(isLocalHost(h), h).toBe(true);
    for (const h of ["expressjobs.in", "192.168.1.5:3000", "localhost.evil.com", "", null]) expect(isLocalHost(h), String(h)).toBe(false);
  });
});
