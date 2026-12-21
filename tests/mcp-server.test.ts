import { describe, expect, it } from "vitest";
import { handleMcpMessage, TOOLS } from "@/lib/mcp/server";
import { computeHiringPatterns } from "@/lib/hiring-patterns";
import { ALL_JOBS } from "@/data/jobs";
import { SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";
import { jobAgeDays } from "@/lib/job-meta";

const ORIGIN = "https://example.test";
const call = (name: string, args: Record<string, unknown>) =>
  handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ORIGIN) as {
    result: { content: { text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
  };

describe("MCP server", () => {
  it("negotiates the protocol version and lists tools", () => {
    const init = handleMcpMessage({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18" } }, ORIGIN);
    expect(init?.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "express-jobs" } });
    const unknown = handleMcpMessage({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "1999-01-01" } }, ORIGIN);
    expect((unknown?.result as { protocolVersion: string }).protocolVersion).toBe("2025-11-25");
    const list = handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" }, ORIGIN);
    expect((list?.result as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
  });

  it("does not answer notifications and rejects unknown methods", () => {
    expect(handleMcpMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, ORIGIN)).toBeNull();
    expect(handleMcpMessage({ jsonrpc: "2.0", id: 9, method: "nope" }, ORIGIN)?.error?.code).toBe(-32601);
    expect(handleMcpMessage({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "nope" } }, ORIGIN)?.error?.code).toBe(-32602);
  });

  it("searches with filters and links back to the listing", () => {
    const res = call("search_jobs", { track: "product-design", city: "Remote (India)", sort: "newest" });
    const jobs = res.result.structuredContent?.jobs as { city: string; url: string; salary: string }[];
    expect(jobs.length).toBeGreaterThan(0);
    for (const j of jobs) {
      expect(j.city).toBe("Remote (India)");
      expect(j.url.startsWith(`${ORIGIN}/jobs/product-design/`)).toBe(true);
      expect(j.salary).toMatch(/LPA$/);
    }
  });

  it("reports bad input inside the result so the model can retry", () => {
    expect(call("search_jobs", { city: "Atlantis" }).result.isError).toBe(true);
    expect(call("get_job", { job: "no-such-role" }).result.isError).toBe(true);
    expect(call("check_resume_fit", { resume_text: "x" }).result.isError).toBe(true);
  });

  it("returns the full listing and scores a resume against it", () => {
    const slug = ALL_JOBS[0].slug;
    expect(call("get_job", { job: slug }).result.content[0].text).toContain(ALL_JOBS[0].title);
    const fit = call("check_resume_fit", { resume_text: SAMPLE_RESUME_TEXT, job: slug }).result.structuredContent!;
    expect(fit.score).toBeGreaterThan(0);
    expect(fit.score).toBeLessThanOrEqual(100);
    expect(Array.isArray(fit.missing_critical_skills)).toBe(true);
  });
});

describe("hiring patterns", () => {
  it("counts every listing in the window exactly once across the weekly buckets", () => {
    const p = computeHiringPatterns(ALL_JOBS);
    const inWindow = ALL_JOBS.filter((j) => jobAgeDays(j) < 28).length;
    expect(p.weeks.reduce((s, w) => s + w.count, 0)).toBe(inWindow);
    expect(p.weeks.at(-1)?.label).toBe("This week");
    expect(p.tracks.reduce((s, t) => s + t.total, 0)).toBe(p.total);
    expect(p.hottestTrack.thisWeek).toBe(Math.max(...p.tracks.map((t) => t.thisWeek)));
  });
});
