import { describe, expect, it } from "vitest";
import type { PageView } from "../scripts/registry/browser";
import { detectAts } from "../scripts/registry/detect";
import { jobListLink, readPage } from "../scripts/registry/scan";

const page = (over: Partial<PageView>): PageView => ({ url: "https://acme.test/careers", html: "", links: [], calls: [], ...over });
const link = (url: string, text = "") => ({ url, text });

describe("reading a careers page's calls", () => {
  it("finds the board in a link added after load, or in a background call", () => {
    expect(readPage(page({ links: [link("https://jobs.smartrecruiters.com/PHONEPELIMITED/1000-ccm")] }))).toMatchObject({ system: "smartrecruiters", boardId: "PHONEPELIMITED" });
    expect(readPage(page({ calls: [{ url: "https://api.lever.co/v0/postings/acme?mode=json", data: true }] }))).toMatchObject({ system: "lever", boardId: "acme" });
    expect(readPage(page({ calls: [{ url: "https://api.ashbyhq.com/posting-api/job-board/Acme", data: true }] }))).toMatchObject({ system: "ashby", boardId: "Acme" });
  });

  it("reads greenhouse embeds, and looks past ids that aren't a board", () => {
    expect(detectAts("https://boards.greenhouse.io/embed/job_board/js?for=acme")).toEqual({ system: "greenhouse", boardId: "acme" });
    expect(detectAts("https://cdn.keka.com/careers https://acme.keka.com/careers")).toEqual({ system: "keka", boardId: "acme" });
  });

  it("names a system we don't read from addresses, not from page text", () => {
    expect(readPage(page({ url: "https://app.pyjamahr.com/careers" }))).toMatchObject({ system: "other:pyjamahr" });
    expect(readPage(page({ html: "<p>We integrate with bamboohr.com</p>" }))).toBeNull();
  });

  it("notes a company's own job API, but not trackers or page files", () => {
    expect(readPage(page({ calls: [{ url: "https://joinus.acme.test/api/careerJobOpening?x=1", data: true }] }))).toMatchObject({ system: "own-api", evidence: "https://joinus.acme.test/api/careerJobOpening" });
    expect(readPage(page({ calls: [{ url: "https://acme.test/careers/hero.json", data: true }, { url: "https://www.google.com/collect/careers", data: true }] }))).toBeNull();
  });

  it("picks the link to the job list, never LinkedIn or the page itself", () => {
    const links = [link("https://acme.test/about", "About"), link("https://linkedin.com/company/acme/jobs", "View jobs"), link("https://acme.test/careers#jobs", "View openings"), link("https://acme.test/careers/job-openings", "See open positions")];
    expect(jobListLink(page({ links }))).toBe("https://acme.test/careers/job-openings");
    expect(jobListLink(page({ links: links.slice(0, 3) }))).toBeNull();
  });
});
