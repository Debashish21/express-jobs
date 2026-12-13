import { describe, expect, it } from "vitest";
import { handleMcpMessage } from "@/lib/mcp/server";
import { buildInterviewPrep, listingsAt, roundKind } from "@/lib/interview-prep";

const call = (args: Record<string, unknown>) =>
  handleMcpMessage(
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "interview_prep", arguments: args } },
    "https://example.test",
  ) as { result: { content: { text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean } };

describe("interview prep", () => {
  it("classifies rounds by name", () => {
    expect(roundKind("Online DSA & Machine Coding")).toBe("coding");
    expect(roundKind("Valuation Modeling Test")).toBe("finance");
    expect(roundKind("Partner Case + PEI")).toBe("case");
    expect(roundKind("Portfolio Review")).toBe("design");
    expect(roundKind("Hiring Manager")).toBe("behavioural");
  });

  it("uses the listing's own rounds when the company is hiring here", () => {
    expect(listingsAt("bain").length).toBeGreaterThan(0);
    const prep = buildInterviewPrep({ company: "Bain" });
    expect(prep.basis).toBe("listing");
    expect(prep.rounds.map((r) => r.name).slice(0, prep.job!.hiringProcess.length)).toEqual(prep.job!.hiringProcess);
    expect(prep.rounds.some((r) => r.kind === "case")).toBe(true);
    for (const r of prep.rounds) expect(r.practice).toHaveLength(3);
  });

  it("falls back to the employer type for companies not listed", () => {
    const google = buildInterviewPrep({ company: "Google" });
    expect(google.basis).toBe("employer-type");
    expect(google.openRoles).toHaveLength(0);
    expect(google.rounds.map((r) => r.kind)).toContain("system-design");
    const pm = buildInterviewPrep({ company: "Google", role: "Product Manager" });
    expect(pm.basis).toBe("role");
    expect(pm.rounds.map((r) => r.kind)).toContain("product");
  });

  it("answers over MCP, says the questions are practice, and validates input", () => {
    const res = call({ company: "Razorpay", role: "full-stack engineer" });
    expect(res.result.isError).toBeUndefined();
    expect(res.result.content[0].text).toMatch(/not questions reported from real interviews/);
    expect(res.result.structuredContent?.basis).toBe("listing");
    expect(call({}).result.isError).toBe(true);
  });
});
