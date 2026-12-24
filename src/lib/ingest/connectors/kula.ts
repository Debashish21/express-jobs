import type { Connector, RawJob } from "@/lib/ingest/types";
import { cleanList, compact, decodeEntities, toIso } from "./http";

/**
 * Kula careers sites: each company's public job feed (RSS), one request with every job and its description.
 * robots.txt allows it; see "Before launch" in README.md for Kula's terms. A board id is the company's name
 * in the address: "slice" for careers.kula.ai/slice.
 */
const ORIGIN = "https://careers.kula.ai";

const WORKPLACES: Record<string, RawJob["workplace"]> = { OFFICE: "onsite", HYBRID: "hybrid", REMOTE: "remote" };
const TYPES: Record<string, string> = { FULL_TIME: "Full-time", PART_TIME: "Part-time", INTERNSHIP: "Internship", CONSULTANT: "Contract", CONTRACT: "Contract" };

/** The text of the first `<name>` tag, with CDATA unwrapped or entities undone. */
function tag(xml: string, name: string): string {
  const inner = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1] ?? "";
  const cdata = [...inner.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)];
  return (cdata.length ? cdata.map((m) => m[1]).join("") : decodeEntities(inner)).trim();
}

/** City, state and country; the office's name when the company left those empty. */
export function kulaPlace(locationXml: string): string {
  const parts = cleanList(["job:city", "job:state", "job:country"].map((t) => tag(locationXml, t)));
  if (parts) return parts.join(", ");
  const office = tag(locationXml, "job:officeName").replace(/\s+/g, " ");
  // Plum gives only its street address, in Bengaluru's Whitefield.
  return /\bwhitefield$/i.test(office) ? `${office}, Bengaluru, India` : office;
}

export const kula: Connector = {
  system: "kula",
  async fetchBoard(company, ctx) {
    const what = `Kula board "${company.boardId}"`;
    const base = `${ORIGIN}/${encodeURIComponent(company.boardId)}`;
    let res: Response;
    try {
      res = await ctx.fetch(`${base}/feed`, { headers: { Accept: "application/rss+xml" } });
    } catch (err) {
      throw new Error(`${what}: request failed (${err instanceof Error ? err.message : String(err)})`);
    }
    if (res.status === 404) throw new Error(`${what}: board not found (404)`);
    if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
    const xml = await res.text();
    // A feed cut off half way would make the missing jobs look closed.
    if (!/<rss[\s>]/.test(xml) || !/<\/rss>\s*$/.test(xml)) throw new Error(`${what}: unexpected answer`);

    const jobs = new Map<string, RawJob>();
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const id = tag(item, "link").match(/\/(\d+)(?:\/apply)?\/?$/)?.[1];
      const title = tag(item, "title");
      if (!id || !title) continue;
      const places = cleanList([...item.matchAll(/<job:location>([\s\S]*?)<\/job:location>/g)].map((m) => kulaPlace(m[1]))) ?? [];
      const same = jobs.get(id);
      if (same) {
        // One entry per office: same job, another place.
        same.otherLocations = cleanList([...(same.otherLocations ?? []), ...places], same.location);
        continue;
      }
      const type = tag(item, "job:employmentType");
      jobs.set(id, compact({
        sourceJobId: id,
        title,
        url: `${base}/${id}`,
        applyUrl: `${base}/${id}/apply`,
        location: places[0] ?? "",
        otherLocations: places.length > 1 ? places.slice(1) : undefined,
        workplace: WORKPLACES[tag(item, "job:workplace")],
        employmentType: type ? (TYPES[type] ?? type) : undefined,
        postedAt: toIso(tag(item, "pubDate")),
        descriptionHtml: tag(item, "description") || undefined,
        departments: cleanList([tag(item, "category")]),
      }));
    }
    return [...jobs.values()].map(compact);
  },
};
