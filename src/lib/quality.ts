import { groupCopies } from "@/lib/jobs/copies";

/**
 * The numbers behind the quality report (S0.12), from what the daily run already saves. Pure, so it
 * can be tested; `quality-data.ts` reads the rows.
 */
export interface RunRow {
  runId: string;
  companyId: string;
  startedAt: string;
  finishedAt: string | null;
  ok: boolean | null;
  created: number;
  closed: number;
  error: string | null;
}

export interface LinkRow {
  jobId: string;
  checkedAt: string;
  outcome: "live" | "dead" | "unsure";
  url: string;
  reason: string;
}

export interface QualityJob {
  id: string;
  companyId: string;
  company: string;
  system: string;
  category: string;
  noSummary: boolean;
  noDuties: boolean;
  noRequirements: boolean;
  statedSalary: boolean;
  statedNotice: boolean;
  noExperience: boolean;
  waitingForAi: boolean;
  postedAt: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  duplicateOf: string | null;
}

/** A job that has closed: enough to count how many were open on an earlier day. */
export interface PastJob {
  firstSeenAt: string;
  closedAt: string;
}

export interface QualityInput {
  now: number;
  companies: { id: string; name: string }[];
  open: QualityJob[];
  past: PastJob[];
  runs: RunRow[];
  links: LinkRow[];
}

const DAY_MS = 86_400_000;
const IST_MS = 5.5 * 60 * 60 * 1000;
/** The calendar day in India, as "2026-12-24". */
export const istDate = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 10);

export const DEAD_LINK_GOAL = 0.02;
export const TREND_DAYS = 7;

export interface DayRow {
  date: string;
  /** Start times of the day's runs, earliest first. */
  runs: string[];
  created: number;
  closed: number;
  openAtEnd: number;
  linksLive: number;
  linksDead: number;
  linksUnsure: number;
  /** Null when no link was settled either way that day. */
  deadRate: number | null;
  failedCompanies: string[];
  /** Did the day have a run, and dead links under the goal? Counts towards S0.6's seven days. */
  good: boolean;
}

export interface CompanyRow {
  id: string;
  name: string;
  open: number;
  noDuties: number;
  noRequirements: number;
  noSummary: number;
  copies: number;
  /** What went wrong in the latest run: a failed board, or a held closing. */
  problem: string | null;
}

export function qualityReport({ now, companies, open, past, runs, links }: QualityInput) {
  const nameOf = new Map(companies.map((c) => [c.id, c.name]));

  const days: DayRow[] = [];
  for (let back = 0; back < TREND_DAYS; back += 1) {
    const date = istDate(now - back * DAY_MS);
    const end = Date.parse(`${date}T00:00:00+05:30`) + DAY_MS;
    const dayRuns = runs.filter((r) => istDate(Date.parse(r.startedAt)) === date);
    const starts = new Map<string, string>();
    for (const r of dayRuns) {
      const so = starts.get(r.runId);
      if (!so || Date.parse(r.startedAt) < Date.parse(so)) starts.set(r.runId, r.startedAt);
    }
    const dayLinks = links.filter((l) => istDate(Date.parse(l.checkedAt)) === date);
    const count = (o: LinkRow["outcome"]) => dayLinks.filter((l) => l.outcome === o).length;
    const live = count("live");
    const dead = count("dead");
    const deadRate = live + dead > 0 ? dead / (live + dead) : null;
    const seenBy = (iso: string) => Date.parse(iso) < end;
    days.push({
      date,
      runs: [...starts.values()].sort((a, b) => Date.parse(a) - Date.parse(b)),
      created: dayRuns.reduce((n, r) => n + r.created, 0),
      closed: dayRuns.reduce((n, r) => n + r.closed, 0),
      openAtEnd:
        open.filter((j) => seenBy(j.firstSeenAt)).length +
        past.filter((j) => seenBy(j.firstSeenAt) && !seenBy(j.closedAt)).length,
      linksLive: live,
      linksDead: dead,
      linksUnsure: count("unsure"),
      deadRate,
      failedCompanies: [...new Set(dayRuns.filter((r) => !r.ok).map((r) => nameOf.get(r.companyId) ?? "Unknown"))].sort(),
      good: starts.size > 0 && deadRate !== null && deadRate < DEAD_LINK_GOAL,
    });
  }

  // Good days in a row up to today; a day still waiting for its run doesn't break the streak.
  let goodDays = 0;
  for (const [i, d] of days.entries()) {
    if (d.good) goodDays += 1;
    else if (i > 0 || d.runs.length > 0) break;
  }

  const shown = groupCopies(open);
  const lastRunOf = new Map<string, RunRow>();
  for (const r of runs) {
    const so = lastRunOf.get(r.companyId);
    if (!so || Date.parse(r.startedAt) > Date.parse(so.startedAt)) lastRunOf.set(r.companyId, r);
  }
  const jobsOf = new Map<string, QualityJob[]>();
  for (const j of open) jobsOf.set(j.companyId, [...(jobsOf.get(j.companyId) ?? []), j]);

  const companyRows: CompanyRow[] = companies.map(({ id, name }) => {
    const jobs = jobsOf.get(id) ?? [];
    return {
      id,
      name,
      open: jobs.length,
      noDuties: jobs.filter((j) => j.noDuties).length,
      noRequirements: jobs.filter((j) => j.noRequirements).length,
      noSummary: jobs.filter((j) => j.noSummary).length,
      copies: jobs.filter((j) => !shown.has(j.id)).length,
      problem: lastRunOf.get(id)?.error ?? null,
    };
  });
  // The most missing sections first: that's where one new rule helps most.
  const missing = (c: CompanyRow) => c.noDuties + c.noRequirements + c.noSummary;
  companyRows.sort((a, b) => Number(b.problem !== null) - Number(a.problem !== null) || missing(b) - missing(a) || a.name.localeCompare(b.name));

  const tally = (key: (j: QualityJob) => string) => {
    const out = new Map<string, number>();
    for (const j of open) out.set(key(j), (out.get(key(j)) ?? 0) + 1);
    return [...out].sort((a, b) => b[1] - a[1]);
  };
  const many = (test: (j: QualityJob) => boolean) => open.filter(test).length;

  return {
    openListings: open.length,
    shownJobs: shown.size,
    copies: open.length - shown.size,
    companiesHiring: jobsOf.size,
    companiesTracked: companies.length,
    unseen: many((j) => now - Date.parse(j.lastSeenAt) > DAY_MS),
    noDuties: many((j) => j.noDuties),
    noRequirements: many((j) => j.noRequirements),
    noSummary: many((j) => j.noSummary),
    noExperience: many((j) => j.noExperience),
    unclassified: many((j) => j.category === "other"),
    waitingForAi: many((j) => j.waitingForAi),
    statedSalary: many((j) => j.statedSalary),
    statedNotice: many((j) => j.statedNotice),
    bySystem: tally((j) => j.system),
    byTrack: tally((j) => j.category),
    days,
    goodDays,
    companies: companyRows,
    badLinks: links
      .filter((l) => l.outcome !== "live")
      .sort((a, b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt))
      .slice(0, 20),
  };
}

export type QualityReport = ReturnType<typeof qualityReport>;

/** Is this request from the computer the site runs on? `host` is the request's Host header. */
export function isLocalHost(host: string | null): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "");
}
