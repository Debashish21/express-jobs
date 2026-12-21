import { describe, expect, it } from "vitest";
import { FRESHER_TITLE_RE, isIndiaLocation } from "@/lib/ingest/india";

describe("isIndiaLocation", () => {
  it.each([
    "Bengaluru", "Bangalore, Karnataka", "Remote - India", "Gurgaon", "Noida, Uttar Pradesh",
    "Hyderabad, Telangana, India", "IN", "New Delhi", "Pune / Remote", "Mumbai, Maharashtra",
  ])("accepts %s", (loc) => expect(isIndiaLocation(loc)).toBe(true));

  it.each([
    "Indianapolis, IN, United States", "Indiana", "San Francisco, CA", "London", "Remote - US",
    "Singapore", "", "Kampune",
  ])("rejects %s", (loc) => expect(isIndiaLocation(loc)).toBe(false));

  it("checks every part given", () => {
    expect(isIndiaLocation("Remote", null, "India")).toBe(true);
  });
});

describe("FRESHER_TITLE_RE", () => {
  it.each(["Software Engineering Intern", "SDE-1, Backend", "Graduate Engineer Trainee", "Junior Data Analyst", "Associate Software Engineer"])(
    "matches %s", (t) => expect(FRESHER_TITLE_RE.test(t)).toBe(true));
  it.each(["Senior Staff Engineer", "Engineering Manager", "Internal Audit Lead"])(
    "skips %s", (t) => expect(FRESHER_TITLE_RE.test(t)).toBe(false));
});

import { parseCsv } from "../scripts/registry/sync";

describe("parseCsv", () => {
  it("reads quoted cells with commas and quotes", () => {
    expect(parseCsv('name,loc\nAcme,"Pune, India"\n"Say ""hi""",x\n')).toEqual([
      { name: "Acme", loc: "Pune, India" },
      { name: 'Say "hi"', loc: "x" },
    ]);
  });
});

import { detectAts } from "../scripts/registry/detect";

describe("detectAts", () => {
  it.each([
    ['<a href="https://boards.greenhouse.io/acmeindia/jobs/123">', "greenhouse", "acmeindia"],
    ['<script src="https://boards.greenhouse.io/embed/job_board?for=acme">', "greenhouse", "acme"],
    ['<a href="https://jobs.lever.co/paytm">', "lever", "paytm"],
    ['<iframe src="https://jobs.ashbyhq.com/sarvam">', "ashby", "sarvam"],
    ['<a href="https://careers.smartrecruiters.com/Freshworks">', "smartrecruiters", "Freshworks"],
    ['<a href="https://acme.keka.com/careers/">', "keka", "acme"],
  ])("finds %s", (html, system, boardId) => expect(detectAts(html)).toEqual({ system, boardId }));

  it("falls back to job markup, then to nothing", () => {
    expect(detectAts('<script type="application/ld+json">{"@type": "JobPosting"}</script>')).toEqual({ system: "careers-page", boardId: null });
    expect(detectAts("<p>No jobs here</p>")).toBeNull();
  });
});
