import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lever } from "@/lib/ingest/connectors/lever";
import { experienceOf, needsAi, normalise, trackOf } from "@/lib/ingest/normalise";
import { cityOf, workModeOf } from "@/lib/ingest/normalise/place";
import { htmlToText, sectionItems, splitSections, summarise, unglue } from "@/lib/ingest/normalise/text";
import type { CompanyRecord, RawJob } from "@/lib/ingest/types";
import type { CategorySlug, ExperienceBand } from "@/types/portal";

interface Labelled {
  label: { category: CategorySlug; experienceBand: ExperienceBand | null };
  raw: { title: string; departments?: string[]; description: string };
}
const labelled = (name: string): Labelled[] =>
  JSON.parse(readFileSync(join(__dirname, "fixtures/normalise", `${name}.json`), "utf8")).jobs;

function accuracy(jobs: Labelled[]) {
  let track = 0;
  let experience = 0;
  for (const j of jobs) {
    if (trackOf(j.raw.title, j.raw.departments).category === j.label.category) track += 1;
    if (experienceOf(j.raw.title, j.raw.description).band === j.label.experienceBand) experience += 1;
  }
  return { track: track / jobs.length, experience: experience / jobs.length };
}

const COMPANY: CompanyRecord = { id: "c1", name: "Fampay", domain: "fampay.in", atsSystem: "lever", boardId: "fampay", careersUrl: null };
const raw = (over: Partial<RawJob>): RawJob => ({ sourceJobId: "1", title: "Software Engineer", url: "https://x.test/1", location: "Bengaluru", ...over });

describe("accuracy on hand-labelled real jobs (S0.5 acceptance: track ≥90%, experience ≥80%)", () => {
  // Regression floors. All three sets have been seen while tuning, so these are optimistic;
  // on unseen jobs track scored 82% (holdout-50) and 78% (holdout-60) before the fixes they prompted.
  it.each([
    ["labelled-200", 0.95, 0.95],
    ["holdout-50", 0.95, 0.95],
    ["holdout-60", 0.85, 0.95],
  ])("%s: track ≥ %d, experience ≥ %d", (name, minTrack, minExperience) => {
    const score = accuracy(labelled(name));
    expect(score.track).toBeGreaterThanOrEqual(minTrack);
    expect(score.experience).toBeGreaterThanOrEqual(minExperience);
  });
});

describe("track accuracy on the fresh sets (rules alone)", () => {
  // Honest rules-only scores when each set was first used: fresh-60 50/60 and fresh-80 68/80 (2026-12-22).
  // Both were then used to fix rules, so these floors guard against regressions, nothing more.
  // The AI step is scored by npm run tracks:eval.
  it.each([
    ["fresh-60", 0.95],
    ["fresh-80", 0.9],
  ])("%s: track ≥ %d", (name, min) => {
    const jobs = labelled(name);
    const right = jobs.filter((j) => trackOf(j.raw.title, j.raw.departments).category === j.label.category).length;
    expect(right / jobs.length).toBeGreaterThanOrEqual(min);
  });
});

describe("experience", () => {
  it.each([
    ["Experience: 3 to 9 years experience in Angular", 3, 9, "2–5 yrs"],
    ["You have 5+ years of experience in Go", 5, null, "5–8 yrs"],
    ["Minimum 8 years in enterprise sales", 8, null, "8+ yrs"],
    ["Graduate with 1.5-3 year of field sales experience", 1, 3, "0–2 yrs"],
    ["8 ~ 12 years of hands-on development", 8, 12, "8+ yrs"],
    ["0-2 years of experience in recruitment coordination", 0, 2, "0–2 yrs"],
  ])("%s", (text, min, max, band) => {
    expect(experienceOf("Engineer", text)).toMatchObject({
      minYears: min,
      maxYears: max,
      band,
    });
  });

  it("takes the main requirement, not a smaller sub-skill one", () => {
    expect(experienceOf("Engineer", "8+ years of experience overall, with 3+ years in Kafka").minYears).toBe(8);
  });

  it("ignores company age and history", () => {
    const text = "Bosch Group is more than 139 years old. Over the last 7 years we grew. 4 - 8 years experience with purchasing.";
    expect(experienceOf("Buyer", text)).toMatchObject({
      minYears: 4,
      maxYears: 8,
    });
  });

  it("reads years written in the title", () => {
    expect(experienceOf("Product Management - P4B (Experience : 6-9 yrs)", "").minYears).toBe(6);
  });

  it("uses a clear title level only when no years are stated", () => {
    expect(experienceOf("Product Management Intern", "").band).toBe("Intern / Fresher");
    expect(experienceOf("Senior Product Manager", "").band).toBe("5–8 yrs");
    expect(experienceOf("Staff Site Reliability Engineer", "").band).toBe("8+ yrs");
    expect(experienceOf("Senior SRE", "3+ years of experience").band).toBe("2–5 yrs");
  });

  it("says not stated instead of guessing", () => {
    expect(experienceOf("Account Manager", "Own key accounts in the region.")).toMatchObject({ band: null, minYears: null, maxYears: null });
  });

  it("doesn't treat roles about trainees as fresher roles", () => {
    expect(experienceOf("Assistant Manager – Training Academy & Trainee Engagement", "").band).not.toBe("Intern / Fresher");
  });
});

describe("experience from the system's own field (Keka)", () => {
  it("reads bare numbers, ranges and decimals, and wins over the text", () => {
    expect(experienceOf("Engineer", "10+ years of experience", "3-5")).toMatchObject({ band: "2–5 yrs", minYears: 3, maxYears: 5 });
    expect(experienceOf("Engineer", "", "2 - 4 Years")).toMatchObject({ minYears: 2, maxYears: 4 });
    expect(experienceOf("Engineer", "", "0.6 to 5")).toMatchObject({ minYears: 0, maxYears: 5 });
    expect(experienceOf("Engineer", "", "12")).toMatchObject({ band: "8+ yrs", minYears: 12, maxYears: null });
    expect(experienceOf("Associate", "", "Fresher").band).toBe("Intern / Fresher");
  });
  it("falls back to the text when the field can't be read", () => {
    expect(experienceOf("Engineer", "6+ years of experience", "As per role").minYears).toBe(6);
  });
});

describe("track", () => {
  it.each([
    ["Senior Software Engineer - Android", [], "software-cloud-security", "Backend / Mobile"],
    ["Staff Site Reliability Engineer", [], "software-cloud-security", "Cloud / DevOps"],
    ["Applied Scientist II - Recommendation", [], "ai-ml-data", "ML Engineer"],
    ["Software Development Engineer II", ["Data Engineering"], "ai-ml-data", "Data Analyst"],
    ["Staff Product Manager - Finance (RTR)", [], "product-design", "Product Manager"],
    ["Product Management - Lending Product", [], "product-design", "Product Manager"],
    ["Area Collections Manager - Lending (Frontend)", [], "finance-banking", "Risk Analyst"],
    ["Commercial Account Executive", [], "marketing-sales-growth", "Sales & Business Dev"],
    ["Senior Technical Program Manager", [], "consulting-ops-hr", "Supply Chain & Ops"],
    ["HR Recruiter- Talent Acquisition", [], "consulting-ops-hr", "HR / Talent Acquisition"],
    ["Deputy IT Product Owner (SAP O2C)", [], "software-cloud-security", "Software Engineer"],
    ["Lead Hardware Design Engineer", ["Engineering"], "other", "Hardware & Electronics"],
    ["DGM-Legal Contracts", ["Legal"], "other", "Legal"],
    // A clear sales title beats the product or tech word after it.
    ["Specialist Account Executive, Data Security", [], "marketing-sales-growth", "Sales & Business Dev"],
    ["Area Sales Manager - Manager - Lending (LRM)", ["Sales/Lending"], "marketing-sales-growth", "Sales & Business Dev"],
    // HR titles beat "partner"; quality titles beat "sales".
    ["Human Resource Business Partner _ Employee Relations", ["Human Resources"], "consulting-ops-hr", "HR / Talent Acquisition"],
    ["Intern - People Partner", [], "consulting-ops-hr", "HR / Talent Acquisition"],
    ["IN_RBIN_Deputy Manager_Sales Quality Warranty", ["Engineering"], "other", "Manufacturing & Quality"],
    ["Senior Copywriter", [], "marketing-sales-growth", "SEO & Content Strategy"],
    ["Senior Engineer - Data Modelling and Data Backend", ["Engineering"], "ai-ml-data", "Data Analyst"],
    ["Executive - SLP & Security", ["Supply Chain"], "consulting-ops-hr", "Supply Chain & Ops"],
    // "Security" alone is still software; physical security is field operations.
    ["Security Test Specialist", ["Engineering"], "software-cloud-security", "Cybersecurity Analyst"],
    // Business systems are IT work; controls and controlling are finance.
    ["Solutions Manager II, Finance Systems", ["Information Technology"], "software-cloud-security", "Software Engineer"],
    ["HRIT_SME_Ban", ["Other"], "software-cloud-security", "Software Engineer"],
    ["Internal Controls Senior Specialist for Global Foreign Trade - Import Operations", ["Supply Chain"], "finance-banking", "Financial Analyst"],
    ["IN_RBAI_Business Analyst - Product Controlling_IN", ["Accounting/Auditing"], "finance-banking", "Financial Analyst"],
  ])("%s → %s", (title, departments, category, subRole) => {
    expect(trackOf(title, departments)).toMatchObject({ category, subRole });
  });

  it("pre-sales is software, but left to the AI step (it depends on the industry)", () => {
    expect(trackOf("Senior Sales Engineer", ["Sales Engineering"])).toMatchObject({ category: "software-cloud-security", rule: "presales" });
    expect(trackOf("Pre-Sales Manager")).toMatchObject({ rule: "presales" });
    expect(needsAi("presales")).toBe(true);
  });

  it("reads a customer service department as service, not tech support", () => {
    expect(trackOf("CST - Associate - Email CST", ["Operations & Support/Customer Service Team (CST)"])).toMatchObject({ category: "consulting-ops-hr", rule: "dept-customer-service" });
  });

  it("an engineering department lets an engineering title decide (not the plant rule)", () => {
    expect(trackOf("Director of Engineering", ["Engineering/General Engineering"]).category).toBe("software-cloud-security");
    expect(trackOf("Engineering Manager", ["Engineering/Backend"]).category).toBe("software-cloud-security");
    expect(trackOf("Shift Lead", ["Manufacturing Engineering"]).category).toBe("other");
  });

  // Definitions decided 2026-12-22.
  it("building agents or voice AI is the AI track; software and sales roles with AI stay put", () => {
    expect(trackOf("Director of Engineering, Agentic Connectors", ["Engineering/General Engineering"]).category).toBe("ai-ml-data");
    expect(trackOf("Technical Lead (Voice AI)", ["Engineering"]).category).toBe("ai-ml-data");
    expect(trackOf("AI Native Builder/Architect", ["Engineering"]).category).toBe("ai-ml-data");
    expect(trackOf("Sr. Software Engineer (Voice AI)", ["Engineering"]).category).toBe("software-cloud-security");
    expect(trackOf("Enterprise GTM Lead, Inference and Agentic AI", ["Sales/Inference and Agentic AI"]).category).toBe("marketing-sales-growth");
  });

  it("systems, V&V and system test engineering is other unless the title says software", () => {
    expect(trackOf("Deputy Manager_eAxle System Architect", ["Engineering"])).toMatchObject({ category: "other", rule: "systems-eng" });
    expect(trackOf("Senior System Test Engineer", ["Engineering"]).category).toBe("other");
    expect(trackOf("VnV Testing - Security Testing", ["Engineering"])).toMatchObject({ category: "other", rule: "vv" });
    expect(trackOf("ADAS SW/System Test Expert", ["Engineering"]).category).toBe("software-cloud-security");
    expect(trackOf("Linux System Engineer").category).toBe("software-cloud-security");
    expect(trackOf("Senior Engineering Manager - Systems Engineering", ["Engineering"]).category).toBe("software-cloud-security");
  });

  it("a Design Engineer is mechanical or electronics design unless the department says product", () => {
    expect(trackOf("Senior Design Engineer - ECU Mechanics", ["Engineering"])).toMatchObject({ category: "other", rule: "design-engineer" });
    expect(trackOf("Lead Design Engineer", ["Product/Design"]).category).toBe("product-design");
  });

  it("falls back to the department when the title says nothing", () => {
    expect(trackOf("Cateogry Expert", ["Purchasing"]).category).toBe("consulting-ops-hr");
    expect(trackOf("Agent Solutions Lead", ["Sales/GTM"]).category).toBe("marketing-sales-growth");
  });

  it("files what it can't classify under Other, not a guess", () => {
    expect(trackOf("Process owner", [])).toMatchObject({
      category: "other",
      rule: "unclassified",
    });
  });
});

describe("city and work mode", () => {
  it.each([
    ["bangalore, , India", "Bengaluru"],
    ["hosur road bangalore, , India", "Bengaluru"],
    ["Gurgaon, Haryana", "Gurugram / NCR"],
    ["New Delhi", "Gurugram / NCR"],
    ["Sanand, GJ, India", "Ahmedabad"],
    ["Mohali, IND", "Chandigarh"],
    ["telengana, , India", "Hyderabad"],
    ["Kurli, MH, India", "Other cities"],
  ])("%s → %s", (location, city) => {
    expect(cityOf(raw({ location }), "On-site")).toBe(city);
  });

  it("takes the first city of several, and falls back to other locations", () => {
    expect(cityOf(raw({ location: "Bangalore, IND; Mohali, IND" }), "On-site")).toBe("Bengaluru");
    expect(cityOf(raw({ location: "Singapore", otherLocations: ["Pune"] }), "On-site")).toBe("Pune");
  });

  it("files India-wide remote jobs under Remote (India)", () => {
    expect(cityOf(raw({ location: "Remote - India" }), "Remote")).toBe("Remote (India)");
  });

  it("reads work mode from the field, then location, then clear statements", () => {
    expect(workModeOf(raw({ workplace: "hybrid" }), "")).toBe("Hybrid");
    expect(workModeOf(raw({ location: "Remote - India" }), "")).toBe("Remote");
    expect(workModeOf(raw({}), "Work Model: Hybrid, 3 days per week in office")).toBe("Hybrid");
    expect(workModeOf(raw({}), "You'll work with remote teams across the globe")).toBe("On-site");
  });
});

describe("description sections", () => {
  const html =
    "<p>About Acme</p><p>Acme builds payments for India.</p><h3>What you'll do</h3><ul><li>Build APIs in Go</li><li>Own reliability</li></ul>" +
    "<h3>What we're looking for</h3><ul><li>3+ years of backend experience</li><li>PostgreSQL &amp; Kafka</li></ul><h3>Nice to have</h3><ul><li>Kubernetes</li></ul>";

  it("turns HTML into lines with list markers", () => {
    expect(htmlToText(html)).toContain("• Build APIs in Go");
  });

  it("finds responsibilities, requirements and nice-to-haves", () => {
    const sections = splitSections(htmlToText(html));
    expect(sectionItems(sections, "responsibilities")).toEqual(["Build APIs in Go", "Own reliability"]);
    expect(sectionItems(sections, "requirements")).toEqual(["3+ years of backend experience", "PostgreSQL & Kafka"]);
    expect(sectionItems(sections, "preferred")).toEqual(["Kubernetes"]);
  });
  // Patterns seen on real boards (2026-12-22 review of the first real run).
  it("joins paragraphs hard-wrapped into one <p> per line (SmartRecruiters)", () => {
    const wrapped =
      "<p>● Graduate with 4-6 years of field sales experience; Fluency in local language and working</p><p>knowledge of English</p><p>● Good working knowledge of e-commerce and online marketing</p><p>channels</p>";
    expect(htmlToText(wrapped).split("\n")).toEqual([
      "• Graduate with 4-6 years of field sales experience; Fluency in local language and working knowledge of English",
      "• Good working knowledge of e-commerce and online marketing channels",
    ]);
  });

  it("reads typed bullets (●, -Item) as list items, not headings", () => {
    const sections = splitSections(
      htmlToText(
        "<p>Desired Skill</p><p>● Effective communication skills</p><p>-Own ad revenue for assigned accounts</p><p>o Review CapEx proposals</p>",
      ),
    );
    expect(sectionItems(sections, "requirements")).toEqual([
      "Effective communication skills",
      "Own ad revenue for assigned accounts",
      "Review CapEx proposals",
    ]);
  });

  it("knows more requirement headings and files duty sub-headings under the duties", () => {
    const sections = splitSections(
      htmlToText(
        "<h3>Role Summary -</h3><p>The role holder oversees onboarding and account management of top restaurant partners.</p>" +
          "<h3>Team Management:</h3><ul><li>Present the plan of action to the team</li></ul>" +
          "<h3>What we look for</h3><ul><li>5+ years of sales experience</li></ul>",
      ),
    );
    expect(sectionItems(sections, "responsibilities")).toEqual(["Present the plan of action to the team"]);
    expect(sectionItems(sections, "requirements")).toEqual(["5+ years of sales experience"]);
  });
});

describe("skills split", () => {
  it("keeps nice-to-have skills out of the required list, and never lists one twice", () => {
    const job = normalise(
      raw({
        title: "Backend Engineer",
        descriptionHtml:
          "<h3>Requirements</h3><ul><li>Strong Python and PostgreSQL</li></ul><h3>Nice to have</h3><ul><li>Kubernetes, Python</li></ul>",
      }),
      COMPANY,
    );
    expect(job?.skills).toContain("Python");
    expect(job?.skills).not.toContain("Kubernetes");
    expect(job?.preferredSkills).toEqual(["Kubernetes"]);
  });
});

describe("summary (About the role)", () => {
  const sum = (html: string, company = "Okta") => summarise(splitSections(htmlToText(html)), company);

  it("skips a company blurb that names the company, and uses the role paragraph", () => {
    expect(
      sum(
        "<p>Identity is the key to unlocking the potential of AI. Okta secures AI by building trusted infrastructure for everyone.</p>" +
          "<p>As a Staff Engineer, you will lead the design of our identity administration features end to end.</p>",
      ),
    ).toBe("As a Staff Engineer, you will lead the design of our identity administration features end to end.");
  });

  it("keeps a role paragraph that mentions the company", () => {
    expect(
      sum(
        "<p>As an Account Executive at Databricks, you will build our India business with strategic customers.</p>",
        "Databricks",
      ),
    ).toContain("As an Account Executive at Databricks");
  });

  it("treats 'About the team' as a blurb and prefers the role summary", () => {
    expect(
      sum(
        "<h3>About the Team -</h3><p>Swiggy Dineout is building India’s largest dining out platform for its</p><p>partner restaurants across 34 cities.</p>" +
          "<h3>Role Summary -</h3><p>The role holder is expected to oversee the onboarding and account management of top partners.</p>",
        "Swiggy",
      ),
    ).toBe("The role holder is expected to oversee the onboarding and account management of top partners.");
  });

  it("ignores hiring boilerplate, falls back to the first duty, and leaves scraps out", () => {
    expect(
      sum(
        "<p>We’re looking for someone who meets the minimum requirements to be considered for the role.</p><h3>Responsibilities</h3><ul><li>Own the monthly close and reporting to the board</li></ul>",
        "Stripe",
      ),
    ).toBe("Own the monthly close and reporting to the board");
    expect(sum("<p>what is CRED?</p><h3>Responsibilities</h3><ul><li>Functional Role</li></ul>", "Prefr (CRED)")).toBe(
      "",
    );
  });
});

describe("normalise (end to end on the Lever fixture)", () => {
  const fixture = readFileSync(join(__dirname, "fixtures/ats/lever.json"), "utf8");
  const ctx = { fetch: async () => new Response(fixture) };

  it("keeps India jobs, drops the rest, and fills every listing field", async () => {
    const jobs = await lever.fetchBoard(COMPANY, ctx);
    const out = jobs.map((j) => normalise(j, COMPANY));
    expect(out[2]).toBeNull(); // Singapore
    const people = out[1]!;
    expect(people).toMatchObject({
      title: "People and Culture Manager",
      company: "Fampay",
      category: "consulting-ops-hr",
      city: "Bengaluru",
      workMode: "On-site",
      salary: null,
      notice: null,
      source: {
        system: "lever",
        boardId: "fampay",
        companyDomain: "fampay.in",
      },
      rawLocation: "Bengaluru; Mumbai",
    });
    expect(people.applyUrl).toMatch(/\/apply$/);
    expect(people.summary.length).toBeGreaterThan(20);
    expect(people.requirements.length).toBeGreaterThan(0);
    expect(out[0]!.category).toBe("ai-ml-data");
  });
});

describe("skills", () => {
  it("come from the job, not the company blurb", () => {
    const html =
      "<h3>About Swiggy</h3><p>Built on robust ML technology and Kubernetes at scale.</p>" +
      "<h3>Job Description</h3><ul><li>Sign contracts with restaurants</li></ul><h3>Desired Candidate</h3><ul><li>Excellent negotiation and Excel skills</li></ul>";
    const job = normalise(raw({ title: "Growth Manager I", descriptionHtml: html }), COMPANY)!;
    expect(job.skills).not.toContain("Machine Learning");
    expect(job.skills).not.toContain("Kubernetes");
    expect(job.requirements).toEqual(["Excellent negotiation and Excel skills"]);
  });
});

describe("listings whose line breaks were lost at the source", () => {
  // Bosch "Software Specialist" on SmartRecruiters, 2026-12-22, as the API sends it.
  const bosch =
    "<h3>Job Description</h3><p>Location: BangaloreKey Tasks:Responsible for design of features related to Software " +
    "Update-OTA componentBuild prototypes, products, and systems for testingConcept, design and realization of " +
    "features across multiple software layersMandatory SkillsGood hands-on experience in embedded C++ programming and debugging on Linux</p>";

  it("splits the glued words back into lines, so headings are found", () => {
    const text = htmlToText(bosch);
    expect(text.split("\n")).toEqual([
      "Job Description",
      "Location: Bangalore",
      "Key Tasks:",
      "Responsible for design of features related to Software Update-OTA component",
      "Build prototypes, products, and systems for testing",
      "Concept, design and realization of features across multiple software layers",
      "Mandatory Skills",
      "Good hands-on experience in embedded C++ programming and debugging on Linux",
    ]);
    const sections = splitSections(text);
    expect(sectionItems(sections, "responsibilities")).toContain("Build prototypes, products, and systems for testing");
    expect(sectionItems(sections, "requirements")).toEqual([
      "Good hands-on experience in embedded C++ programming and debugging on Linux",
    ]);
  });

  it("leaves product names and code alone", () => {
    for (const line of [
      "Experience with ServiceNow, PowerPoint, TensorFlow, SharePoint, CloudFormation and SuccessFactors",
      "Use OneDrive, WhatsApp, ClickHouse and LlamaIndex daily",
      "Store tokens in localStorage, call useEffect, ship on iPhone and macOS",
      "See https://example.com/careersPage or mail jobs@exampleCorp.com",
      "AWS CodeBuild/CodePipeline, a TechLead role",
    ]) {
      expect(unglue(line)).toEqual([line]);
    }
  });

  it("splits after a bracket or an acronym glued to the next line", () => {
    expect(unglue("Good hands-on expertise in C++, UML (Enterprise Architect)Domain knowledge on Automotive")).toEqual([
      "Good hands-on expertise in C++, UML (Enterprise Architect)",
      "Domain knowledge on Automotive",
    ]);
    expect(unglue("Working experience in QNX/AUTOSAR/ Adaptive AUTOSARAbility to analyze problems")).toEqual([
      "Working experience in QNX/AUTOSAR/ Adaptive AUTOSAR",
      "Ability to analyze problems",
    ]);
    for (const line of ["Experience with SQLServer and HTMLParser (or similar)", "Use MSBuild and (Py)Spark daily"]) {
      expect(unglue(line)).toEqual([line]);
    }
  });

  it("splits after a section name glued to the next line", () => {
    expect(unglue("Key ResponsibilitiesArchitecture DesignMinimum 2+ years of experience")).toEqual([
      "Key Responsibilities",
      "Architecture Design",
      "Minimum 2+ years of experience",
    ]);
  });

  it("doesn't list the location line as a duty", () => {
    const sections = splitSections("Key Tasks:\nLocation: Bangalore\nBuild prototypes for testing");
    expect(sectionItems(sections, "responsibilities")).toEqual(["Build prototypes for testing"]);
  });

  it("splits a single glue only when the second word starts a line", () => {
    expect(unglue("Strong communication skillsStrong analytical thinking")).toEqual([
      "Strong communication skills",
      "Strong analytical thinking",
    ]);
    expect(unglue("Python programming ResponsibilitiesDesign data pipelines")).toEqual([
      "Python programming Responsibilities",
      "Design data pipelines",
    ]);
  });
});

// Patterns seen on live listings (2026-12-24 review).
describe("listing text clean-up (B1)", () => {
  const items = (html: string, kind: "responsibilities" | "requirements" | "preferred") =>
    sectionItems(splitSections(htmlToText(html)), kind);

  it("decodes text that was escaped twice, and dashes and quotes by name", () => {
    expect(htmlToText("<p>What &amp;quot;good&amp;quot; means &amp;amp; why &mdash; it&rsquo;s clear</p>")).toBe(
      'What "good" means & why — it’s clear',
    );
  });

  it("keeps list items whose text sits in its own paragraph", () => {
    expect(items("<h3>Responsibilities</h3><ul><li><p>Build APIs</p></li><li><p></p></li><li><p>Own uptime</p></li></ul>", "responsibilities")).toEqual([
      "Build APIs",
      "Own uptime",
    ]);
  });

  it("knows headings with curly apostrophes, numbers, emoji and questions", () => {
    for (const h of ["What you’ll do", "What You’ll Be Doing", "What will I be doing?", "The impact you will have"])
      expect(items(`<p>${h}</p><ul><li>Build APIs in Go</li></ul>`, "responsibilities"), h).toEqual(["Build APIs in Go"]);
    for (const h of ["What you’ll bring", "What you will need", "8. Key Skills & Competencies", "**What skills do I need?**", "🎯 What skills you need to have"])
      expect(items(`<p>${h}</p><ul><li>Three years of Go</li></ul>`, "requirements"), h).toEqual(["Three years of Go"]);
  });

  it("reads a short line about experience as a requirement, not a heading", () => {
    expect(items("<h3>Requirements</h3><p>Good hands-on experience in C++</p><p>Knowledge of SQL is preferred.</p><p>Linux</p>", "requirements")).toEqual([
      "Good hands-on experience in C++",
      "Knowledge of SQL is preferred.",
      "Linux",
    ]);
  });

  it("splits a heading from the text on its line, and still finds the summary there", () => {
    const sections = splitSections(
      htmlToText("<p>Technical Skills:The Software Architect will be responsible for the design of our braking software.</p>"),
    );
    expect(sections.map((s) => s.kind)).toEqual(["requirements"]);
    expect(summarise(sections, "Bosch")).toBe("The Software Architect will be responsible for the design of our braking software.");
  });

  it("splits sentences that lost their line break, but not product names", () => {
    expect(htmlToText("<p>Know modern DevOps practices.Tasks / Responsibilities:</p>").split("\n")).toEqual([
      "Know modern DevOps practices.",
      "Tasks / Responsibilities:",
    ]);
    expect(htmlToText("<p>Use Node.js, ASP.Net and Socket.IO</p>")).toBe("Use Node.js, ASP.Net and Socket.IO");
  });

  it("drops staff-only posts and the numbers in front of titles", () => {
    const titleOf = (title: string) => normalise(raw({ title, descriptionHtml: "<p>Build payments.</p>" }), COMPANY)?.title;
    expect(titleOf("12.Employee Referral (PayPay India) - For Internal Use Only")).toBeUndefined();
    expect(titleOf("05. Sr.Technical Program Manager")).toBe("Sr.Technical Program Manager");
    expect(titleOf("3D Artist")).toBe("3D Artist");
  });

  it("drops test postings and keeps real testing jobs", () => {
    const listed = (title: string, descriptionHtml: string) => normalise(raw({ title, descriptionHtml }), COMPANY) !== null;
    expect(listed("test", "<p>hgfhfgh</p>")).toBe(false);
    expect(listed("Test Jerin", "<ul><li>Test 1</li><li>Test 2</li></ul>")).toBe(false);
    expect(listed("Software Engineer", "<p>lorem ipsum dolor</p>")).toBe(false);
    expect(listed("SDE", "<p>Test job description</p>".repeat(8))).toBe(false);
    expect(listed("Test Engineer", "<p>Test brakes.</p>")).toBe(true);
    expect(listed("Software Engineer in Test", "<p>Own our test automation.</p>")).toBe(true);
    expect(listed("Test Employee - Executive", `<p>${"We are an equal opportunity employer and welcome all. ".repeat(3)}</p>`)).toBe(true);
  });
});
