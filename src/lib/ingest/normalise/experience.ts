import type { ExperienceBand } from "@/types/portal";

export interface Experience {
  band: ExperienceBand | null;
  minYears: number | null;
  maxYears: number | null;
  /** The words we read it from, for checking. */
  evidence: string | null;
}

const NOT_STATED: Experience = { band: null, minYears: null, maxYears: null, evidence: null };

const FRESHER_RE = /\b(intern(ship)?|trainee|apprentice|fresher|graduate (engineer|trainee|program(me)?)|campus hire|new grad)\b/i;
const SENIOR_RE = /\b(senior|sr\.?)(?=\s|$|[^a-z])/i;
const STAFF_RE = /\b(staff|principal|distinguished|director|head of|vice president|vp|chief|cxo)\b/i;

const Y = String.raw`(?:years?|yrs?)`;
const N = String.raw`(?<!\d)(\d{1,2}(?:\.\d)?)`;
const PATTERNS: Array<{ re: RegExp; range: boolean }> = [
  // "3-5 years", "3 to 5 yrs", "8 ~ 12 years", "6–10+ years"
  { re: new RegExp(String.raw`${N}\s*\+?\s*(?:-|–|—|~|to)\s*(\d{1,2})\s*\+?\s*${Y}`, "gi"), range: true },
  // "5+ years", "8 plus years", "4 + Years"
  { re: new RegExp(String.raw`${N}\s*(?:\+|plus)\s*${Y}`, "gi"), range: false },
  // "minimum 3 years", "at least 2 years", "more than 8 years", "over 7 years"
  { re: new RegExp(String.raw`(?:minimum|min\.?|at least|more than|over|atleast)\s*(?:of\s*)?${N}\s*\+?\s*${Y}`, "gi"), range: false },
  // "5 years of experience", "4 yrs experience", "Experience: 3 years"
  { re: new RegExp(String.raw`${N}\s*${Y}\s*(?:of\s+)?(?:[a-z/&-]+\s+){0,4}(?:experience|exp\b)`, "gi"), range: false },
  { re: new RegExp(String.raw`(?:experience|exp\.?)\s*(?:required|level)?\s*[:\-–]\s*${N}\s*${Y}`, "gi"), range: false },
];

/** Phrases where a number of years is not a requirement ("139 years old", "over the last 7 years"). */
const NOT_A_REQUIREMENT = /\b(old|existence|history|legacy|anniversary|founded|since|ago|age|aged|in business|track record of the company)\b|last\s*$|past\s*$|next\s*$|within\s*$/i;

interface Hit {
  min: number;
  max: number | null;
  evidence: string;
}

function findHits(text: string): Hit[] {
  const hits: Hit[] = [];
  // Spans already read, so "3 to 9 years experience" doesn't also count as "9 years experience".
  const taken: Array<[number, number]> = [];
  for (const { re, range } of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const at = m.index ?? 0;
      const end = at + m[0].length;
      if (taken.some(([s, e]) => at < e && end > s)) continue;
      taken.push([at, end]);
      const before = text.slice(Math.max(0, at - 25), at);
      const after = text.slice(at + m[0].length, at + m[0].length + 20);
      if (NOT_A_REQUIREMENT.test(before) || /^\s*(old|ago)\b/i.test(after)) continue;
      const min = Math.floor(Number(m[1]));
      const max = range ? Number(m[2]) : null;
      if (min > 25 || (max !== null && (max < min || max > 30))) continue;
      hits.push({ min, max, evidence: text.slice(Math.max(0, at - 30), at + m[0].length + 30).trim() });
    }
  }
  return hits;
}

export function bandFor(minYears: number): ExperienceBand {
  if (minYears < 2) return "0–2 yrs";
  if (minYears < 5) return "2–5 yrs";
  if (minYears < 8) return "5–8 yrs";
  return "8+ yrs";
}

/** Years from a field that holds nothing else, so a bare "3-5" or "0.6 to 5" counts. */
function fromField(field: string): Experience | null {
  const m = field.match(/^\D*(\d{1,2}(?:\.\d+)?)\s*(?:\+|(?:-|–|—|~|to)\s*(\d{1,2})(?:\.\d+)?)?\s*\+?\s*(?:years?|yrs?)?\.?\s*$/i);
  if (!m) return FRESHER_RE.test(field) ? { band: "Intern / Fresher", minYears: 0, maxYears: 1, evidence: field } : null;
  const min = Math.floor(Number(m[1]));
  const max = m[2] ? Number(m[2]) : null;
  if (min > 25 || (max !== null && (max < min || max > 30))) return null;
  return { band: bandFor(min), minYears: min, maxYears: max, evidence: field };
}

/**
 * Experience from the listing: the system's own field when it has one; else the main stated minimum (the largest "X years" requirement, since
 * listings add smaller ones for sub-skills), else a clear level in the title, else not stated.
 */
export function experienceOf(title: string, text: string, field?: string): Experience {
  const cleanTitle = title.replace(/_/g, " ");
  // "Manager – Trainee Engagement" is about trainees, not for them.
  if (FRESHER_RE.test(cleanTitle) && !/\b(senior|sr|manager|lead|head|director)\b/i.test(cleanTitle)) return { band: "Intern / Fresher", minYears: 0, maxYears: 1, evidence: cleanTitle };

  const stated = field ? fromField(field) : null;
  if (stated) return stated;

  const hits = findHits(`${cleanTitle}\n${text}`);
  if (hits.length) {
    const main = hits.reduce((a, b) => (b.min > a.min || (b.min === a.min && (b.max ?? 0) > (a.max ?? 0)) ? b : a));
    return { band: bandFor(main.min), minYears: main.min, maxYears: main.max, evidence: main.evidence };
  }

  if (STAFF_RE.test(cleanTitle)) return { band: "8+ yrs", minYears: 8, maxYears: null, evidence: cleanTitle };
  if (SENIOR_RE.test(cleanTitle)) return { band: "5–8 yrs", minYears: 5, maxYears: 8, evidence: cleanTitle };
  return NOT_STATED;
}
