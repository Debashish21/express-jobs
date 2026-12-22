import { describe, expect, it } from "vitest";
import { checkedAgo, checkedOn, closedOnDate, sourceLine } from "@/lib/liveness";
import type { JobListing } from "@/types/portal";

const seen = "2026-12-22T00:30:00.000Z"; // 06:00 IST, the daily run
const at = (iso: string) => Date.parse(iso);

describe("checkedAgo", () => {
  it("counts hours, then days, since the run last saw the job", () => {
    expect(checkedAgo(seen, at("2026-12-22T00:50:00Z"))).toBe("Checked just now");
    expect(checkedAgo(seen, at("2026-12-22T05:45:00Z"))).toBe("Checked 5 h ago");
    expect(checkedAgo(seen, at("2026-12-23T00:29:00Z"))).toBe("Checked 23 h ago");
    expect(checkedAgo(seen, at("2026-12-23T01:00:00Z"))).toBe("Checked 1 day ago");
    expect(checkedAgo(seen, at("2026-12-25T01:00:00Z"))).toBe("Checked 3 days ago");
  });

  it("reads the database's +00:00 dates, and never goes negative", () => {
    expect(checkedAgo("2026-12-22 00:30:00+00", at("2026-12-22T03:31:00Z"))).toBe("Checked 3 h ago");
    expect(checkedAgo(seen, at("2026-12-21T00:00:00Z"))).toBe("Checked just now");
    expect(checkedAgo("not a date", Date.now())).toBe("");
  });
});

describe("dates in India time", () => {
  it("says the day in IST, not UTC", () => {
    // 20:00 UTC on the 22nd is 01:30 on the 23rd in India.
    expect(checkedOn("2026-12-22T20:00:00Z")).toBe("Checked 23 Dec");
    expect(closedOnDate("2026-12-22T12:27:22.015+00:00")).toBe("22 Dec 2026");
  });
});

describe("sourceLine", () => {
  const src = (system: JobListing["source"]["system"]) => ({
    company: "Stripe",
    source: { system, boardId: "stripe", sourceJobId: "1", url: "u", companyDomain: "stripe.com" },
  });
  it("names the hiring system, or the careers page, and nothing for samples", () => {
    expect(sourceLine(src("greenhouse"))).toBe("From Stripe’s Greenhouse board");
    expect(sourceLine(src("smartrecruiters"))).toBe("From Stripe’s SmartRecruiters board");
    expect(sourceLine(src("careers-page"))).toBe("From Stripe’s careers page");
    expect(sourceLine(src("sample"))).toBe("");
  });
});
