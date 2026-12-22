import { decodeEntities } from "@/lib/ingest/connectors/http";

/** Bullet marks typed as text ("● item", "- item") rather than as an HTML list. */
// "o " is Word's second-level bullet.
const TYPED_BULLET = /^(?:[●•▪◦·○■□►▶➢✓✔]|[-–*](?=\s|[A-Z])|o(?=\s+[A-Z]))\s*/;

/**
 * Plain text from listing HTML, one block per line, list items as "• item".
 *
 * Some boards (SmartRecruiters especially) put every visual line of a paragraph in its own <p>, so
 * a line that starts in lower case continues the one before it and is joined back on.
 */
/**
 * Words that start a new line in a job ad. When one is glued to the word before it ("BangaloreKey
 * Tasks", "SkillsStrong"), the line breaks were lost at the source. Product names that end in one of
 * these are why "Drive" (OneDrive) and the like are left out.
 */
const LINE_STARTS = new Set(
  (
    "Key Strong Excellent Good Experience Knowledge Ability Able Proven Solid Sound Hands Must Should " +
    "Mandatory Required Requirements Responsibilities Qualifications Qualification Skills Skill Education " +
    "Preferred Desired Nice Bonus Familiarity Proficiency Proficient Expertise Understanding Exposure " +
    "Working Responsible Design Develop Build Lead Manage Ensure Support Collaborate Participate Perform " +
    "Provide Analyze Analyse Create Define Implement Maintain Estimate Take Give Coordinate Conduct Review " +
    "Identify Prepare Deliver Location Company Role Primary Additional Minimum Bachelor Bachelors Master " +
    "Masters Degree Graduate Highly Passion Passionate Demonstrated Willingness Flexibility Cooperation " +
    "Supporting Providing Skilled Expected Tasks Duties"
  ).split(" "),
);

/** Section names: whatever is glued after one of these starts a new line ("ResponsibilitiesArchitecture"). */
const HEADING_WORDS = new Set(
  "Responsibilities Responsibility Requirements Qualifications Qualification Skills Description Summary Overview Benefits Education".split(" "),
);

/**
 * A word glued to the next one: "componentBuild" (a plain lower-case word, then a capital) or
 * "BangaloreKey" (the second word is one that starts a line). Not inside links, emails or code.
 */
const GLUE = /(?<![\w/@.#-])([A-Za-z][a-z]*)([a-z])([A-Z][a-z]{2,})/g;

/**
 * Some listings arrive with their line breaks stripped ("Location: BangaloreKey Tasks:Responsible for
 * design … OTA componentBuild prototypes …"). Split such a line back into its lines: at every glued
 * word when there are two or more, or a heading-word glue on its own, and at "Tasks:Responsible".
 * One plain-word glue alone is left as it is: "localStorage" is more likely than a lost line break.
 */
export function unglue(line: string): string[] {
  const cuts: number[] = [];
  let strong = false;
  for (const m of line.matchAll(GLUE)) {
    const [, head, last, next] = m;
    const word = head.length + last.length;
    const lower = /^[a-z]/.test(head) && word >= 4;
    // A short capitalised first word is more often a product name ("CodeBuild", "TechLead").
    const heading = (LINE_STARTS.has(next) && word >= 5) || HEADING_WORDS.has(head + last);
    if (!lower && !heading) continue;
    if (heading) strong = true;
    cuts.push(m.index + word);
  }
  // "(Enterprise Architect)Domain knowledge": nothing follows ")" without a space but a new line
  // ("(Py)Spark" aside).
  for (const m of line.matchAll(/(?<!\([^)]{0,2})\)(?=[A-Z][a-z]{2,})/g)) {
    cuts.push(m.index + 1);
    strong = true;
  }
  // "AUTOSARAbility to analyze": an acronym, then a word that starts a line ("MSBuild" is a product).
  for (const m of line.matchAll(/(?<![\w/@.#-])[A-Z]{3,}(?=([A-Z][a-z]{2,}))/g)) {
    if (LINE_STARTS.has(m[1])) {
      cuts.push(m.index + m[0].length);
      strong = true;
    }
  }
  cuts.sort((a, b) => a - b);
  if (cuts.length === 0 || (cuts.length < 2 && !strong)) return [line];
  const pieces: string[] = [];
  let from = 0;
  for (const at of cuts) {
    pieces.push(line.slice(from, at));
    from = at;
  }
  pieces.push(line.slice(from));
  return pieces
    .flatMap((p) => p.replace(/([a-z]):(?=[A-Z])/g, "$1:\n").split("\n"))
    .map((p) => p.trim())
    .filter(Boolean);
}

export function htmlToText(html: string): string {
  const text = html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<(br|\/p|\/div|\/li|\/ul|\/ol|\/h[1-6]|h[1-6][^>]*|p[^>]*|div[^>]*|tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const lines = decodeEntities(text)
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (TYPED_BULLET.test(l) ? `• ${l.replace(TYPED_BULLET, "")}` : l))
    .filter((l) => l !== "•");
  const joined: string[] = [];
  for (const line of lines) {
    const prev = joined[joined.length - 1];
    if (prev !== undefined && /^[a-z(]/.test(line) && !/[.!?:]$/.test(prev))
      joined[joined.length - 1] = `${prev} ${line}`;
    else joined.push(line);
  }
  return joined.flatMap(unglue).join("\n");
}

export type SectionKind = "about" | "role" | "responsibilities" | "requirements" | "preferred" | "process" | "benefits" | "other";

const HEADINGS: Array<[SectionKind, RegExp]> = [
  ["process", /\b(interview|hiring|selection|recruitment) process\b|\bwhat to expect\b/i],
  ["preferred", /\b(preferred|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|plus points?|desirable|added advantage)\b/i],
  ["benefits", /\b(benefits|perks|what we offer|why join|why you'll love|compensation|our offer)\b/i],
  ["responsibilities", /\b(responsibilit(y|ies)|what you('| wi)ll do|what you will be doing|your (role|day|impact|mission)|key (tasks|duties|accountabilities)|duties|in this role|the job|job description|day[- ]to[- ]day|what you'll own|you will)\b/i],
  ["requirements", /\b(requirements?|qualifications?|what you('| wi)ll (need|bring)|what (we're|we are) looking for|what we look for|who we('re| are) looking for|(the )?ideal candidate|who you are|about you|must[- ]haves?|skills|experience|you have|you bring|candidate profile|desired (candidate|profile|skills?)|candidate requirements|eligibility|education)\b/i],
  // "About the team" is usually a blurb about the team, not the job, so it counts as "about".
  ["role", /\b(about the (role|job|position)|role (overview|summary)|position (summary|overview)|the role|the opportunity|overview)\b/i],
  ["about", /\b(about (us|the company|the team)|who we are|company description|about [a-z]+)\b/i],
];

/** Is this line a section heading? Short, not a list item, and either ends in ":" or names a known section. */
function headingKind(line: string): SectionKind | null {
  if (line.startsWith("•") || line.length > 70) return null;
  const known = HEADINGS.find(([, re]) => re.test(line))?.[0];
  if (known) return known;
  return /:\s*$/.test(line) && line.split(" ").length <= 8 ? "other" : null;
}

export interface Section {
  kind: SectionKind;
  heading: string;
  lines: string[];
}

/**
 * Splits listing text into headed sections; text before the first heading is "role".
 *
 * Sub-headings we don't recognise ("Team Management", "Stakeholders") take the kind of the section
 * they sit under: under the role or its duties they are duties, under requirements they are
 * requirements.
 */
export function splitSections(text: string): Section[] {
  const sections: Section[] = [{ kind: "role", heading: "", lines: [] }];
  for (const line of text.split("\n")) {
    const kind = headingKind(line);
    if (kind) sections.push({ kind, heading: line.replace(/[:\s-]+$/, ""), lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  let parent: SectionKind | null = null;
  for (const s of sections) {
    if (s.kind !== "other") {
      parent = s.kind === "role" && s.heading ? "responsibilities" : s.kind === "role" ? null : s.kind;
    } else if (parent === "responsibilities" || parent === "requirements" || parent === "preferred") {
      s.kind = parent;
    }
  }
  return sections.filter((s) => s.lines.length > 0);
}

/** List items (or short lines) from every section of a kind, cleaned and capped. */
export function sectionItems(sections: Section[], kind: SectionKind, max = 8): string[] {
  const items: string[] = [];
  for (const s of sections.filter((x) => x.kind === kind)) {
    for (const line of s.lines) {
      const item = line.replace(/^[•\-*●▪◦·]\s*/, "").trim();
      if (item.length < 3 || item.length > 400) continue;
      // "Location: Bangalore" is a fact we already show, not a duty or requirement.
      if (/^(job |work )?location\s*:/i.test(item)) continue;
      items.push(item);
      if (items.length >= max) return items;
    }
  }
  return items;
}

/** The listing text without the company blurb and benefits, so skills come from the job itself. */
export function jobText(sections: Section[]): string {
  return sections
    .filter((s) => s.kind !== "about" && s.kind !== "benefits")
    .map((s) => s.lines.join("\n"))
    .join("\n");
}

/** Words that show a paragraph is about the job rather than the company. */
const ROLE_CUES =
  /\b(you will|you'll|you’ll|you would|this role|the role|this position|we('re| are) (looking|hiring|seeking)|as (a|an) [a-z]|responsible for|your (role|job|mission|day)|the team|our team|in this role)\b/i;
/** Words that mark a company profile. */
const BLURB_CUES =
  /\b(nasdaq|nyse|founded|headquartered|fortune \d+|worldwide|around the world|millions of|leading (provider|platform|company)|unicorn)\b/i;
/** Hiring boilerplate that says nothing about the job. */
const BOILERPLATE =
  /\b(minimum requirements|equal opportunity|encouraged to apply|reasonable accommodation|privacy (policy|notice)|candidates who are based|working model)\b/i;

/**
 * One or two sentences about the role itself, at most ~280 characters. Each paragraph of the role
 * text, unnamed sections and duties is scored: it gains for reading like the job ("you will",
 * "this role", "as a…") and for sitting under an "About the role" heading, and loses for naming the
 * company early (unless it also reads like the job), for company-profile words and for boilerplate. The best paragraph scoring 1 or more
 * wins, earliest first on a tie. With none, the first duty if it's a real sentence; else nothing,
 * which the job page leaves out.
 */
export function summarise(sections: Section[], company: string): string {
  const name = company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const startsWithCompany = new RegExp(`^((about|at|join|welcome to) )?${name}\\b`, "i");
  const namesCompany = new RegExp(`\\b${name}\\b`, "i");
  let best = { score: 0, text: "" };
  for (const s of sections) {
    const roleHeading = s.kind === "role" && Boolean(s.heading);
    if (s.kind !== "role" && s.kind !== "other" && s.kind !== "responsibilities") continue;
    for (const l of s.lines) {
      if (l.length < 60 || l.startsWith("•") || /^[a-z]/.test(l)) continue;
      const cue = ROLE_CUES.test(l.slice(0, 200));
      // "As an engineer at Acme, you will…" names the company but is about the job.
      const company = startsWithCompany.test(l) ? 3 : !cue && namesCompany.test(l.slice(0, 150)) ? 2 : 0;
      const score =
        (cue ? 2 : 0) + (roleHeading ? 2 : 0) - company - (BLURB_CUES.test(l) ? 2 : 0) - (BOILERPLATE.test(l) ? 3 : 0);
      if (score > best.score) best = { score, text: l };
    }
  }
  if (best.score >= 1) return clip(best.text, 280);
  const duty = (sections.find((s) => s.kind === "responsibilities")?.lines[0] ?? "").replace(/^[•\-*]\s*/, "");
  return duty.length >= 30 ? clip(duty, 280) : "";
}

/** Cut at a sentence end when there is one before `max`, else at a word. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
