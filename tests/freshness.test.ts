import { describe, expect, it } from "vitest";
import { ALL_JOBS } from "@/data/jobs";
import { freshnessOf, openFor, postedPhrase, repostFinder } from "@/lib/freshness";
import { daysBetween } from "@/lib/job-meta";
import type { JobListing } from "@/types/portal";

const seen = "2026-12-23T00:30:00Z"; // 06:00 IST, the daily run
const now = Date.parse("2026-12-23T09:00:00Z");
const job = (over: Partial<JobListing> = {}): JobListing => ({
  ...ALL_JOBS[0],
  source: { ...ALL_JOBS[0].source, system: "greenhouse" },
  status: "open",
  postedAt: "2026-12-20T06:00:00Z",
  firstSeenAt: "2026-12-21T00:30:00Z",
  lastSeenAt: seen,
  ...over,
});
const tier = (over: Partial<JobListing>, at = now) => freshnessOf(job(over), at).tier;
const posted = (date: string) => ({ postedAt: `${date}T06:00:00Z`, firstSeenAt: `${date}T07:00:00Z` });

describe("the freshness ladder", () => {
  it("moves up at 8, 46 and 91 days", () => {
    expect(tier(posted("2026-12-23"))).toBe("fresh");
    expect(tier(posted("2026-12-16"))).toBe("fresh"); // 7
    expect(tier(posted("2026-12-15"))).toBe("active"); // 8
    expect(tier(posted("2026-11-08"))).toBe("active"); // 45
    expect(tier(posted("2026-11-07"))).toBe("while"); // 46
    expect(tier(posted("2026-09-24"))).toBe("while"); // 90
    expect(tier(posted("2026-09-23"))).toBe("long"); // 91
  });

  it("stamps only jobs seen today, in India time", () => {
    expect(tier({}, Date.parse("2026-12-23T18:29:00Z"))).toBe("fresh"); // 23:59 IST
    expect(tier({}, Date.parse("2026-12-23T18:31:00Z"))).toBe("active"); // 00:01 IST the next day
  });

  it("never stamps closed jobs, reposts, samples, jobs with no posting date, or old jobs with a new date", () => {
    expect(tier({ status: "closed" })).toBe("active");
    expect(tier({ repost: true })).toBe("active");
    expect(tier({ source: ALL_JOBS[0].source })).toBe("active");
    expect(tier({ postedAt: null })).toBe("active");
    expect(tier({ firstSeenAt: "2026-11-01T00:30:00Z" })).toBe("while");
  });

  it("words ages without overstating them", () => {
    expect(openFor(46)).toBe("Open 6+ weeks");
    expect(openFor(60)).toBe("Open 2+ months");
    expect(openFor(149)).toBe("Open 4+ months");
    expect([0, 1, 3].map(postedPhrase)).toEqual(["Posted today", "Posted yesterday", "Posted 3 days ago"]);
    // 23:00 one evening to 06:00 the next morning is "yesterday", not "today".
    expect(daysBetween("2026-12-22T17:30:00Z", seen)).toBe(1);
  });
});

describe("reposts", () => {
  // Real case, 2026-12-22: Bosch closed this job and posted it again the same day.
  const old = {
    company: "Bosch", title: "ECT2_TestAutomation_8+years_", city: "Bengaluru" as const,
    postedAt: "2026-12-16T05:02:13Z", firstSeenAt: "2026-12-21T20:45:05Z", closedAt: "2026-12-22T07:43:41Z",
  };
  const fresh = job({
    company: "Bosch", title: "ECT2 TestAutomation 8+years", city: "Bengaluru",
    postedAt: "2026-12-22T07:19:54Z", firstSeenAt: "2026-12-22T07:43:41Z",
  });

  it("finds a job that replaced a closed one", () => {
    expect(repostFinder([old])(fresh)).toBe(true);
  });

  it("leaves other cities, titles and companies alone, and a sister opening that closes later", () => {
    const isRepost = repostFinder([old]);
    expect(isRepost({ ...fresh, city: "Pune" })).toBe(false);
    expect(isRepost({ ...fresh, title: "Test Lead" })).toBe(false);
    expect(isRepost({ ...fresh, company: "Swiggy" })).toBe(false);
    expect(repostFinder([{ ...old, closedAt: "2026-12-27T00:30:00Z" }])(fresh)).toBe(false);
    expect(repostFinder([{ ...old, postedAt: "2026-12-22T09:00:00Z" }])(fresh)).toBe(false);
  });
});
