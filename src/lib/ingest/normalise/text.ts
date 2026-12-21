import { decodeEntities } from "@/lib/ingest/connectors/http";

/** Plain text from listing HTML, one block per line, list items as "• item". */
export function htmlToText(html: string): string {
  const text = html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<(br|\/p|\/div|\/li|\/ul|\/ol|\/h[1-6]|h[1-6][^>]*|p[^>]*|div[^>]*|tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text)
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

export type SectionKind = "about" | "role" | "responsibilities" | "requirements" | "preferred" | "process" | "benefits" | "other";

const HEADINGS: Array<[SectionKind, RegExp]> = [
  ["process", /\b(interview|hiring|selection|recruitment) process\b|\bwhat to expect\b/i],
  ["preferred", /\b(preferred|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|plus points?|desirable|added advantage)\b/i],
  ["benefits", /\b(benefits|perks|what we offer|why join|why you'll love|compensation|our offer)\b/i],
  ["responsibilities", /\b(responsibilit|what you('| wi)ll do|what you will be doing|your (role|day|impact|mission)|key (tasks|duties|accountabilities)|duties|in this role|the job|job description|day[- ]to[- ]day|what you'll own|you will)\b/i],
  ["requirements", /\b(requirements?|qualifications?|what you('| wi)ll (need|bring)|what (we're|we are) looking for|who you are|about you|must[- ]haves?|skills|experience|you have|you bring|candidate profile|desired (candidate|profile|skills?)|candidate requirements|eligibility|education)\b/i],
  ["role", /\b(about the (role|job|team|position)|role (overview|summary)|position (summary|overview)|the role|the opportunity|overview)\b/i],
  ["about", /\b(about (us|the company)|who we are|company description|about [a-z]+)\b/i],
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

/** Splits listing text into headed sections; text before the first heading is "role". */
export function splitSections(text: string): Section[] {
  const sections: Section[] = [{ kind: "role", heading: "", lines: [] }];
  for (const line of text.split("\n")) {
    const kind = headingKind(line);
    if (kind) sections.push({ kind, heading: line.replace(/:\s*$/, ""), lines: [] });
    else sections[sections.length - 1].lines.push(line);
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

/** One or two sentences about the role itself, at most ~280 characters. */
export function summarise(sections: Section[], company: string): string {
  const pick =
    sections.find((s) => s.kind === "role" && s.heading)?.lines ??
    sections.find((s) => s.kind === "responsibilities")?.lines ??
    sections.find((s) => s.kind === "role")?.lines ??
    [];
  const companyRe = new RegExp(`^(about )?${company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const para = pick.find((l) => l.length >= 60 && !l.startsWith("•") && !companyRe.test(l)) ?? pick[0] ?? "";
  return clip(para.replace(/^[•\-*]\s*/, ""), 280);
}

/** Cut at a sentence end when there is one before `max`, else at a word. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
