import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONNECTORS } from "@/lib/ingest/connectors";
import { ashby } from "@/lib/ingest/connectors/ashby";
import { createDarwinbox, darwinboxPlace, darwinboxTitle } from "@/lib/ingest/connectors/darwinbox";
import { greenhouse } from "@/lib/ingest/connectors/greenhouse";
import { decodeEntities, dueForRefresh, sameInstant, toIso } from "@/lib/ingest/connectors/http";
import { keka, statedPlace } from "@/lib/ingest/connectors/keka";
import { kula } from "@/lib/ingest/connectors/kula";
import { lever } from "@/lib/ingest/connectors/lever";
import { smartrecruiters } from "@/lib/ingest/connectors/smartrecruiters";
import { createWorkday, indiaFacet, MAX_DETAILS, workdayJobId, workdayUrls } from "@/lib/ingest/connectors/workday";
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
  it("has wave 1, and Keka, Workday, Darwinbox and Kula", () => {
    expect(Object.keys(CONNECTORS).sort()).toEqual(["ashby", "darwinbox", "greenhouse", "keka", "kula", "lever", "smartrecruiters", "workday"]);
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

describe("keka", () => {
  const id = "19d678f6-8b79-4532-a5f0-d57b593a822e";
  const html = `<script>fetch('/ats/documents/${id}/careerportal/f1de5e.html')</script>`;
  const page = (body: string, list: unknown): ConnectorContext => ({
    fetch: async (url) =>
      url === "https://gokwik.keka.com/careers/"
        ? new Response(body)
        : url === `https://gokwik.keka.com/careers/api/embedjobs/default/active/${id}`
          ? new Response(JSON.stringify(list))
          : new Response("", { status: 404 }),
  });

  it("finds the job list through the careers page and reads every job", async () => {
    const jobs = await keka.fetchBoard(company("keka", "gokwik"), page(html, fixture("keka.json")));
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      sourceJobId: "174948",
      url: "https://gokwik.keka.com/careers/jobdetails/174948",
      location: "Gurugram, India",
      experience: "2 - 4 Years",
    });
    expect(jobs[1].otherLocations?.length).toBeGreaterThan(0);
    // No location field: read from "Job Location: Whitefield, Bangalore" in the description.
    expect(jobs[2].location).toMatch(/Whitefield, Bangalore/);
  });

  it("passes on the pay range the company entered", async () => {
    const jobs = await keka.fetchBoard(company("keka", "gokwik"), page(html, fixture("keka.json")));
    expect(jobs[0].salary).toMatchObject({ minLpa: 12, maxLpa: 16, label: "stated" });
    expect(jobs[2].salary).toBeUndefined();
  });

  it("fails, rather than returning no jobs, when the page has no job list", async () => {
    await expect(keka.fetchBoard(company("keka", "gokwik"), page("<html></html>", []))).rejects.toThrow(/no job list/);
  });

  it("reads a missing location from the text, then the title, and never guesses", () => {
    expect(statedPlace("Manager", "<div>Location : USA (Texas)</div>")).toMatch(/^USA/);
    expect(statedPlace("Manager - Partnerships (Jodhpur)", "<p>Sell things</p>")).toBe("Jodhpur");
    expect(statedPlace("Project Engineer (Contractual) - Vijayawada", "")).toBe("Vijayawada");
    expect(statedPlace("Country Manager - Vietnam", "<p>Sell things</p>")).toBe("");
  });
});

describe("workday", () => {
  const { api, page } = workdayUrls("acme.wd5/Careers");
  const facets = [{ facetParameter: "locationMainGroup", values: [{ facetParameter: "locationCountry", values: [{ descriptor: "India", id: "in1", count: 2 }] }] }];
  const post = (n: number) => ({ title: `Engineer ${n}`, externalPath: `/job/Pune/Engineer-${n}_R${n}`, locationsText: "Pune" });
  const TODAY = new Date("2026-12-24T00:00:00Z");

  function board(postings: ReturnType<typeof post>[], detail: (path: string, call: number) => Response) {
    const calls: { url: string; body?: { appliedFacets: unknown; offset: number } }[] = [];
    let details = 0;
    const ctx: ConnectorContext = {
      now: () => TODAY,
      async fetch(url, init) {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ url, body });
        if (url !== `${api}/jobs`) return detail(url.slice(api.length), ++details);
        const filtered = Object.keys(body.appliedFacets).length > 0;
        const batch = filtered ? postings.slice(body.offset, body.offset + 20) : postings.slice(0, 20);
        // As Workday does: the total is only right on the first page.
        return Response.json({ total: body.offset ? 0 : postings.length, jobPostings: batch, facets });
      },
    };
    return { ctx, calls };
  }
  const info = () => Response.json({ jobPostingInfo: { jobDescription: "<p>Build things</p>", location: "Pune", additionalLocations: ["Mumbai", "Pune"], startDate: "2026-12-20", timeType: "Full time" } });
  const wd = createWorkday(async () => {});
  const saved = { postedAt: "2026-12-01T00:00:00.000Z", url: "x", applyUrl: null, descriptionHtml: "<p>Saved</p>", location: "Pune; Goa" };

  it("asks for India jobs only, page by page, and reads each description", async () => {
    const { ctx, calls } = board(Array.from({ length: 25 }, (_, i) => post(i)), info);
    const jobs = await wd.fetchBoard(company("workday", "acme.wd5/Careers"), ctx);
    expect(jobs).toHaveLength(25);
    expect(calls.filter((c) => c.body).map((c) => [c.body!.appliedFacets, c.body!.offset])).toEqual([[{}, 0], [{ locationCountry: ["in1"] }, 0], [{ locationCountry: ["in1"] }, 20]]);
    expect(jobs[0]).toMatchObject({ sourceJobId: "R0", url: `${page}/job/Pune/Engineer-0_R0`, location: "Pune", otherLocations: ["Mumbai"], country: "IN", postedAt: "2026-12-20T00:00:00.000Z" });
  });

  it("reuses saved details, with their locations and date", async () => {
    const quiet = [1, 2, 3, 4, 5].find((n) => !dueForRefresh(`R${n}`, TODAY))!;
    const { ctx, calls } = board([post(quiet)], info);
    const [job] = await wd.fetchBoard(company("workday", "acme.wd5/Careers"), ctx, new Map([[`R${quiet}`, saved]]));
    expect(calls.every((c) => c.body)).toBe(true);
    expect(job).toMatchObject({ descriptionHtml: "<p>Saved</p>", location: "Pune", otherLocations: ["Goa"], postedAt: saved.postedAt });
  });

  it("keeps saved jobs when Workday refuses, stops asking after three, and never invents new ones", async () => {
    const all = Array.from({ length: 10 }, (_, i) => post(i));
    const { ctx, calls } = board(all, () => new Response("busy", { status: 429 }));
    const known = new Map(all.slice(0, 6).map((p) => [workdayJobId(p.externalPath), saved]));
    const jobs = await wd.fetchBoard(company("workday", "acme.wd5/Careers"), ctx, known);
    expect(jobs.map((j) => j.sourceJobId).sort()).toEqual(["R0", "R1", "R2", "R3", "R4", "R5"]);
    expect(calls.filter((c) => !c.body)).toHaveLength(6); // three jobs, one retry each
  });

  it("says when a board was only partly read", async () => {
    const notes: string[] = [];
    const { ctx } = board([post(1), post(2)], (path) => (path.includes("R1") ? new Response("no", { status: 403 }) : info()));
    expect(await wd.fetchBoard(company("workday", "acme.wd5/Careers"), { ...ctx, note: (m) => notes.push(m) })).toHaveLength(1);
    expect(notes).toEqual([expect.stringMatching(/^Partly read: 1 of 2 job pages failed .*HTTP 403/)]);
  });

  it("fails when every detail is refused and nothing is saved, so nothing looks closed", async () => {
    const { ctx } = board([post(1)], () => new Response("busy", { status: 429 }));
    await expect(wd.fetchBoard(company("workday", "acme.wd5/Careers"), ctx)).rejects.toThrow(/429/);
  });

  it("reads at most a set number of descriptions per run", async () => {
    const { ctx } = board(Array.from({ length: MAX_DETAILS + 5 }, (_, i) => post(i)), info);
    expect(await wd.fetchBoard(company("workday", "acme.wd5/Careers"), ctx)).toHaveLength(MAX_DETAILS);
  });

  it("falls back to Indian places when the site has no country filter", () => {
    expect(indiaFacet([{ facetParameter: "locations", values: [{ descriptor: "Pune, Gera Commerzone SEZ", id: "a" }, { descriptor: "London", id: "b" }, { descriptor: "Noida", id: "c" }] }])).toEqual({ locations: ["a", "c"] });
    expect(indiaFacet([{ facetParameter: "locations", values: [{ descriptor: "London", id: "b" }] }])).toBeNull();
    expect(workdayJobId("/job/Gurugram/KYC-Processing-Analyst_JR-0000126442-1")).toBe("JR-0000126442-1");
  });
});

describe("darwinbox", () => {
  const row = (n: number, over = {}) => ({
    id: `a${n}`, title: `Analyst ${n}`, department_name_only: "Finance", experience: "2 - 4 Years", salary_currency: "INR", salary_min: "", salary_max: "",
    salary_timeframe: "Annual", tool_tip_locations: ["Mumbai, Maharashtra, India"], country: "India", is_remote: 0, emp_type_name: "Permanent", posted_on: 1790620200, ...over,
  });
  function board(rows: ReturnType<typeof row>[]) {
    const calls: { url: string; page: number }[] = [];
    const ctx: ConnectorContext = {
      async fetch(url, init) {
        const { page, limit } = JSON.parse(String(init?.body));
        calls.push({ url, page });
        return Response.json({ status: "success", data: rows.slice((page - 1) * limit, page * limit), job_counts: rows.length });
      },
    };
    return { ctx, calls };
  }
  const dbx = createDarwinbox(async () => {});
  const acme = company("darwinbox", "acme");

  it("reads the list page by page and never asks for single jobs", async () => {
    const { ctx, calls } = board(Array.from({ length: 60 }, (_, i) => row(i)));
    const jobs = await dbx.fetchBoard(acme, ctx);
    expect(jobs).toHaveLength(60);
    expect(calls.map((c) => c.page)).toEqual([1, 2]);
    expect(new Set(calls.map((c) => c.url))).toEqual(new Set(["https://acme.darwinbox.in/ms/candidateapi/job/alljobs?companyId=main"]));
    expect(jobs[0]).toEqual({
      sourceJobId: "a0", title: "Analyst 0", url: "https://acme.darwinbox.in/ms/candidatev2/main/careers/jobDetails/a0", location: "Mumbai, Maharashtra, India",
      country: "India", experience: "2 - 4 Years", employmentType: "Permanent", postedAt: "2026-09-28T18:30:00.000Z", departments: ["Finance"],
    });
  });

  it("shows yearly pay, but not a monthly amount marked yearly", async () => {
    const { ctx } = board([row(1, { salary_min: "1000000", salary_max: "1500000" }), row(2, { salary_min: "30000", salary_max: "35000" })]);
    const jobs = await dbx.fetchBoard(acme, ctx);
    expect(jobs[0].salary).toMatchObject({ minLpa: 10, maxLpa: 15, label: "stated" });
    expect(jobs[1].salary).toBeUndefined();
  });

  it("drops office names from places and internal codes from titles", () => {
    expect(darwinboxPlace("GGN_HQ05 # (Haryana), Gurgaon, Haryana, India")).toBe("Gurgaon, Haryana, India");
    expect(darwinboxPlace("Bangalore, Karnataka\r, India ")).toBe("Bangalore, Karnataka, India");
    expect(darwinboxTitle("Store Manager (BAL_DTC.Haryana_DTC.Sales&Service_IND_22_Airtel - Core)")).toBe("Store Manager");
    expect(darwinboxTitle("Specialist - Growth (UPI)")).toBe("Specialist - Growth (UPI)");
  });

  it("fails on a refusal or a changed answer, so nothing looks closed", async () => {
    const answer = (res: () => Response): ConnectorContext => ({ fetch: async () => res() });
    await expect(dbx.fetchBoard(acme, answer(() => new Response("blocked", { status: 403 })))).rejects.toThrow(/HTTP 403/);
    await expect(dbx.fetchBoard(acme, answer(() => Response.json({ status: "failure" })))).rejects.toThrow(/unexpected answer/);
  });
});

describe("smartrecruiters when a job page fails", () => {
  it("keeps the saved description and says the board was partly read", async () => {
    const notes: string[] = [];
    const { ctx } = fakeContext((url) =>
      url.includes("country=in") ? { body: { totalFound: 1, content: [{ id: "77", name: "Engineer", releasedDate: "2026-12-20T00:00:00Z", location: { city: "Pune", country: "in" } }] } } : { status: 503 },
    );
    const saved: KnownJob = { postedAt: "2026-12-01T00:00:00Z", url: "x", applyUrl: null, descriptionHtml: "<p>Saved</p>" };
    const jobs = await smartrecruiters.fetchBoard(company("smartrecruiters", "acme"), { ...ctx, note: (m) => notes.push(m) }, new Map([["77", saved]]));
    expect(jobs[0].descriptionHtml).toBe("<p>Saved</p>");
    expect(notes).toEqual([expect.stringMatching(/^Partly read: 1 of 1 .*HTTP 503/)]);
  });
});

describe("kula", () => {
  const place = (office: string, rest = "") => `<job:location><job:officeName>${office}</job:officeName><job:remote>false</job:remote>${rest}</job:location>`;
  const pune = place("HQ", "<job:city>Pune</job:city><job:state>Maharashtra</job:state><job:country>India</job:country>");
  const item = (id: number, where: string) => `<item><title>R&amp;D Lead ${id}</title><link>https://careers.kula.ai/acme/${id}/apply</link>
    <pubDate>Thu, 09 Jul 2026 10:56:22 +0000</pubDate><category>Technology</category><description><![CDATA[<p>Build &amp; ship</p>]]></description>
    <job:employmentType>FULL_TIME</job:employmentType><job:workplace>HYBRID</job:workplace>${where}</item>`;
  const feed = (...items: string[]) => `<?xml version="1.0"?>\n<rss version="2.0"><channel><title>Acme</title>${items.join("")}</channel></rss>\n`;
  const read = (body: string, status = 200) => kula.fetchBoard(company("kula", "acme"), { fetch: async () => new Response(body, { status }) });

  it("reads every job from the feed", async () => {
    expect(await read(feed(item(1, pune)))).toEqual([{
      sourceJobId: "1", title: "R&D Lead 1", url: "https://careers.kula.ai/acme/1", applyUrl: "https://careers.kula.ai/acme/1/apply",
      location: "Pune, Maharashtra, India", workplace: "hybrid", employmentType: "Full-time", postedAt: "2026-07-09T10:56:22.000Z",
      descriptionHtml: "<p>Build &amp; ship</p>", departments: ["Technology"],
    }]);
  });

  it("joins a job listed once per office", async () => {
    const jobs = await read(feed(item(1, pune), item(1, place("Chennai, India")), item(1, pune)));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ location: "Pune, Maharashtra, India", otherLocations: ["Chennai, India"] });
  });

  it("uses the office's name when the company gives no city", async () => {
    const [plum] = await read(feed(item(1, place("Plum, 6th Floor, Primeco Union City, Whitefield"))));
    expect(plum.location).toMatch(/Whitefield, Bengaluru, India$/);
  });

  it("accepts an empty feed, but fails on a missing board or a feed cut short", async () => {
    expect(await read(feed())).toEqual([]);
    await expect(read("err_account_not_found", 404)).rejects.toThrow(/not found/);
    await expect(read(feed(item(1, pune)).slice(0, -12))).rejects.toThrow(/unexpected answer/);
  });
});
