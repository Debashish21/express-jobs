import { filterJobs } from "@/lib/job-filters";
import { newestFirst, spreadCompanies } from "@/lib/home/pick";
import type { CategorySlug, IndiaCity, JobFilterParams, JobListing } from "@/types/portal";

/** The words of "Land your next [track] role [place], [goal]", and the roles that fit each sentence. */

export const TRACKS: { slug: CategorySlug; word: string; templateId: string }[] = [
  { slug: "software-cloud-security", word: "engineering", templateId: "tpl-sde" },
  { slug: "ai-ml-data", word: "AI / ML", templateId: "tpl-genai" },
  { slug: "product-design", word: "product", templateId: "tpl-pm" },
  { slug: "marketing-sales-growth", word: "marketing", templateId: "tpl-perf-marketing" },
  { slug: "consulting-ops-hr", word: "consulting", templateId: "tpl-consulting" },
  { slug: "finance-banking", word: "finance", templateId: "tpl-ib-finance" },
];

export const PLACES: { lead: string; word: string; city: IndiaCity }[] = [
  { lead: "in", word: "Bengaluru", city: "Bengaluru" },
  { lead: "in", word: "Mumbai", city: "Mumbai" },
  { lead: "working", word: "remotely", city: "Remote (India)" },
  { lead: "in", word: "Hyderabad", city: "Hyderabad" },
  { lead: "in", word: "Gurugram", city: "Gurugram / NCR" },
  { lead: "in", word: "Pune", city: "Pune" },
];

export type GoalId = "ats" | "fresher" | "immediate";

export interface Goal {
  id: GoalId;
  lead: string;
  word: string;
  /** How a close-but-not-exact role falls short of this goal. */
  miss: string | null;
}

// Each lead-in changes with its word, so every combination still reads as a sentence.
export const GOALS: Record<GoalId, Goal> = {
  fresher: { id: "fresher", lead: "open to", word: "freshers", miss: "Needs experience" },
  immediate: { id: "immediate", lead: "starting", word: "this month", miss: "Longer notice" },
  ats: { id: "ats", lead: "with a resume that", word: "clears ATS", miss: null },
};

export function goalParams(goal: GoalId): Partial<JobFilterParams> {
  if (goal === "fresher") return { experience: "Intern / Fresher" };
  if (goal === "immediate") return { noticePeriod: "Immediate" };
  return {};
}

/** What a role card under the sentence shows. */
export type SentenceJob = Pick<JobListing, "id" | "slug" | "category" | "title" | "company" | "city" | "salary">;

export interface SentenceMatch {
  /** Up to three roles; `miss` says how one differs from the sentence, null for an exact match. */
  rows: { jobId: string; miss: string | null }[];
  exactCount: number;
}

export interface SentenceData {
  goals: GoalId[];
  /** Keyed by `comboKey`. */
  matches: Record<string, SentenceMatch>;
  jobs: Record<string, SentenceJob>;
  trackCounts: Partial<Record<CategorySlug, number>>;
}

export const comboKey = (track: CategorySlug, city: IndiaCity, goal: GoalId) => `${track}|${city}|${goal}`;

const ROWS_SHOWN = 3;

/**
 * Exact matches first. If there are fewer than three, fill with the nearest real roles and say how
 * each one differs, rather than inventing listings.
 */
export function buildSentenceData(all: JobListing[]): SentenceData {
  // "Starting this month" only means something once listings state notice terms.
  const goals: GoalId[] = all.some((j) => j.notice) ? ["fresher", "immediate", "ats"] : ["fresher", "ats"];
  const data: SentenceData = { goals, matches: {}, jobs: {}, trackCounts: {} };

  for (const track of TRACKS) {
    const inTrack = newestFirst(all.filter((j) => j.category === track.slug));
    data.trackCounts[track.slug] = inTrack.length;
    for (const place of PLACES) {
      const here = inTrack.filter((j) => j.city === place.city);
      const placeMiss = place.city === "Remote (India)" ? "Not remote" : "Other city";
      for (const id of goals) {
        const params = goalParams(id);
        const exact = filterJobs(here, params);
        const tiers = [
          { jobs: exact, miss: null },
          { jobs: here, miss: GOALS[id].miss },
          { jobs: filterJobs(inTrack, params), miss: placeMiss },
          { jobs: inTrack, miss: placeMiss },
        ];
        const rows: SentenceMatch["rows"] = [];
        for (const tier of tiers) {
          for (const job of spreadCompanies(newestFirst(tier.jobs))) {
            if (rows.length === ROWS_SHOWN) break;
            if (rows.some((r) => r.jobId === job.id)) continue;
            rows.push({ jobId: job.id, miss: tier.miss });
            const { slug, category, title, company, city, salary } = job;
            data.jobs[job.id] = { id: job.id, slug, category, title, company, city, salary };
          }
        }
        data.matches[comboKey(track.slug, place.city, id)] = { rows, exactCount: exact.length };
      }
    }
  }
  return data;
}
