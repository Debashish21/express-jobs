import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPANY_DOMAINS } from "@/data/company-domains";
import { ALL_JOBS } from "@/data/jobs";
import { fitJobFor, homeExamples, remoteExample } from "@/lib/home/examples";
import { spreadCompanies } from "@/lib/home/pick";
import { cityCards, hiringCompanies, openings } from "@/lib/home/sections";
import { buildSentenceData, comboKey, PLACES, TRACKS } from "@/lib/home/sentence";
import { siteCounts } from "@/lib/jobs/source";
import type { JobListing } from "@/types/portal";

/** Shaped like the real listings: no pay, no notice terms, nothing featured. */
const real = (over: Partial<JobListing>): JobListing => ({
  ...ALL_JOBS[0],
  salary: null,
  notice: null,
  featured: undefined,
  category: "software-cloud-security",
  city: "Bengaluru",
  workMode: "On-site",
  ...over,
});
const REAL = [
  ...Array.from({ length: 8 }, (_, i) => real({ id: `b${i}`, slug: `b${i}`, company: "Bosch" })),
  real({ id: "o1", slug: "o1", company: "Okta" }),
  real({ id: "s1", slug: "s1", company: "Stripe", city: "Remote (India)", workMode: "Remote" }),
  real({ id: "x1", slug: "x1", company: "Paytm", city: "Other cities", category: "finance-banking" }),
  real({ id: "x2", slug: "x2", company: "Paytm", city: "Other cities", category: "finance-banking" }),
];

describe("company logos", () => {
  it("knows the site of every company we read", () => {
    const [head, ...rows] = readFileSync("data/companies.csv", "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
    const name = head.indexOf("name");
    expect(rows.map((r) => r[name]).filter((c) => !COMPANY_DOMAINS[c])).toEqual([]);
  });
});

describe("home page data", () => {
  it("doesn't let one big employer fill a short list", () => {
    expect(spreadCompanies(REAL).slice(0, 4).map((j) => j.company)).toEqual(["Bosch", "Okta", "Stripe", "Paytm"]);
    expect(spreadCompanies(REAL)).toHaveLength(REAL.length);
  });

  it("shows the newest roles when nothing is featured, and counts every role", () => {
    const o = openings(REAL);
    expect(o.featured).toBe(false);
    expect(o.tabs[0].jobs).toHaveLength(5);
    expect(o.tabs[0].total).toBe(REAL.length);
    expect(o.tabs.find((t) => t.value === "finance-banking")).toMatchObject({ total: 2 });
    expect(openings(ALL_JOBS).featured).toBe(true);
  });

  it("puts Other cities last and names the biggest employers first", () => {
    const cities = cityCards(REAL);
    expect(cities.at(-1)?.city).toBe("Other cities");
    expect(cities[0]).toMatchObject({ city: "Bengaluru", openCount: 9, companies: ["Bosch", "Okta"], companyCount: 2 });
    expect(hiringCompanies(REAL)[0]).toBe("Bosch");
  });

  it("only offers 'starting this month' when listings state notice terms", () => {
    expect(buildSentenceData(REAL).goals).toEqual(["fresher", "ats"]);
    expect(buildSentenceData(ALL_JOBS).goals).toContain("immediate");
  });

  it("has an answer for every sentence, with exact matches first", () => {
    const data = buildSentenceData(REAL);
    for (const t of TRACKS)
      for (const p of PLACES)
        for (const g of data.goals)
          for (const r of data.matches[comboKey(t.slug, p.city, g)].rows) expect(data.jobs[r.jobId]).toBeDefined();
    const remote = data.matches[comboKey("software-cloud-security", "Remote (India)", "ats")];
    expect(remote.exactCount).toBe(1);
    expect(remote.rows[0]).toEqual({ jobId: "s1", miss: null });
    expect(remote.rows.slice(1).every((r) => r.miss === "Not remote")).toBe(true);
  });

  it("promises best paid only when listings state pay", () => {
    expect(remoteExample(REAL, 3).order).toBe("newest first");
    expect(remoteExample(ALL_JOBS, 3).order).toBe("best paid first");
  });

  it("still builds with no jobs at all", async () => {
    expect(fitJobFor([])).toBeUndefined();
    const { demo, askAi, resume } = await homeExamples([]);
    expect([demo.length, askAi.length, resume]).toEqual([1, 1, null]);
    expect(buildSentenceData([]).goals).toEqual(["fresher", "ats"]);
    expect(cityCards([])).toEqual([]);
  });

  it("counts the sample jobs for the menu", async () => {
    expect((await siteCounts())?.open).toBe(ALL_JOBS.length);
  });
});
