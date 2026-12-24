import { describe, expect, it } from "vitest";
import { goodRun } from "@/lib/ingest/already-ran";

const run = (run_id: string, ok: number, failed = 0) => [
  ...Array.from({ length: ok }, () => ({ run_id, ok: true })),
  ...Array.from({ length: failed }, () => ({ run_id, ok: false })),
];

describe("goodRun (does the backup run skip itself?)", () => {
  it("skips after a run that read nearly every company", () => {
    expect(goodRun(run("a", 90), 90)).toEqual({ runId: "a", ok: 90 });
    expect(goodRun(run("a", 81, 9), 90)?.ok).toBe(81);
  });
  it("goes ahead when nothing ran, the run was cut short, or many boards failed", () => {
    expect(goodRun([], 90)).toBeNull();
    expect(goodRun(run("a", 40), 90)).toBeNull();
    expect(goodRun(run("a", 80, 10), 90)).toBeNull();
  });
  it("doesn't add two half runs together", () => {
    expect(goodRun([...run("a", 50), ...run("b", 50)], 90)).toBeNull();
  });
  it("goes ahead when there are no companies to compare with", () => {
    expect(goodRun(run("a", 1), 0)).toBeNull();
  });
});
