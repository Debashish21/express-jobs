import { INDIA_CITY_DIRECTORY } from "@/data/india-locations";
import { isIndiaLocation } from "@/lib/ingest/india";
import type { RawJob } from "@/lib/ingest/types";
import type { IndiaCity, WorkMode } from "@/types/portal";

const ALIAS_RES = INDIA_CITY_DIRECTORY.filter((c) => c.aliases.length).map((c) => ({
  city: c.city,
  re: new RegExp(`(^|[^a-z])(${c.aliases.map((a) => a.replace(/ /g, "\\s+")).join("|")})([^a-z]|$)`, "i"),
}));

/** The first known city named in a location text, or null. */
export function cityIn(text: string): IndiaCity | null {
  return ALIAS_RES.find(({ re }) => re.test(text))?.city ?? null;
}

const REMOTE_RE = /\b(remote|work from home|wfh|anywhere)\b/i;

/** Is any of the job's locations in India? Global remote counts only if India is named. */
export function inIndia(raw: RawJob): boolean {
  return isIndiaLocation(raw.location, ...(raw.otherLocations ?? []), raw.country);
}

/** Work mode from the system's field, then the location and title, then clear statements in the text. */
export function workModeOf(raw: RawJob, text: string): WorkMode {
  if (raw.workplace === "remote") return "Remote";
  if (raw.workplace === "hybrid") return "Hybrid";
  const where = `${raw.location} ${raw.title}`;
  if (/\bhybrid\b/i.test(where)) return "Hybrid";
  if (REMOTE_RE.test(where)) return "Remote";
  if (raw.workplace === "onsite") return "On-site";
  if (/\b(work (model|mode|mandate|arrangement|setup)|location type)\s*[:\-–]?\s*hybrid\b|\bhybrid (role|model|work|working|setup|position)\b|\b\d (days?|times) (a|per) week in (the )?office\b/i.test(text)) return "Hybrid";
  if (/\b(fully|100%|completely) remote\b|\bremote[- ]first\b|\bthis (is a |role is |position is )(fully )?remote\b|\bwork from (home|anywhere)\b/i.test(text)) return "Remote";
  return "On-site";
}

/** The city to file the job under: the first India city in its locations, else remote or "Other cities". */
export function cityOf(raw: RawJob, workMode: WorkMode): IndiaCity {
  for (const place of [raw.location, ...(raw.otherLocations ?? [])]) {
    if (!place) continue;
    for (const part of place.split(/[;|/]| or /)) {
      const city = cityIn(part);
      if (city) return city;
    }
  }
  if (workMode === "Remote") return "Remote (India)";
  return "Other cities";
}
