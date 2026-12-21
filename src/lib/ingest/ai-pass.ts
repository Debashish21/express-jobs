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

/** What the AI step needs from the database. */
export interface TrackStore {
  /** Open jobs with track_source = 'pending-ai', oldest first. */
  listPendingTracks(limit: number): Promise<PendingTrackJob[]>;
  /** Saves the AI's answers and marks those jobs track_source = 'ai'. */
  saveTracks(updates: Array<{ id: string } & TrackAnswer>): Promise<void>;
}

export interface TrackPassSummary {
  pending: number;
  classified: number;
  requests: number;
  stopped: string | null;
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
  if (pending.length === 0) return { pending: 0, classified: 0, requests: 0, stopped: null };

  const inputs: TrackInput[] = pending.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    departments: j.departments,
    text: roleText(j.descriptionHtml),
  }));
  const result = await classify(inputs);
  const updates = [...result.answers].map(([id, answer]) => ({ id, ...answer }));
  if (updates.length) await store.saveTracks(updates);
  if (result.stopped) log(`AI tracks stopped early: ${result.stopped}`);
  return { pending: pending.length, classified: updates.length, requests: result.requests, stopped: result.stopped };
}
