import { describe, expect, it } from "vitest";
import { ALL_JOBS } from "@/data/jobs";
import { buildRoleProfiles, computeBridges, MIN_COVERAGE_PCT } from "@/lib/skill-bridges";

describe("skill bridges", () => {
  const profiles = buildRoleProfiles(ALL_JOBS);

  it("profiles every sub-role with listings", () => {
    expect(profiles.reduce((n, p) => n + p.openCount, 0)).toBe(ALL_JOBS.length);
  });

  it("ranks moves by coverage, never the role itself, never below the floor", () => {
    const bridges = computeBridges(profiles, "Data Analyst");
    expect(bridges.length).toBeGreaterThan(0);
    for (const b of bridges) {
      expect(b.to.subRole).not.toBe("Data Analyst");
      expect(b.coveragePct).toBeGreaterThanOrEqual(MIN_COVERAGE_PCT);
      expect(b.shared.length).toBeGreaterThan(0);
    }
    const pcts = bridges.map((b) => b.coveragePct);
    expect([...pcts].sort((a, b) => b - a)).toEqual(pcts);
  });

  it("returns nothing for an unknown role", () => {
    expect(computeBridges(profiles, "Astronaut")).toEqual([]);
  });
});
