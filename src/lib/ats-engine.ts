import {
  SKILL_CONTEXT_PATTERNS,
  SKILL_SYNONYMS,
  STRONG_ACTION_VERBS,
  WEAK_PHRASES,
} from "@/data/ats-taxonomy";
import { formatPageCount } from "@/lib/format";
import type { AtsCheckItem, AtsScanResult } from "@/types/portal";

type SectionKind =
  | "header"
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education"
  | "other";

const SECTION_MATCHERS: {
  label: string;
  kind: Exclude<SectionKind, "header" | "other">;
  regex: RegExp;
}[] = [
  {
    label: "Summary / Profile",
    kind: "summary",
    regex: /^(summary|professional summary|profile|objective|about)\b/i,
  },
  {
    label: "Experience",
    kind: "experience",
    regex: /^(experience|work experience|professional experience|employment|internships?)\b/i,
  },
  {
    label: "Skills",
    kind: "skills",
    regex: /^(skills|technical skills|core competencies|technologies|tools)\b/i,
  },
  {
    label: "Education",
    kind: "education",
    regex: /^(education|academic background|qualifications)\b/i,
  },
  {
    label: "Projects",
    kind: "projects",
    regex: /^(projects|key projects|personal projects|academic projects|certifications)\b/i,
  },
];

const EXTRA_SECTION_HEADER_REGEX =
  /^(awards|honors|publications|achievements|volunteering|languages|interests|references|extra-?curriculars?)\b/i;

const TITLE_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "india",
  "remote",
  "hybrid",
  "onsite",
  "on-site",
  "pan",
  "bengaluru",
  "bangalore",
  "mumbai",
  "gurugram",
  "gurgaon",
  "hyderabad",
  "pune",
  "chennai",
  "noida",
  "delhi",
  "ncr",
  "kolkata",
  "ahmedabad",
  "jaipur",
  "kochi",
  "indore",
]);

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsTerm(haystackLower: string, term: string): boolean {
  const normalizedTerm = term.trim().toLowerCase();
  if (!normalizedTerm) return false;
  // Require strict token boundaries and never treat hyphens (-) as split points
  // so compound English words like "go-to-market" never falsely split into "go".
  const pattern = new RegExp(
    `(?:^|[^a-z0-9+#-])${escapeRegExp(normalizedTerm)}(?:$|[^a-z0-9+#-])`,
    "i",
  );
  return pattern.test(haystackLower);
}

export function extractCanonicalSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];

  for (const [canonical, synonyms] of Object.entries(SKILL_SYNONYMS)) {
    const aliasMatched = synonyms.some((syn) => textContainsTerm(lower, syn));
    if (aliasMatched) {
      found.push(canonical);
      continue;
    }

    const contextPattern = SKILL_CONTEXT_PATTERNS[canonical];
    if (contextPattern && contextPattern.test(text)) {
      found.push(canonical);
    }
  }

  return found;
}

function extractJdSkillsByPriority(jdText: string): {
  critical: string[];
  secondary: string[];
} {
  const lower = jdText.toLowerCase();
  const splitMarkers = [
    "good to have",
    "nice to have",
    "preferred qualifications",
    "preferred skills",
    "bonus",
  ];

  let splitIdx = -1;
  for (const marker of splitMarkers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1 && (splitIdx === -1 || idx < splitIdx)) {
      splitIdx = idx;
    }
  }

  if (splitIdx === -1) {
    return {
      critical: extractCanonicalSkills(jdText),
      secondary: [],
    };
  }

  const primaryBlock = jdText.slice(0, splitIdx);
  const secondaryBlock = jdText.slice(splitIdx);

  const critical = extractCanonicalSkills(primaryBlock);
  const criticalSet = new Set(critical);
  const secondary = extractCanonicalSkills(secondaryBlock).filter(
    (s) => !criticalSet.has(s),
  );

  return { critical, secondary };
}

interface ParsedResumeStructure {
  detected: string[];
  missing: string[];
  linesBySection: Record<SectionKind, string[]>;
  taggedLines: { line: string; section: SectionKind; isHeading: boolean }[];
}

function parseResumeSections(resumeText: string): ParsedResumeStructure {
  const rawLines = resumeText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const linesBySection: Record<SectionKind, string[]> = {
    header: [],
    summary: [],
    experience: [],
    projects: [],
    skills: [],
    education: [],
    other: [],
  };

  const detectedSet = new Set<string>();
  const taggedLines: { line: string; section: SectionKind; isHeading: boolean }[] = [];

  let currentSection: SectionKind = "header";

  for (const line of rawLines) {
    const cleanedHeading = line.replace(/[:\-|]/g, "").trim();
    const isShortHeadingCandidate = line.length <= 48 && !/^[-•*–—]\s+/.test(line);

    let matchedHeading = false;
    if (isShortHeadingCandidate) {
      for (const matcher of SECTION_MATCHERS) {
        if (matcher.regex.test(cleanedHeading)) {
          currentSection = matcher.kind;
          detectedSet.add(matcher.label);
          taggedLines.push({ line, section: currentSection, isHeading: true });
          matchedHeading = true;
          break;
        }
      }

      if (!matchedHeading && EXTRA_SECTION_HEADER_REGEX.test(cleanedHeading)) {
        currentSection = "other";
        taggedLines.push({ line, section: currentSection, isHeading: true });
        matchedHeading = true;
      }
    }

    if (!matchedHeading) {
      linesBySection[currentSection].push(line);
      taggedLines.push({ line, section: currentSection, isHeading: false });
    }
  }

  const detected = SECTION_MATCHERS.map((m) => m.label).filter((label) =>
    detectedSet.has(label),
  );
  const missing = SECTION_MATCHERS.map((m) => m.label).filter(
    (label) => !detectedSet.has(label),
  );

  return { detected, missing, linesBySection, taggedLines };
}

function detectYearsOfExperience(structure: ParsedResumeStructure): number | null {
  // Check explicit "X years" statements outside Education / Projects / Skills
  const explicitSearchText = [
    ...structure.linesBySection.header,
    ...structure.linesBySection.summary,
    ...structure.linesBySection.experience,
    ...structure.linesBySection.other,
  ].join("\n");

  const explicitMatch = explicitSearchText.match(
    /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\b/i,
  );
  if (explicitMatch) {
    const val = Number.parseFloat(explicitMatch[1]);
    if (!Number.isNaN(val) && val <= 40) return val;
  }

  // Restrict date-range fallback strictly to the Experience section so college dates
  // in Education (e.g., 2019–2023) or Projects never inflate work experience.
  const experienceText = structure.linesBySection.experience.join("\n");
  if (!experienceText) {
    return null;
  }

  const rangeRegex = /(20\d{2})\s*[–\-to]+\s*(20\d{2}|present|current)/gi;
  let minStart = Infinity;
  let maxEnd = 0;
  const currentYear = new Date().getFullYear();
  let match: RegExpExecArray | null;

  while ((match = rangeRegex.exec(experienceText)) !== null) {
    const start = Number(match[1]);
    const end = /present|current/i.test(match[2]) ? currentYear : Number(match[2]);
    if (start >= 2000 && end >= start && end <= currentYear + 1) {
      if (start < minStart) minStart = start;
      if (end > maxEnd) maxEnd = end;
    }
  }

  if (minStart !== Infinity && maxEnd >= minStart) {
    return Math.max(0, maxEnd - minStart);
  }

  return null;
}

function extractJdRequiredYears(jdText: string): { min: number; max: number } | null {
  const range = jdText.match(/(\d+)\s*[–\-to]+\s*(\d+)\s*(?:years?|yrs?)/i);
  if (range) {
    return { min: Number(range[1]), max: Number(range[2]) };
  }
  const single = jdText.match(/(\d+)\s*\+?\s*(?:years?|yrs?)/i);
  if (single) {
    const n = Number(single[1]);
    return { min: n, max: n + 3 };
  }
  return null;
}

function extractCleanJdTitle(jdFirstLine: string): string {
  // Strip location, company, or work-mode suffixes after —, –, |, (, or spaced hyphen
  return jdFirstLine
    .split(/\s*(?:—|–|\||\(|\s-\s)/)[0]
    .trim();
}

export function runAtsScan(resumeText: string, jdText: string): AtsScanResult {
  const cleanedResume = resumeText.trim();
  const cleanedJd = jdText.trim();
  const resumeLower = cleanedResume.toLowerCase();

  const words = cleanedResume.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const estimatedPages =
    wordCount === 0 ? 0 : Math.max(0.1, Math.round((wordCount / 460) * 10) / 10);
  const pageCountLabel = formatPageCount(estimatedPages);

  // 1. KEYWORD & SKILL MATCH (40 pts)
  const extractedResumeSkills = extractCanonicalSkills(cleanedResume);
  const resumeSkillSet = new Set(extractedResumeSkills);
  const { critical: jdCritical, secondary: jdSecondary } =
    extractJdSkillsByPriority(cleanedJd);

  const matchedCritical = jdCritical.filter((s) => resumeSkillSet.has(s));
  const missingCriticalKeywords = jdCritical.filter((s) => !resumeSkillSet.has(s));
  const matchedSecondary = jdSecondary.filter((s) => resumeSkillSet.has(s));
  const missingSecondaryKeywords = jdSecondary.filter((s) => !resumeSkillSet.has(s));

  const matchedKeywords = [...matchedCritical, ...matchedSecondary];

  let keywordRatio = 0;
  if (jdCritical.length > 0 || jdSecondary.length > 0) {
    const weightedTotal = jdCritical.length * 2 + jdSecondary.length * 1;
    const weightedHits = matchedCritical.length * 2 + matchedSecondary.length * 1;
    keywordRatio = weightedTotal > 0 ? weightedHits / weightedTotal : 0;
  } else {
    const jdWords = Array.from(
      new Set(
        cleanedJd
          .toLowerCase()
          .split(/[^a-z0-9+#]+/)
          .filter((w) => w.length >= 4),
      ),
    );
    const hits = jdWords.filter((w) => textContainsTerm(resumeLower, w)).length;
    keywordRatio =
      jdWords.length > 0 ? Math.min(1, hits / Math.min(25, jdWords.length)) : 0;
  }

  const keywordScore = Math.round(keywordRatio * 40);

  // 2. FORMATTING & PARSEABILITY (25 pts)
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(cleanedResume);
  const hasPhone = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|\+?\d[\d\s\-()]{8,15}/.test(
    cleanedResume,
  );
  const hasProfileLink =
    /linkedin\.com|github\.com|behance\.net|dribbble\.com|portfolio/i.test(cleanedResume);

  const structure = parseResumeSections(cleanedResume);
  const { detected: detectedSections, missing: missingSections } = structure;
  const coreSectionsPresent = ["Experience", "Skills", "Education"].filter((s) =>
    detectedSections.includes(s),
  ).length;

  const lengthIdeal = wordCount >= 220 && wordCount <= 980;
  const suspiciousSpecialGlyphs =
    (cleanedResume.match(/[│┃┆║■□◆●▪]/g) ?? []).length > 20;

  let formattingScore = 0;
  if (hasEmail) formattingScore += 5;
  if (hasPhone) formattingScore += 4;
  if (hasProfileLink) formattingScore += 3;
  formattingScore += Math.round((coreSectionsPresent / 3) * 8);
  if (lengthIdeal) formattingScore += 3;
  else if (wordCount >= 140 && wordCount <= 1250) formattingScore += 1;
  if (!suspiciousSpecialGlyphs) formattingScore += 2;
  formattingScore = Math.min(25, formattingScore);

  // 3. IMPACT & QUANTIFIED BULLET QUALITY (20 pts)
  // Ignore summary, skills, education, and header lines when identifying experience/project bullets.
  const bulletLines = structure.taggedLines
    .filter((item) => {
      if (item.isHeading) return false;
      if (
        item.section === "summary" ||
        item.section === "skills" ||
        item.section === "education"
      ) {
        return false;
      }

      const isExplicitBullet = /^[-•*–—]\s+/.test(item.line);
      if (isExplicitBullet) {
        return true;
      }

      // Allow implicit un-bulleted achievement sentences only within Experience or Projects
      if (item.section === "experience" || item.section === "projects") {
        const looksLikeMetadata =
          item.line.includes("@") ||
          item.line.includes("|") ||
          /^[A-Za-z &/]+:\s/.test(item.line);
        return item.line.length > 45 && /[a-z]/.test(item.line) && !looksLikeMetadata;
      }

      return false;
    })
    .map((item) => item.line);

  const bulletCount = bulletLines.length;

  const metricRegex =
    /(?:\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|(?:₹|\$|€|£)\s?\d+(?:\.\d+)?(?:\s?(?:k|m|b|l|lakh|lakhs|cr|crore|lpa))?\b|\b\d{1,3}(?:,\d{3})+\+?|\b\d+\+(?!\d)|\b\d+(?:\.\d+)?\s?(?:ms|sec|secs?|seconds?|min|mins?|minutes?|hrs?|hours?|days?|weeks?|months?|lpa|cr|crore|lakhs?|k|m|million|billion)\b|\bfrom\s+\d+(?:\.\d+)?\s+to\s+\d+(?:\.\d+)?\b|\b\d+\+?\s+(?:(?:production|monthly|active|sample|automated|enterprise|critical|core|new|daily|weekly|legacy|key|rest)\s+)*(?:apis?|endpoints?|services?|microservices?|modules?|features?|dashboards?|pipelines?|reports?|models?|clients?|customers?|users?|smes?|merchants?|engineers?|developers?|analysts?|members?|teams?|projects?|campaigns?|accounts?|deals?|issues?|bugs?|tickets?|incidents?|tests?|pdfs?|documents?|screens?|pages?|workflows?|integrations?|deployments?|releases?|stores?|warehouses?|vendors?|partners?|candidates?|hires?)\b)/i;

  const quantifiedBulletCount = bulletLines.filter((l) => metricRegex.test(l)).length;

  const actionVerbCount = bulletLines.filter((l) => {
    const cleaned = l.replace(/^[-•*–—]\s*/, "").toLowerCase();
    const firstWord = cleaned.split(/\s+/)[0]?.replace(/[^a-z]/g, "") ?? "";
    return STRONG_ACTION_VERBS.includes(firstWord);
  }).length;

  const weakPhrasesFound = WEAK_PHRASES.filter((p) => resumeLower.includes(p));

  const quantifiedRatio =
    bulletCount > 0 ? quantifiedBulletCount / Math.min(bulletCount, 8) : 0;
  const actionVerbRatio =
    bulletCount > 0 ? actionVerbCount / Math.min(bulletCount, 8) : 0;

  let impactScore =
    Math.min(11, Math.round(quantifiedRatio * 11)) +
    Math.min(7, Math.round(actionVerbRatio * 7)) +
    (weakPhrasesFound.length === 0 ? 2 : 0);
  impactScore = Math.min(20, impactScore);

  // 4. ROLE & EXPERIENCE ALIGNMENT (15 pts)
  const detectedYearsExp = detectYearsOfExperience(structure);
  const jdReqYears = extractJdRequiredYears(cleanedJd);

  let expPoints = 6;
  if (jdReqYears && detectedYearsExp !== null) {
    if (detectedYearsExp >= jdReqYears.min && detectedYearsExp <= jdReqYears.max + 3) {
      expPoints = 8;
    } else if (detectedYearsExp >= Math.max(0, jdReqYears.min - 1)) {
      expPoints = 6;
    } else {
      expPoints = 3;
    }
  } else if (detectedYearsExp !== null) {
    expPoints = 7;
  }

  // Title / headline alignment after stripping location/work-mode suffixes and city names
  const jdFirstLine = cleanedJd.split(/\r?\n/)[0] ?? "";
  const cleanJdTitle = extractCleanJdTitle(jdFirstLine);
  const jdTitleWords = cleanJdTitle
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .filter((w) => w.length >= 3 && !TITLE_STOPWORDS.has(w));
  const titleHits = jdTitleWords.filter((w) => textContainsTerm(resumeLower, w)).length;
  const titlePoints =
    jdTitleWords.length > 0
      ? Math.min(7, Math.round((titleHits / Math.min(4, jdTitleWords.length)) * 7))
      : 5;

  const roleAlignmentScore = Math.min(15, expPoints + titlePoints);

  const overallScore = Math.min(
    100,
    keywordScore + formattingScore + impactScore + roleAlignmentScore,
  );

  let verdict: AtsScanResult["verdict"] = "Low ATS fit";
  if (overallScore >= 80) verdict = "Strong match";
  else if (overallScore >= 65) verdict = "Competitive";
  else if (overallScore >= 45) verdict = "Needs tailoring";

  const checks: AtsCheckItem[] = [
    {
      id: "chk-contact",
      label: "Contact details parseable",
      passed: hasEmail && hasPhone,
      detail:
        hasEmail && hasPhone
          ? "Email address and phone number detected in selectable text."
          : "Add a plain-text email address and phone number in the document header.",
      impact: "High",
    },
    {
      id: "chk-links",
      label: "Profile or portfolio link",
      passed: hasProfileLink,
      detail: hasProfileLink
        ? "Detected a LinkedIn, GitHub, or portfolio URL."
        : "Include a LinkedIn, GitHub, or portfolio URL in the header so reviewers can inspect work directly.",
      impact: "Medium",
    },
    {
      id: "chk-sections",
      label: "Standard section headings",
      passed: coreSectionsPresent === 3,
      detail:
        coreSectionsPresent === 3
          ? "Detected Experience, Skills, and Education headings."
          : `Missing standard headings: ${["Experience", "Skills", "Education"]
              .filter((s) => !detectedSections.includes(s))
              .join(", ")}.`,
      impact: "High",
    },
    {
      id: "chk-length",
      label: "Word count and page density",
      passed: lengthIdeal,
      detail: lengthIdeal
        ? `${wordCount} words (${pageCountLabel}) falls within the standard 1–2 page target.`
        : wordCount < 220
          ? `${wordCount} words (${pageCountLabel}) is sparse; expand experience and project entries with scope and outcomes.`
          : `${wordCount} words (${pageCountLabel}) exceeds the standard 1–2 page range; condense older or repetitive entries.`,
      impact: "Medium",
    },
    {
      id: "chk-metrics",
      label: "Quantified outcomes",
      passed: quantifiedBulletCount >= 4,
      detail:
        quantifiedBulletCount >= 4
          ? `${quantifiedBulletCount} of ${bulletCount} bullets report measurable outcomes (%, currency, latency, or count).`
          : `${quantifiedBulletCount} quantified bullets detected; target at least 4–6 bullets with concrete numbers.`,
      impact: "High",
    },
    {
      id: "chk-weak-phrases",
      label: "Direct action verbs",
      passed: weakPhrasesFound.length === 0 && actionVerbCount >= 3,
      detail:
        weakPhrasesFound.length === 0 && actionVerbCount >= 3
          ? `${actionVerbCount} bullets open with direct action verbs and no passive filler phrases were detected.`
          : weakPhrasesFound.length > 0
            ? `Replace passive or filler phrasing (${weakPhrasesFound.slice(0, 3).join(", ")}) with direct action verbs.`
            : "Open experience bullets with concrete ownership verbs (Built, Reduced, Led, Engineered).",
      impact: "Medium",
    },
    {
      id: "chk-tables",
      label: "Single-column text cleanliness",
      passed: !suspiciousSpecialGlyphs,
      detail: !suspiciousSpecialGlyphs
        ? "No box-drawing glyphs or multi-column extraction artifacts detected."
        : "Detected repeated box-drawing or table glyphs that can scramble reading order in text-based parsers.",
      impact: "Low",
    },
  ];

  const recommendations: AtsScanResult["recommendations"] = [];

  if (missingCriticalKeywords.length > 0) {
    recommendations.push({
      priority: "High",
      title: `Cover ${Math.min(5, missingCriticalKeywords.length)} missing core skills from the target JD`,
      action: `Where accurate to your background, include ${missingCriticalKeywords
        .slice(0, 5)
        .join(", ")} in your Skills list and substantiate them inside an experience or project bullet.`,
    });
  }

  if (quantifiedBulletCount < 4) {
    recommendations.push({
      priority: "High",
      title: "Add measurable outcomes to experience bullets",
      action:
        "Pair actions and tools with concrete scale or deltas (for example, 'Reduced checkout p95 latency by 34% using Redis caching' or 'Managed ₹12L/mo Meta Ads spend at 3.4x ROAS').",
    });
  }

  if (coreSectionsPresent < 3) {
    recommendations.push({
      priority: "High",
      title: "Use conventional section headings",
      action:
        "Rename non-standard headings to Experience, Skills, Education, and Projects so parsers map each block accurately.",
    });
  }

  if (weakPhrasesFound.length > 0) {
    recommendations.push({
      priority: "Medium",
      title: "Replace passive filler phrasing with direct verbs",
      action: `Rewrite lines containing "${weakPhrasesFound.slice(0, 3).join('", "')}" so each bullet starts with what you built, changed, or owned.`,
    });
  }

  if (missingSecondaryKeywords.length > 0) {
    recommendations.push({
      priority: "Medium",
      title: "Address preferred skills from the description",
      action: `If you have direct experience with ${missingSecondaryKeywords
        .slice(0, 4)
        .join(", ")}, list them explicitly to close preferred-skill gaps.`,
    });
  }

  if (titlePoints < 5 && cleanJdTitle) {
    recommendations.push({
      priority: "Medium",
      title: "Align your headline with the target role title",
      action: `Reference the target role focus ("${cleanJdTitle.slice(0, 56)}") in your summary or title line so reviewers can verify alignment immediately.`,
    });
  }

  if (!hasProfileLink) {
    recommendations.push({
      priority: "Low",
      title: "Add a LinkedIn, GitHub, or portfolio link",
      action:
        "Place a plain-text profile URL (linkedin.com/in/..., github.com/..., or portfolio domain) alongside your email and phone in the header.",
    });
  }

  return {
    overallScore,
    verdict,
    pillars: {
      keywordMatch: {
        score: keywordScore,
        max: 40,
        ratio: Math.round(keywordRatio * 100),
      },
      formatting: { score: formattingScore, max: 25 },
      impactQuality: { score: impactScore, max: 20 },
      roleAlignment: { score: roleAlignmentScore, max: 15 },
    },
    matchedKeywords,
    missingCriticalKeywords,
    missingSecondaryKeywords,
    extractedResumeSkills,
    detectedSections,
    missingSections,
    checks,
    stats: {
      wordCount,
      estimatedPages,
      bulletCount,
      quantifiedBulletCount,
      actionVerbCount,
      detectedYearsExp,
    },
    recommendations,
  };
}

export function buildMarkdownAuditReport(
  result: AtsScanResult,
  targetLabel: string,
): string {
  const experienceLabel =
    result.stats.detectedYearsExp !== null
      ? `~${result.stats.detectedYearsExp} yrs`
      : "Not stated";

  return [
    `# Express Jobs resume check`,
    `**Target Role:** ${targetLabel}`,
    `**Overall Score:** ${result.overallScore}/100 (${result.verdict})`,
    "",
    "## Document Telemetry",
    "| Metric | Value |",
    "| --- | --- |",
    `| Words | ${result.stats.wordCount} |`,
    `| Pages | ${formatPageCount(result.stats.estimatedPages)} |`,
    `| Quantified bullets | ${result.stats.quantifiedBulletCount} / ${result.stats.bulletCount} |`,
    `| Action-verb bullets | ${result.stats.actionVerbCount} / ${result.stats.bulletCount} |`,
    `| Estimated experience | ${experienceLabel} |`,
    `| Detected sections | ${result.detectedSections.join(", ") || "None"} |`,
    "",
    "## Score Breakdown",
    `- Keyword & Skill Coverage: ${result.pillars.keywordMatch.score}/${result.pillars.keywordMatch.max} (${result.pillars.keywordMatch.ratio}% weighted match)`,
    `- Formatting & Parseability: ${result.pillars.formatting.score}/${result.pillars.formatting.max}`,
    `- Quantified Impact: ${result.pillars.impactQuality.score}/${result.pillars.impactQuality.max}`,
    `- Role & Seniority Alignment: ${result.pillars.roleAlignment.score}/${result.pillars.roleAlignment.max}`,
    "",
    "## Keyword Coverage",
    `- **Missing Core Skills (${result.missingCriticalKeywords.length}):** ${result.missingCriticalKeywords.join(", ") || "None"}`,
    `- **Missing Preferred Skills (${result.missingSecondaryKeywords.length}):** ${result.missingSecondaryKeywords.join(", ") || "None"}`,
    `- **Matched Skills (${result.matchedKeywords.length}):** ${result.matchedKeywords.join(", ") || "None"}`,
    "",
    "## Prioritized Revisions",
    ...(result.recommendations.length > 0
      ? result.recommendations.map(
          (rec) => `- **[${rec.priority}] ${rec.title}:** ${rec.action}`,
        )
      : ["- No critical revisions flagged."]),
    "",
    "## Parseability Diagnostics",
    ...result.checks.map(
      (chk) => `- [${chk.passed ? "Passed" : "Needs work"}] ${chk.label}: ${chk.detail}`,
    ),
  ].join("\n");
}
