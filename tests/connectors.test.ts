import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONNECTORS } from "@/lib/ingest/connectors";
import { ashby } from "@/lib/ingest/connectors/ashby";
import { greenhouse } from "@/lib/ingest/connectors/greenhouse";
import { decodeEntities, dueForRefresh, sameInstant, toIso } from "@/lib/ingest/connectors/http";
import { lever } from "@/lib/ingest/connectors/lever";
import { smartrecruiters } from "@/lib/ingest/connectors/smartrecruiters";
import type { AtsSystem, CompanyRecord, ConnectorContext, KnownJob, RawJob } from "@/lib/ingest/types";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, "fixtures/ats", name), "utf8"));

function company(atsSystem: AtsSystem, boardId: string): CompanyRecord {
  return { id: "c1", name: "Test Co", domain: "test.in", atsSystem, boardId, careersUrl: null };
}

/** A fake fetch: answers from a route table and remembers every URL asked for. */
function fakeContext(route: (url: string) => { status?: number; body?: unknown } | undefined) {
  const calls: string[] = [];
  const ctx: ConnectorContext = {
    async fetch(url) {
      calls.push(url);
      const hit = route(url);
      if (!hit) return new Response("not found", { status: 404 });
      return new Response(JSON.stringify(hit.body ?? null), { status: hit.status ?? 200 });
    },
  };
  return { ctx, calls };
}

describe("connector registry", () => {
  it("has wave 1: Greenhouse, Lever, Ashby and SmartRecruiters", () => {
    expect(Object.keys(CONNECTORS).sort()).toEqual(["ashby", "greenhouse", "lever", "smartrecruiters"]);
    for (const [system, connector] of Object.entries(CONNECTORS)) expect(connector?.system).toBe(system);
  });
});

describe("greenhouse", () => {
  const { ctx, calls } = fakeContext((url) =>
    url.startsWith("https://boards-api.greenhouse.io/v1/boards/razorpaysoftwareprivatelimited/jobs?content=true")
      ? { body: fixture("greenhouse.json") }
      : undefined,
  );

  it("reads every job with an unescaped description", async () => {
    const jobs = await greenhouse.fetchBoard(company("greenhouse", "razorpaysoftwareprivatelimited"), ctx);
    expect(calls).toHaveLength(1);
    expect(jobs).toHaveLength(3);
    const [first] = jobs;
    expect(first.sourceJobId).toMatch(/^\d+$/);
    expect(first.url).toMatch(/^https:\/\/job-boards\.greenhouse\.io\/razorpaysoftwareprivatelimited\/jobs\/\d+$/);
    expect(first.location).toBe("Bengaluru");
    expect(first.postedAt).toBe(new Date(first.postedAt!).toISOString());
    expect(first.descriptionHtml).toMatch(/^<div/);
    expect(first.descriptionHtml).not.toContain("&lt;");
    expect(first.departments?.length).toBeGreaterThan(0);
  });

  it("keeps jobs outside India for the normaliser to judge", async () => {
    const jobs = await greenhouse.fetchBoard(company("greenhouse", "razorpaysoftwareprivatelimited"), ctx);
    expect(jobs.map((j) => j.location)).toContain("Malaysia");
  });
});

describe("lever", () => {
  const { ctx } = fakeContext((url) =>
    url === "https://api.lever.co/v0/postings/fampay?mode=json" ? { body: fixture("lever.json") } : undefined,
  );

  it("reads locations, country, work mode, dates and requirement lists", async () => {
    const jobs = await lever.fetchBoard(company("lever", "fampay"), ctx);
    expect(jobs).toHaveLength(3);
    const [analyst, people, singapore] = jobs;
    expect(analyst).toMatchObject({ title: "Data Analyst", location: "Bengaluru", country: "IN", workplace: "onsite" });
    expect(analyst.url).toMatch(/^https:\/\/jobs\.lever\.co\/fampay\//);
    expect(analyst.applyUrl).toMatch(/\/apply$/);
    expect(analyst.postedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(people.otherLocations).toEqual(["Mumbai"]);
    expect(people.descriptionHtml).toContain("Must-haves");
    expect(singapore).toMatchObject({ location: "Singapore", country: "SG", workplace: "hybrid" });
  });

  it("states pay only when the posting has a salary range", async () => {
    const [analyst, people] = await lever.fetchBoard(company("lever", "fampay"), ctx);
    expect(analyst.compensationText).toBeUndefined();
    expect(people.compensationText).toBe("INR 1800000–2600000 per-year-salary");
  });
});

describe("ashby", () => {
  const { ctx } = fakeContext((url) =>
    url === "https://api.ashbyhq.com/posting-api/job-board/sarvam?includeCompensation=true"
      ? { body: fixture("ashby.json") }
      : undefined,
  );

  it("skips unlisted jobs and reads secondary locations, work mode and pay", async () => {
    const jobs = await ashby.fetchBoard(company("ashby", "sarvam"), ctx);
    expect(jobs).toHaveLength(2);
    const [architect, manager] = jobs;
    expect(architect).toMatchObject({ location: "Delhi", country: "India", workplace: "onsite", otherLocations: ["Mumbai"] });
    expect(architect.compensationText).toBeUndefined();
    expect(manager).toMatchObject({ workplace: "hybrid", compensationText: "₹30L – ₹45L", employmentType: "Full-time" });
    expect(manager.url).toMatch(/^https:\/\/jobs\.ashbyhq\.com\/sarvam\//);
  });
});

describe("smartrecruiters", () => {
  const list = fixture("smartrecruiters-list.json") as { content: Array<{ id: string }> };
  const detail = fixture("smartrecruiters-detail.json") as { id: string; postingUrl: string };

  it("pages the India list and fetches each posting's description", async () => {
    const { ctx, calls } = fakeContext((url) => {
      if (url.includes("/postings?")) return { body: list };
      const id = url.split("/").pop()!;
      return { body: { ...detail, id, postingUrl: `https://jobs.smartrecruiters.com/SWIGGY/${id}-role` } };
    });
    const jobs = await smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), ctx);

    expect(calls[0]).toBe("https://api.smartrecruiters.com/v1/companies/swiggy/postings?country=in&limit=100&offset=0");
    expect(calls).toHaveLength(1 + list.content.length);
    expect(jobs).toHaveLength(3);
    const [first] = jobs;
    expect(first).toMatchObject({
      sourceJobId: "6000000001663041",
      title: "Senior Strategic Account Manager",
      location: "Mumbai, MH, India",
      country: "IN",
      workplace: "onsite",
      experienceLevel: "Mid-Senior Level",
      employmentType: "Full-time",
      url: "https://jobs.smartrecruiters.com/SWIGGY/6000000001663041-role",
    });
    expect(first.descriptionHtml).toContain("<h3>Job Description</h3>");
    expect(first.departments).toEqual(["Sales"]);
  });

  it("keeps a job whose description request fails, with a built job link", async () => {
    const { ctx } = fakeContext((url) => (url.includes("/postings?") ? { body: list } : { status: 500 }));
    const jobs = await smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), ctx);
    expect(jobs).toHaveLength(3);
    expect(jobs[0].descriptionHtml).toBeUndefined();
    expect(jobs[0].url).toBe("https://jobs.smartrecruiters.com/SWIGGY/6000000001663041");
  });

  it("asks for the next page while the board has more", async () => {
    const page = (offset: number, n: number) => ({
      totalFound: 150,
      content: Array.from({ length: n }, (_, i) => ({ ...list.content[0], id: String(offset + i) })),
    });
    const { ctx, calls } = fakeContext((url) => {
      if (url.endsWith("offset=0")) return { body: page(0, 100) };
      if (url.endsWith("offset=100")) return { body: page(100, 50) };
      if (url.includes("/postings?")) return { body: { totalFound: 150, content: [] } };
      return { body: detail };
    });
    const jobs = await smartrecruiters.fetchBoard(company("smartrecruiters", "big"), ctx);
    expect(jobs).toHaveLength(150);
    expect(calls.filter((u) => u.includes("/postings?"))).toHaveLength(2);
  });
});

describe("smartrecruiters reuses saved details", () => {
  const list = fixture("smartrecruiters-list.json") as { content: Array<{ id: string; location?: unknown }> };
  const detail = fixture("smartrecruiters-detail.json") as { id: string; postingUrl: string };
  const ids = list.content.map((p) => p.id);
  // Each posting's detail carries the same location as its list entry, as on the real API.
  const route = (url: string) => {
    if (url.includes("/postings?")) return { body: list };
    const id = url.split("/").pop()!;
    const location = list.content.find((p) => p.id === id)?.location;
    return { body: { ...detail, id, location, postingUrl: `https://jobs.smartrecruiters.com/SWIGGY/${id}-role` } };
  };
  // What the store hands back: the saved copy, with the apply link the normaliser filled in, and the
  // date the way Postgres returns it ("…+00:00", not the source's "…Z").
  const pgDate = (iso: string | undefined | null) => (iso ? iso.replace(/Z$/, "+00:00") : null);
  const known = (jobs: RawJob[]) =>
    new Map<string, KnownJob>(jobs.map((j) => [j.sourceJobId, {
      postedAt: pgDate(j.postedAt), url: j.url, applyUrl: j.applyUrl ?? j.url, descriptionHtml: j.descriptionHtml ?? null,
    }]));
  // A day on which none of the fixture's jobs is due for the weekly refresh.
  const quietDay = [0, 1, 2, 3, 4, 5, 6]
    .map((d) => new Date(Date.UTC(2026, 11, 21 + d)))
    .find((day) => ids.every((id) => !dueForRefresh(id, day)))!;

  async function firstRun() {
    const { ctx } = fakeContext(route);
    return smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), ctx);
  }

  it("skips the description request for a saved job with the same release date", async () => {
    const first = await firstRun();
    const { ctx, calls } = fakeContext(route);
    const again = await smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), { ...ctx, now: () => quietDay }, known(first));
    expect(calls).toHaveLength(1); // the list only
    expect(again).toEqual(first);
  });

  it("fetches again when the release date changed (a repost)", async () => {
    const first = await firstRun();
    const saved = known(first);
    saved.set(ids[0], { ...saved.get(ids[0])!, postedAt: "2020-01-01T00:00:00.000Z" });
    const { ctx, calls } = fakeContext(route);
    await smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), { ...ctx, now: () => quietDay }, saved);
    expect(calls.slice(1)).toEqual([`https://api.smartrecruiters.com/v1/companies/swiggy/postings/${ids[0]}`]);
  });

  it("compares dates as moments, whatever way they're written", () => {
    expect(sameInstant("2026-04-29T06:07:19.629Z", "2026-04-29T06:07:19.629+00:00")).toBe(true);
    expect(sameInstant("2026-04-29T11:37:19.629+05:30", "2026-04-29T06:07:19.629Z")).toBe(true);
    expect(sameInstant("2026-04-29T06:07:19.629Z", "2026-04-29T06:07:20.629Z")).toBe(false);
    expect(sameInstant(null, null)).toBe(true);
    expect(sameInstant(null, "2026-04-29T06:07:19.629Z")).toBe(false);
  });

  it("fetches again on the job's weekly refresh day", async () => {
    const first = await firstRun();
    const due = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(Date.UTC(2026, 11, 21 + d))).find((day) => dueForRefresh(ids[0], day))!;
    const { ctx, calls } = fakeContext(route);
    await smartrecruiters.fetchBoard(company("smartrecruiters", "swiggy"), { ...ctx, now: () => due }, known(first));
    expect(calls).toContain(`https://api.smartrecruiters.com/v1/companies/swiggy/postings/${ids[0]}`);
  });

  it("refreshes every job exactly once a week, spread over the days", () => {
    const week = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(Date.UTC(2026, 11, 21 + d)));
    const someIds = Array.from({ length: 700 }, (_, i) => String(744000000000000 + i * 7919));
    for (const id of someIds) expect(week.filter((day) => dueForRefresh(id, day))).toHaveLength(1);
    const perDay = week.map((day) => someIds.filter((id) => dueForRefresh(id, day)).length);
    expect(Math.min(...perDay)).toBeGreaterThan(60); // about 100 a day, none starved
  });
});

describe("board failures", () => {
  const cases = [
    ["greenhouse", greenhouse],
    ["lever", lever],
    ["ashby", ashby],
    ["smartrecruiters", smartrecruiters],
  ] as const;

  it.each(cases)("%s: a missing board throws a clear error", async (system, connector) => {
    const { ctx } = fakeContext(() => undefined);
    await expect(connector.fetchBoard(company(system, "nobody"), ctx)).rejects.toThrow(/"nobody": board not found \(404\)/);
  });

  it.each(cases)("%s: a server error throws, so the run keeps yesterday's jobs open", async (system, connector) => {
    const { ctx } = fakeContext(() => ({ status: 503 }));
    await expect(connector.fetchBoard(company(system, "acme"), ctx)).rejects.toThrow(/HTTP 503/);
  });

  it("a network failure says the request failed", async () => {
    const ctx: ConnectorContext = { fetch: async () => { throw new Error("ETIMEDOUT"); } };
    await expect(greenhouse.fetchBoard(company("greenhouse", "acme"), ctx)).rejects.toThrow(/request failed \(ETIMEDOUT\)/);
  });
});

describe("helpers", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("&lt;p&gt;R&amp;D &#8377;10L &#x20B9;&nbsp;&quot;x&quot;&lt;/p&gt;")).toBe('<p>R&D ₹10L ₹ "x"</p>');
    expect(decodeEntities("&unknown;")).toBe("&unknown;");
  });

  it("turns dates and epoch milliseconds into ISO, and junk into null", () => {
    expect(toIso("2026-11-18T03:38:21-05:00")).toBe("2026-11-18T08:38:21.000Z");
    expect(toIso(0)).toBe("1970-01-01T00:00:00.000Z");
    expect(toIso("soon")).toBeNull();
    expect(toIso(undefined)).toBeNull();
  });
});
