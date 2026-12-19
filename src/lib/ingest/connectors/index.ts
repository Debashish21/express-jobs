import type { AtsSystem, Connector } from "@/lib/ingest/types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";

/** One connector per hiring system. Wave 2 (Keka, Zoho Recruit, careers pages) arrives in S0.10. */
export const CONNECTORS: Partial<Record<AtsSystem, Connector>> = {
  greenhouse,
  lever,
  ashby,
  smartrecruiters,
};
