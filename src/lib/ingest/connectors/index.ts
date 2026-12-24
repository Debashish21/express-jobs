import type { AtsSystem, Connector } from "@/lib/ingest/types";
import { ashby } from "./ashby";
import { darwinbox } from "./darwinbox";
import { greenhouse } from "./greenhouse";
import { keka } from "./keka";
import { kula } from "./kula";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";
import { workday } from "./workday";

/** One connector per hiring system. Still to come in S0.10: Zoho Recruit and careers pages. */
export const CONNECTORS: Partial<Record<AtsSystem, Connector>> = {
  greenhouse,
  lever,
  ashby,
  smartrecruiters,
  keka,
  workday,
  darwinbox,
  kula,
};
