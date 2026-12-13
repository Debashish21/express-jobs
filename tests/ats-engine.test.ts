import { describe, it, expect } from "vitest";
import {
  buildMarkdownAuditReport,
  extractCanonicalSkills,
  runAtsScan,
} from "@/lib/ats-engine";
import { ROLE_JD_TEMPLATES, SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";

describe("ATS Engine", () => {
  it("normalizes Indian ATS skill synonyms without double-counting overlapping families", () => {
    const skills = extractCanonicalSkills(
      "Built GenAI apps with JS, PowerBI, K8s, Spring Boot, PostgreSQL, CRM, and FP&A variance tracking.",
    );
    expect(skills).toContain("Generative AI");
    expect(skills).toContain("JavaScript");
    expect(skills).toContain("Power BI");
    expect(skills).toContain("Kubernetes");
    expect(skills).toContain("FP&A");
    expect(skills).toContain("Spring Boot");
    expect(skills).toContain("PostgreSQL");
    expect(skills).toContain("CRM / HubSpot");

    // Ensure no double-counting across distinct canonical skills
    expect(skills).not.toContain("Java");
    expect(skills).not.toContain("SQL");
    expect(skills).not.toContain("Growth Marketing");
  });

  it("prevents false positives on ambiguous English words like go-to-market, excel, swift, and ca", () => {
    const prose =
      "We own go-to-market strategy across Android and iOS surfaces, excel in fast-paced teams, and deliver swift resolution for circa 200 accounts.";
    const extracted = extractCanonicalSkills(prose);

    expect(extracted).toContain("Product Strategy");
    expect(extracted).not.toContain("Go");
    expect(extracted).not.toContain("Excel");
    expect(extracted).not.toContain("Swift");
    expect(extracted).not.toContain("Accounting");

    const explicitSkills = extractCanonicalSkills(
      "Core stack: Go, Swift, Excel dashboards, and CA / CFA reporting.",
    );
    expect(explicitSkills).toContain("Go");
    expect(explicitSkills).toContain("Swift");
    expect(explicitSkills).toContain("Excel");
    expect(explicitSkills).toContain("Accounting");
  });

  it("excludes Education and Projects date ranges from detectedYearsExp", () => {
    const fresherResume = `
      ANANYA RAO
      Bengaluru | ananya@email.com | +91 98765 43210 | linkedin.com/in/ananyarao

      PROJECTS
      Campus Scheduler | 2021 – 2023
      - Built a timetable planner in React and Node.js for 1,200 students.

      SKILLS
      React, Node.js, TypeScript

      EDUCATION
      B.Tech in Computer Science — NIT Surathkal | 2019 – 2023
    `;
    const jd = `Software Engineer — Bengaluru\nRequired: React, Node.js, TypeScript.`;
    const fresherResult = runAtsScan(fresherResume, jd);
    expect(fresherResult.stats.detectedYearsExp).toBeNull();

    const currentYear = new Date().getFullYear();
    const expResume = `
      ROHAN MEHTA
      rohan@email.com | +91 98765 43210

      EXPERIENCE
      Software Engineer | Acme India | 2024 – Present
      - Built 18 REST APIs in Node.js and resolved 60+ production issues.

      EDUCATION
      B.Tech Computer Science | 2019 – 2023
    `;
    const expResult = runAtsScan(expResume, jd);
    expect(expResult.stats.detectedYearsExp).toBe(Math.max(0, currentYear - 2024));
  });

  it("strips location/mode suffixes and ignores Indian city names in role title alignment", () => {
    const jd = `
      Principal Security Architect — Bengaluru (Hybrid)
      Required: AppSec, Cloud Security, SIEM / SOC.
    `;
    const mismatchedResume = `
      VIKRAM NAIR
      Bengaluru, India (Hybrid) | vikram@email.com | +91 98111 22334

      SUMMARY
      Marketing analyst based in Bengaluru open to hybrid roles.

      EXPERIENCE
      Marketing Analyst | BrandCo, Bengaluru | 2023 – 2025
      - Managed Google Ads campaigns across 12 cities.

      SKILLS
      Google Ads, GA4

      EDUCATION
      BBA — Bengaluru | 2020 – 2023
    `;
    const result = runAtsScan(mismatchedResume, jd);
    // City "Bengaluru" and mode "Hybrid" must not award titlePoints (titlePoints === 0 -> roleAlignment <= expPoints 7)
    expect(result.pillars.roleAlignment.score).toBeLessThanOrEqual(7);
  });

  it("counts integer impact metrics while ignoring summary and skills lines as bullets", () => {
    const resume = `
      NEHA KULKARNI
      neha@email.com | +91 98222 11111 | github.com/nehak

      SUMMARY
      Backend engineer with 3 years of experience building high-volume APIs and distributed services across fintech systems.

      EXPERIENCE
      Backend Engineer | FinStack | 2023 – Present
      - Built 18 REST APIs in Node.js backed by PostgreSQL.
      - Resolved 60+ production issues during peak festive sales.
      - Collaborated with design teams on internal documentation.

      SKILLS
      Languages & Frameworks: TypeScript, Node.js, PostgreSQL, REST APIs, Redis, Git

      EDUCATION
      B.E. Computer Engineering | 2019 – 2023
    `;
    const jd = `Backend Engineer — Pune\nRequired: Node.js, PostgreSQL, REST APIs.`;
    const result = runAtsScan(resume, jd);

    expect(result.stats.bulletCount).toBe(3);
    expect(result.stats.quantifiedBulletCount).toBe(2);
    expect(result.stats.actionVerbCount).toBe(2);
  });

  it("scores the reference SWE sample resume authentically with actionable gaps and telemetry", () => {
    const sdeTemplate = ROLE_JD_TEMPLATES.find((t) => t.id === "tpl-sde");
    expect(sdeTemplate).toBeDefined();

    const result = runAtsScan(SAMPLE_RESUME_TEXT, sdeTemplate!.jdText);

    expect(result.overallScore).toBeGreaterThanOrEqual(70);
    expect(result.overallScore).toBeLessThanOrEqual(84);
    expect(result.matchedKeywords).toContain("TypeScript");
    expect(result.matchedKeywords).toContain("React");
    expect(result.matchedKeywords).toContain("Node.js");
    expect(result.matchedKeywords).toContain("PostgreSQL");
    expect(result.missingCriticalKeywords).toContain("System Design");
    expect(result.missingCriticalKeywords).toContain("Docker");
    expect(result.stats.quantifiedBulletCount).toBeGreaterThanOrEqual(4);
    expect(result.checks.find((c) => c.id === "chk-weak-phrases")?.passed).toBe(false);
    expect(result.detectedSections).toContain("Experience");
    expect(result.detectedSections).toContain("Skills");
    expect(result.detectedSections).toContain("Education");

    const markdown = buildMarkdownAuditReport(result, sdeTemplate!.title);
    expect(markdown).toContain("## Document Telemetry");
    expect(markdown).toContain("| Words |");
    expect(markdown).toContain("| Pages |");
    expect(markdown).toContain("| Quantified bullets |");
    expect(markdown).toContain("| Action-verb bullets |");
    expect(markdown).toContain("| Estimated experience |");
    expect(markdown).toContain("| Detected sections |");
  });

  it("flags missing core skills and weak resume structure honestly", () => {
    const financeTemplate = ROLE_JD_TEMPLATES.find((t) => t.id === "tpl-ib-finance");
    expect(financeTemplate).toBeDefined();

    const weakResume = `
      Hardworking results-driven team player responsible for worked on general tasks in a fast-paced environment.
      Interested in opportunities.
    `;
    const result = runAtsScan(weakResume, financeTemplate!.jdText);

    expect(result.overallScore).toBeLessThan(40);
    expect(result.verdict).toBe("Low ATS fit");
    expect(result.missingCriticalKeywords).toContain("Financial Modeling");
    expect(result.missingCriticalKeywords).toContain("DCF Valuation");
    expect(result.checks.find((c) => c.id === "chk-contact")?.passed).toBe(false);
    expect(result.checks.find((c) => c.id === "chk-sections")?.passed).toBe(false);
    expect(result.recommendations.some((r) => r.priority === "High")).toBe(true);
  });

  it("separates core JD skills from Good-to-Have skills", () => {
    const jd = `
      Data Analyst — Bengaluru
      Required: SQL, Python, Power BI, Excel.
      Good to have: Tableau, dbt.
    `;
    const resume = `
      Priya Nair | priya@email.com | +91 98111 22334 | linkedin.com/in/priyanair
      EXPERIENCE
      - Built SQL queries and Power BI dashboards in Excel and Python saving 12 hours weekly.
      SKILLS
      SQL, Python, Power BI, Excel
      EDUCATION
      B.Sc Statistics
    `;
    const result = runAtsScan(resume, jd);
    expect(result.missingCriticalKeywords).toEqual([]);
    expect(result.missingSecondaryKeywords).toContain("Tableau");
    expect(result.missingSecondaryKeywords).toContain("dbt");
  });
});
