import { describe, expect, it } from "vitest";
import {
  checkLink,
  classifyPage,
  deadLinkRate,
  linkToCheck,
  pickSample,
  type FetchedPage,
  type LinkCheckJob,
  type LinkCheckResult,
} from "@/lib/ingest/link-check";

function job(over: Partial<LinkCheckJob> = {}): LinkCheckJob {
  return {
    id: "j1",
    sourceSystem: "greenhouse",
    boardId: "zscaler",
    sourceJobId: "5263563007",
    applyUrl: "https://job-boards.greenhouse.io/zscaler/jobs/5263563007",
    sourceUrl: "https://job-boards.greenhouse.io/zscaler/jobs/5263563007",
    ...over,
  };
}

const page = (status: number, finalUrl: string, body = ""): FetchedPage => ({ status, finalUrl, body });

// Each case is what the real page did on 2026-12-22, for a job our run had just closed or still had open.
describe("classifyPage", () => {
  it("Greenhouse: a closed job is sent back to the board with ?error=true", () => {
    const j = job();
    expect(classifyPage(j, j.applyUrl, page(200, "https://job-boards.greenhouse.io/zscaler?error=true")).outcome).toBe("dead");
    expect(classifyPage(j, j.applyUrl, page(200, j.applyUrl)).outcome).toBe("live");
  });

  it("company sites: redirected to the list of openings means closed; keeping the id means open", () => {
    const j = job({
      boardId: "databricks",
      sourceJobId: "8829029002",
      applyUrl: "https://databricks.com/company/careers/open-positions/job?gh_jid=8829029002",
    });
    const closed = page(200, "https://www.databricks.com/company/careers/open-positions");
    expect(classifyPage(j, j.applyUrl, closed)).toMatchObject({ outcome: "dead", reason: "Redirected to the jobs list" });
    // Stripe's search link moves to the job's own page, id kept.
    const s = job({ sourceJobId: "8352489", applyUrl: "https://stripe.com/jobs/search?gh_jid=8352489" });
    const moved = page(200, "https://stripe.com/careers/listing/account-executive-commercial-smb-india/8352489?gh_jid=8352489");
    expect(classifyPage(s, s.applyUrl, moved).outcome).toBe("live");
  });

  it("Lever and Ashby: 404 once closed", () => {
    const lever = job({ sourceSystem: "lever", sourceJobId: "c42f", applyUrl: "https://jobs.lever.co/paytm/c42f/apply" });
    expect(classifyPage(lever, lever.applyUrl, page(404, lever.applyUrl))).toMatchObject({ outcome: "dead", httpStatus: 404 });
    expect(classifyPage(lever, lever.applyUrl, page(410, lever.applyUrl)).outcome).toBe("dead");
  });

  it("SmartRecruiters: the job page says it has expired", () => {
    const sr = job({
      sourceSystem: "smartrecruiters",
      sourceJobId: "6000000001545462",
      sourceUrl: "https://jobs.smartrecruiters.com/SWIGGY/6000000001545462-tele-sales",
    });
    const expired = page(200, sr.sourceUrl, '<h2 class="spl-text-h4">This job has expired</h2>');
    expect(classifyPage(sr, sr.sourceUrl, expired).outcome).toBe("dead");
    // Open pages carry the words "no longer" and "filled" in their scripts; only the expired notice counts.
    const open = page(200, sr.sourceUrl, "<button>I'm interested</button> browser no longer supported; filled=");
    expect(classifyPage(sr, sr.sourceUrl, open).outcome).toBe("live");
  });

  it("Keka: a closed job's page still loads, and says it's gone", () => {
    const k = job({ sourceSystem: "keka", sourceJobId: "101758", applyUrl: "https://zluri.keka.com/careers/jobdetails/101758" });
    const gone = page(200, k.applyUrl, "<h3>The Job posting is not available anymore</h3>");
    expect(classifyPage(k, k.applyUrl, gone).outcome).toBe("dead");
    expect(classifyPage(k, k.applyUrl, page(200, k.applyUrl, "<h1>Senior Product Manager</h1>")).outcome).toBe("live");
  });

  it("blocked, rate-limited and failing pages are unsure, not dead", () => {
    const j = job();
    expect(classifyPage(j, j.applyUrl, page(403, j.applyUrl)).outcome).toBe("unsure");
    expect(classifyPage(j, j.applyUrl, page(429, j.applyUrl)).outcome).toBe("unsure");
    expect(classifyPage(j, j.applyUrl, page(503, j.applyUrl)).outcome).toBe("unsure");
  });
});

describe("linkToCheck", () => {
  it("opens SmartRecruiters' job page, since its apply link refuses automated requests", () => {
    const sr = job({ sourceSystem: "smartrecruiters", applyUrl: "https://x/1-a?oga=true", sourceUrl: "https://x/1-a" });
    expect(linkToCheck(sr)).toBe("https://x/1-a");
    expect(linkToCheck(job())).toBe(job().applyUrl);
  });
});

describe("checkLink on Workday", () => {
  const wd = job({ sourceSystem: "workday", boardId: "visa.wd5/Visa", sourceJobId: "REF1W", sourceUrl: "https://visa.wd5.myworkdayjobs.com/Visa/job/Pune/Analyst_REF1W" });
  it("asks for the job's own record, since the page loads either way", async () => {
    const asked: string[] = [];
    const answer = (status: number) => async (url: string) => (asked.push(url), page(status, url));
    expect((await checkLink(wd, answer(404))).outcome).toBe("dead");
    expect((await checkLink(wd, answer(200))).outcome).toBe("live");
    expect((await checkLink(wd, answer(429))).outcome).toBe("unsure");
    expect(asked[0]).toBe("https://visa.wd5.myworkdayjobs.com/wday/cxs/visa/Visa/job/Pune/Analyst_REF1W");
  });
});

describe("checkLink", () => {
  const okta = job({
    boardId: "okta",
    sourceJobId: "8312605",
    applyUrl: "https://www.okta.com/company/careers/job-listing/?gh_jid=8312605",
  });
  const api = "https://boards-api.greenhouse.io/v1/boards/okta/jobs/8312605";

  it("asks Greenhouse when a company page loads the same either way", async () => {
    const asked: string[] = [];
    const fetchPage = async (url: string) => {
      asked.push(url);
      return url === api ? page(404, url) : page(200, url, "<title>Job Listing</title>");
    };
    expect(await checkLink(okta, fetchPage)).toMatchObject({ outcome: "dead", httpStatus: 200 });
    expect(asked).toEqual([okta.applyUrl, api]);

    const stillThere = async (url: string) => page(200, url);
    expect((await checkLink(okta, stillThere)).outcome).toBe("live");
  });

  it("asks Greenhouse when a company page blocks us; still unsure if Greenhouse has the job", async () => {
    const blocked = async (url: string) => (url === api ? page(200, url) : page(403, url));
    expect(await checkLink(okta, blocked)).toMatchObject({ outcome: "unsure", reason: "Blocked (403)" });
    const gone = async (url: string) => (url === api ? page(404, url) : page(403, url));
    expect((await checkLink(okta, gone)).outcome).toBe("dead");
  });

  it("doesn't ask Greenhouse about its own hosted pages", async () => {
    const asked: string[] = [];
    const j = job();
    await checkLink(j, async (url) => {
      asked.push(url);
      return page(200, url);
    });
    expect(asked).toEqual([j.applyUrl]);
  });

  it("a timeout is unsure", async () => {
    const r = await checkLink(job(), async () => {
      throw new Error("The operation was aborted due to timeout");
    });
    expect(r).toMatchObject({ outcome: "unsure", httpStatus: null, reason: "Timed out" });
  });
});

describe("pickSample and deadLinkRate", () => {
  it("picks n distinct items, or all when there are fewer", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const s = pickSample(items, 50);
    expect(new Set(s).size).toBe(50);
    expect(pickSample([1, 2, 3], 50).sort()).toEqual([1, 2, 3]);
  });

  it("leaves unsure links out of the rate", () => {
    const r = (outcome: LinkCheckResult["outcome"]): LinkCheckResult => ({
      jobId: "x",
      sourceSystem: "lever",
      url: "u",
      outcome,
      httpStatus: 200,
      reason: "",
    });
    expect(deadLinkRate([r("live"), r("live"), r("live"), r("dead"), r("unsure")])).toBe(25);
    expect(deadLinkRate([r("unsure")])).toBeNull();
  });
});
