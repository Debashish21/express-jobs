import type { Normaliser } from "@/lib/ingest/types";

/** Placeholder until S0.5 (track, experience, city, work mode). No connector can reach it yet. */
export const normalise: Normaliser = () => {
  throw new Error("The normaliser arrives in S0.5");
};
