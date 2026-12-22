import type { ClassifyResult, TrackAnswer, TrackInput } from "@/lib/ingest/ai-track";
import { htmlToText, jobText, splitSections } from "@/lib/ingest/normalise/text";

/** An open job the rules only guessed for, as stored. */
export interface PendingTrackJob {
  id: string;
  title: string;
  company: string;
  departments: string[];
  descriptionHtml: string | null;
}

/** A track the AI already gave a job, with what identifies a repeat of that job. */
export interface KnownAnswer extends TrackAnswer {
  company: string;
  title: string;
  departments: string[];
}

/** What the AI step needs from the database. */
export interface TrackStore {
  /** Open jobs with track_source = 'pending-ai', oldest first. */
  listPendingTracks(limit: number): Promise<PendingTrackJob[]>;
  /** Answers the AI already gave at these companies, for reusing on repeated postings. Optional. */
  listAiAnswers?(companies: string[]): Promise<KnownAnswer[]>;
  /** Saves the AI's answers and marks those jobs track_source = 'ai'. */
  saveTracks(updates: Array<{ id: string } & TrackAnswer>): Promise<void>;
}

export interface TrackPassSummary {
  pending: number;
  classified: number;
  /** Of `classified`: answered from an earlier answer for the same company, title and department. */
  reused: number;
  requests: number;
  stopped: string | null;
}

/**
 * Companies post the same role many times (Bosch especially). Same company, title and departments
 * is treated as the same job for its track: the AI is asked once and the answer is shared, which also
 * keeps repeats consistent.
 */
export function repeatKey(j: { company: string; title: string; departments: string[] }): string {
  const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
  return [norm(j.company), norm(j.title), ...j.departments.map(norm)].join("|");
}

/** The role part of the description, as plain text: what the AI reads. */
export function roleText(descriptionHtml: string | null, maxChars = 1200): string {
  if (!descriptionHtml) return "";
  return jobText(splitSections(htmlToText(descriptionHtml))).slice(0, maxChars);
}

/**
 * Runs after the daily save. Picks up every job still waiting for the AI (new today or left over
 * from a run that stopped early) and saves the answers. Jobs it doesn't get to keep the rules'
 * guess and stay pending, so the next run tries again.
 */
export async function classifyPendingTracks({
  store,
  classify,
  limit = 2000,
  log = () => {},
}: {
  store: TrackStore;
  classify: (jobs: TrackInput[]) => Promise<ClassifyResult>;
  limit?: number;
  log?: (line: string) => void;
}): Promise<TrackPassSummary> {
  const pending = await store.listPendingTracks(limit);
  if (pending.length === 0) return { pending: 0, classified: 0, reused: 0, requests: 0, stopped: null };

  // Earlier answers for repeats of these jobs.
  const known = new Map<string, TrackAnswer>();
  const companies = [...new Set(pending.map((j) => j.company))];
  for (const a of (await store.listAiAnswers?.(companies)) ?? []) {
    known.set(repeatKey(a), { category: a.category, subRole: a.subRole });
  }

  // One job per repeat group goes to the AI; the rest of the group share its answer.
  const groups = new Map<string, PendingTrackJob[]>();
  for (const j of pending) {
    const key = repeatKey(j);
    groups.set(key, [...(groups.get(key) ?? []), j]);
  }
  const updates: Array<{ id: string } & TrackAnswer> = [];
  const toAsk: Array<{ key: string; job: PendingTrackJob }> = [];
  for (const [key, members] of groups) {
    const answer = known.get(key);
    if (answer) for (const m of members) updates.push({ id: m.id, ...answer });
    else toAsk.push({ key, job: members[0] });
  }

  const inputs: TrackInput[] = toAsk.map(({ job: j }) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    departments: j.departments,
    text: roleText(j.descriptionHtml),
  }));
  const result = inputs.length ? await classify(inputs) : { answers: new Map<string, TrackAnswer>(), requests: 0, stopped: null };
  for (const { key, job } of toAsk) {
    const answer = result.answers.get(job.id);
    if (answer) for (const m of groups.get(key)!) updates.push({ id: m.id, ...answer });
  }
  if (updates.length) await store.saveTracks(updates);
  if (result.stopped) log(`AI tracks stopped early: ${result.stopped}`);
  return {
    pending: pending.length,
    classified: updates.length,
    reused: updates.length - result.answers.size,
    requests: result.requests,
    stopped: result.stopped,
  };
}
