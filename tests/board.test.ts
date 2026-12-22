import { describe, expect, it } from "vitest";
import { ALL_JOBS } from "@/data/jobs";
import { CATEGORY_MAP } from "@/data/categories";
import { filterJobs } from "@/lib/job-filters";
import { boardMatches, boardPage } from "@/lib/jobs/board";
import { PAGE_SIZE, pageNumber, paramGetter, parseJobFilters } from "@/lib/jobs/query";
import { toListItem } from "@/lib/jobs/source";

const get = (qs: string) => {
  const p = new URLSearchParams(qs);
  return (k: string) => p.get(k);
};
const scope = { fitAllowed: false, hasStage: true, hasNotice: true };

describe("reading the board's URL", () => {
  it("ignores filters no job has data for, even from an old link", () => {
    const f = parseJobFilters(get("companyStage=Startup&noticePeriod=Immediate"), { ...scope, hasStage: false, hasNotice: false });
    expect(f.companyStage).toBe("all");
    expect(f.noticePeriod).toBe("all");
    const g = parseJobFilters(get("noticePeriod=Immediate"), scope);
    expect(g.noticePeriod).toBe("Immediate");
  });

  it("falls back from 'best resume match' without a resume, and keeps a track page on its track", () => {
    const locked = CATEGORY_MAP["finance-banking"];
    const f = parseJobFilters(get("sort=ats-match&category=ai-ml-data"), { ...scope, lockedCategory: locked });
    expect(f.sort).toBe("relevance");
    expect(f.category).toBe("finance-banking");
    expect(parseJobFilters(get("sort=ats-match"), { ...scope, fitAllowed: true }).sort).toBe("ats-match");
  });

  it("keeps the page between 1 and the last page", () => {
    expect(pageNumber("9", 40)).toEqual({ page: 3, pageCount: 3 });
    expect(pageNumber("-2", 40)).toEqual({ page: 1, pageCount: 3 });
    expect(pageNumber(null, 0)).toEqual({ page: 1, pageCount: 1 });
    expect(paramGetter({ page: ["2", "5"], q: undefined })("page")).toBe("2");
  });
});

describe("one page of the board from the server", () => {
  it("sends only this page's jobs, slim, with the full count", async () => {
    const board = await boardPage(get("page=2"));
    const all = filterJobs(ALL_JOBS, {});
    expect(board.total).toBe(ALL_JOBS.length);
    expect(board.page).toBe(2);
    expect(board.jobs.map((j) => j.id)).toEqual(all.slice(PAGE_SIZE, 2 * PAGE_SIZE).map((j) => j.id));
    expect(board.jobs.every((j) => j.listOnly && j.responsibilities.length === 0 && !j.descriptionHtml)).toBe(true);
  });

  it("filters on the server and limits a track page to its track", async () => {
    const locked = CATEGORY_MAP["software-cloud-security"];
    const board = await boardPage(get("workMode=Remote&page=99"), locked);
    const expected = ALL_JOBS.filter((j) => j.category === locked.slug && j.workMode === "Remote");
    expect(board.total).toBe(expected.length);
    expect(board.jobs.every((j) => j.category === locked.slug && j.workMode === "Remote")).toBe(true);
    expect(board.page).toBe(Math.max(1, Math.ceil(expected.length / PAGE_SIZE)));
  });

  it("gives every match for ranking by resume match, on a track when asked", async () => {
    const jobs = await boardMatches(get("track=finance-banking&q=analyst"));
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.every((j) => j.category === "finance-banking")).toBe(true);
  });

  it("the slim copy keeps what a list needs", () => {
    const item = toListItem(ALL_JOBS[0]);
    expect(item).toMatchObject({ id: ALL_JOBS[0].id, skills: ALL_JOBS[0].skills, summary: ALL_JOBS[0].summary, listOnly: true });
    expect(item.hiringProcess).toEqual([]);
  });
});
