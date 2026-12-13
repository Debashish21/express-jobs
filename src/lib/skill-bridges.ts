import type { CategorySlug, JobListing } from "@/types/portal";

/**
 * "Where do my skills carry over?" Each sub-role is described by the skills its listings ask for.
 * A move from A to B is scored by how much of B's skill set A already covers, with every skill
 * weighted by how rare it is (inverse document frequency): sharing Excel says little, sharing
 * Figma or SQL says a lot.
 */

export interface RoleProfile {
  subRole: string;
  category: CategorySlug;
  openCount: number;
  /** Display spelling, keyed by lowercase skill. */
  skills: Map<string, string>;
}

export interface SkillBridge {
  from: string;
  to: RoleProfile;
  /** Share of the target role's weighted skills the source already has, 0–100, rounded to 5. */
  coveragePct: number;
  shared: string[];
  toLearn: string[];
  sameTrack: boolean;
}

export function buildRoleProfiles(jobs: JobListing[]): RoleProfile[] {
  const bySub = new Map<string, RoleProfile>();
  for (const job of jobs) {
    const profile = bySub.get(job.subRole) ?? { subRole: job.subRole, category: job.category, openCount: 0, skills: new Map() };
    profile.openCount += 1;
    for (const skill of job.skills) {
      const key = skill.toLowerCase();
      if (!profile.skills.has(key)) profile.skills.set(key, skill);
    }
    bySub.set(job.subRole, profile);
  }
  return [...bySub.values()];
}

function idfWeights(profiles: RoleProfile[]) {
  const df = new Map<string, number>();
  for (const p of profiles) for (const s of p.skills.keys()) df.set(s, (df.get(s) ?? 0) + 1);
  const n = profiles.length;
  const weights = new Map<string, number>();
  // +1 keeps a skill every role shares from weighing zero.
  for (const [s, count] of df) weights.set(s, Math.log(n / count) + 1);
  return weights;
}

export const MIN_COVERAGE_PCT = 20;

export function computeBridges(profiles: RoleProfile[], fromSubRole: string, limit = 4): SkillBridge[] {
  const from = profiles.find((p) => p.subRole === fromSubRole);
  if (!from) return [];
  const w = idfWeights(profiles);
  const weight = (s: string) => w.get(s) ?? 1;
  const byWeight = (a: string, b: string) => weight(b) - weight(a) || a.localeCompare(b);

  return profiles
    .filter((p) => p.subRole !== from.subRole)
    .map((to) => {
      const targetSkills = [...to.skills.keys()];
      const shared = targetSkills.filter((s) => from.skills.has(s)).sort(byWeight);
      const missing = targetSkills.filter((s) => !from.skills.has(s)).sort(byWeight);
      const total = targetSkills.reduce((sum, s) => sum + weight(s), 0);
      const covered = shared.reduce((sum, s) => sum + weight(s), 0);
      return {
        from: from.subRole,
        to,
        coveragePct: total === 0 ? 0 : Math.round(((covered / total) * 100) / 5) * 5,
        shared: shared.map((s) => to.skills.get(s) ?? s),
        toLearn: missing.map((s) => to.skills.get(s) ?? s),
        sameTrack: to.category === from.category,
      };
    })
    // Under a fifth of the skills in common is a career change, not a move; leave those out.
    .filter((b) => b.shared.length > 0 && b.coveragePct >= MIN_COVERAGE_PCT)
    .sort((a, b) => b.coveragePct - a.coveragePct || b.to.openCount - a.to.openCount || a.to.subRole.localeCompare(b.to.subRole))
    .slice(0, limit);
}
