import { extractCanonicalSkills } from "@/lib/ats-engine";
import { decodeEntities } from "@/lib/ingest/connectors/http";
import type { CompanyRecord, IngestedJob, Normaliser, RawJob } from "@/lib/ingest/types";
import { experienceOf } from "./experience";
import { cityOf, inIndia, workModeOf } from "./place";
import { htmlToText, isTestPosting, jobText, sectionItems, splitSections, summarise } from "./text";
import { needsAi, trackOf } from "./track";

const MAX_SKILLS = 12;

/**
 * Turns a raw job into our listing shape (S0.5): India only; track, sub-role, experience, city
 * and work mode by rules; summary, lists and skills from the description. Salary
 * comes only from the system's own pay fields; S0.9 will read salary and notice from the text. Returns null for jobs outside India
 * and for test postings.
 */
export const normalise: Normaliser = (raw: RawJob, company: CompanyRecord): IngestedJob | null => {
  if (!inIndia(raw)) return null;

  const text = raw.descriptionHtml ? htmlToText(raw.descriptionHtml) : "";
  const sections = splitSections(text);
  // PayPay numbers its titles: "05. Sr.Technical Program Manager".
  const title = decodeEntities(raw.title).replace(/\s+/g, " ").trim().replace(/^0?\d{1,2}\.\s*(?=[A-Z])/, "");
  if (isTestPosting(title, text)) return null;

  const track = trackOf(title, raw.departments);
  const experience = experienceOf(title, text, raw.experience);
  const workMode = workModeOf(raw, text);

  const requirements = sectionItems(sections, "requirements");
  const preferred = sectionItems(sections, "preferred");
  // Required skills come from everything but the nice-to-have section; a skill named in both is required.
  const skills = extractCanonicalSkills(
    `${title}\n${jobText(sections.filter((s) => s.kind !== "preferred"))}`,
  ).slice(0, MAX_SKILLS);
  const preferredSkills = extractCanonicalSkills(preferred.join("\n"))
    .filter((s) => !skills.includes(s))
    .slice(0, MAX_SKILLS);

  return {
    title,
    company: company.name,
    companyStage: null,
    category: track.category,
    subRole: track.subRole,
    city: cityOf(raw, workMode),
    workMode,
    experienceBand: experience.band,
    minYears: experience.minYears,
    maxYears: experience.maxYears,
    salary: raw.salary ?? null,
    notice: null,
    postedAt: raw.postedAt ?? null,
    source: {
      system: company.atsSystem,
      boardId: company.boardId,
      sourceJobId: raw.sourceJobId,
      url: raw.url,
      companyDomain: company.domain,
    },
    rawLocation: [raw.location, ...(raw.otherLocations ?? [])].filter(Boolean).join("; "),
    descriptionHtml: raw.descriptionHtml,
    summary: summarise(sections, company.name),
    responsibilities: sectionItems(sections, "responsibilities"),
    requirements,
    preferredSkills,
    skills,
    hiringProcess: sectionItems(sections, "process", 6),
    applyUrl: raw.applyUrl ?? raw.url,
    departments: raw.departments ?? [],
    trackRule: track.rule,
    trackSource: needsAi(track.rule) ? "pending-ai" : "rules",
  };
};

export { experienceOf } from "./experience";
export { needsAi, trackOf } from "./track";
export { cityOf, workModeOf } from "./place";
