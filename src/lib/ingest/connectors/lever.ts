import type { Connector, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, getJson, toIso } from "./http";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  country?: string | null;
  workplaceType?: string | null;
  categories?: {
    location?: string;
    allLocations?: string[];
    team?: string;
    department?: string;
    commitment?: string;
  };
  description?: string;
  /** Requirement and benefit sections, each a heading plus an HTML list. */
  lists?: Array<{ text?: string; content?: string }>;
  additional?: string;
  salaryRange?: { currency?: string; interval?: string; min?: number; max?: number } | null;
}

const WORKPLACE: Record<string, RawJob["workplace"]> = { onsite: "onsite", hybrid: "hybrid", remote: "remote" };

function leverPay(range: LeverPosting["salaryRange"]): string | undefined {
  if (!range || (range.min == null && range.max == null)) return undefined;
  const amount = [range.min, range.max].filter((n) => n != null).join("–");
  return [range.currency, amount, range.interval].filter(Boolean).join(" ");
}

function leverDescription(p: LeverPosting): string | undefined {
  const lists = (p.lists ?? [])
    .filter((l) => l.text || l.content)
    .map((l) => `<h3>${l.text ?? ""}</h3><ul>${l.content ?? ""}</ul>`);
  const html = [p.description, ...lists, p.additional].filter(Boolean).join("\n");
  return html || undefined;
}

/** Lever public Postings API: one request returns every published posting. */
export const lever: Connector = {
  system: "lever",
  async fetchBoard(company, ctx) {
    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(company.boardId)}?mode=json`;
    const postings = await getJson<LeverPosting[]>(ctx, url, `Lever board "${company.boardId}"`);
    if (!Array.isArray(postings)) throw new Error(`Lever board "${company.boardId}": unexpected response`);

    return postings.map((p): RawJob => {
      const location = p.categories?.location?.trim() ?? "";
      return compact({
        sourceJobId: p.id,
        title: p.text.trim(),
        url: p.hostedUrl,
        applyUrl: p.applyUrl,
        location,
        otherLocations: cleanList(p.categories?.allLocations ?? [], location),
        country: p.country ?? undefined,
        workplace: WORKPLACE[p.workplaceType ?? ""],
        employmentType: p.categories?.commitment,
        postedAt: toIso(p.createdAt),
        descriptionHtml: leverDescription(p),
        departments: cleanList([p.categories?.department, p.categories?.team]),
        compensationText: leverPay(p.salaryRange),
      });
    });
  },
};
