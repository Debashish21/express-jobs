import type { AtsSystem, Connector } from "@/lib/ingest/types";

/** One connector per hiring system. Wave 1 (Greenhouse, Lever, Ashby) arrives in S0.4. */
export const CONNECTORS: Partial<Record<AtsSystem, Connector>> = {};
