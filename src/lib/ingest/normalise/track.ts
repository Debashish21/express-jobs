import type { CategorySlug } from "@/types/portal";

export interface Track {
  category: CategorySlug;
  subRole: string;
  /** Which rule decided it, for checking. */
  rule: string;
}

type Rule = [name: string, category: CategorySlug, re: RegExp];

/**
 * Title rules, first match wins. The order matters: program and project managers are operations
 * even on software teams; a clear sales title beats the product or tech word after it ("Account
 * Executive, Data Security", "Area Sales Manager - Lending"); data science beats "risk"; software
 * words beat "AI"; HR and quality titles beat "partner" and "sales"; sales beats finance words
 * ("Finance Content Creator"); plant and hardware words come late so software titles win.
 */
const TITLE_RULES: Rule[] = [
  // Enterprise IT platforms are software work even when the title says "product owner" or "consultant".
  ["enterprise-it", "software-cloud-security", /\bsap\b|\bs\/4\s*hana\b|\babap\b|\berp\b|\bd365\b|\bdynamics 365\b|\bservicenow\b|\boracle (apps|ebs|fusion|cloud)\b|\bit product owner\b|\b(finance|financial|hr|people|sales|business) systems\b|\bepm\b|\bhris\b|\bhrit\b/i],
  ["training", "consulting-ops-hr", /\binstructional design|\btrainer\b|\blearning (&|and) development\b|\bl&d\b/i],
  ["field-ops", "consulting-ops-hr", /\bfulfil+ment\b|\bfleet\b|\blast[- ]mile\b|\bdark store\b|\bwarehouse\b|\bloss prevention\b|\bslp\b|\bsecurity (&|and) investigation/i],
  ["program-manager", "consulting-ops-hr", /\b(program(me)?|project) manag(er|ement)\b|\bs?p[jg]m\b|\bscrum master\b|\bdelivery (manager|lead|head)\b|\bmanager,? delivery\b|\bstrategy (&|and) operations\b|\bvalue stream\b/i],
  ["product", "product-design", /\bproduct (manager|management|owner|lead|designer|design|builder|analyst|operations)\b|\bdesigner\b|\bux\b|\bui\s*\/\s*ux\b|\buser research|\bux research/i],
  // A sales job title, wherever the product it sells appears. Pre-sales is technical (software).
  ["sales-title", "marketing-sales-growth", /\baccount executive\b|\b(area|regional|zonal|city|territory|cluster|inside|field|enterprise|channel) sales\b|(?<!pre[- ]?)\bsales (manager|executive|officer|associate|representative|specialist|director|head|lead)\b|\btele[- ]?sales\b/i],
  ["lending", "finance-banking", /\bcollections?\b|\blending\b|\bunderwrit/i],
  ["ai-ml", "ai-ml-data", /\bdata scien|\bmachine learning\b|\bml\b|\bmlops\b|\bapplied scientist\b|\bresearch scientist\b|\bai (engineer|architect|researcher|research|scientist|specialist|technology)|\b(generative|gen) ?ai\b|\bllm\b|\bdeep learning\b|\bcomputer vision\b|\bnlp\b|\bbig data\b|\bdata (architect|lakehouse|intelligence|platform|backend|warehous\w*)\b|\bdata model(l)?(ing|er)\b|\betl\b|\bai\b.*\b(specialist|research)/i],
  // Pre-sales and sales engineers: software pre-sales at a SaaS company, industrial sales at a
  // manufacturer. The rules guess software; the AI step reads the description and decides.
  ["presales", "software-cloud-security", /\bpre-?sales\b|\bsales engineer/i],
  // Building agents, voice or conversational AI is the AI track, unless the title says it's a
  // software role where AI is one feature ("Sr. Software Engineer (Voice AI)") or a sales role.
  ["ai-app", "ai-ml-data", /^(?!.*\b(software|backend|back-end|full[- ]?stack|front[- ]?end|sde|gtm|go[- ]to[- ]market|sales|marketing|account|partner\w*|business development)\b).*(\bagentic\b|\bai agents?\b|\b(voice|conversational) ai\b|\bai[- ]native\b)/i],
  // V&V engineering for vehicles and machines is other, unless the title says software.
  ["vv", "other", /^(?!.*\b(sw|software|bsw|asw|autosar|embedded|firmware)\b).*\b(vnv|v&v)\b/i],
  // Systems, system-test and integration engineering at our companies is vehicle and machine work
  // (Bosch), so it is other unless the title names software or IT, or it's a software org's manager.
  ["systems-eng", "other", /^(?!.*\b(sw|software|bsw|asw|autosar|embedded|firmware|it|sap|cloud|linux|network|windows|unix|storage|database|engineering manager)\b).*\bsystems? (architect|engineer|engineering|test|testing|requirements?|integration)\b/i],
  ["software", "software-cloud-security", /\bsoftware\b|\bsw\b|\bdevelop(er|ment engineer)\b|\bprogrammer\b|\bsde\b|\bsdet\b|\bfull[- ]?stack\b|\bback[- ]?end\b|\bfront[- ]?end\b|\bandroid\b|\bios\b|\bmobile (engineer|developer)\b|\bweb (engineer|developer)\b|\bdevops\b|\bci\/cd\b|\bsre\b|\bsite reliability\b|\bcloud\b|\bsecurity\b|\bcyber|\binfra(structure)?\b|\bplatform engineer|\bnetwork engineer|\b(qa|quality assurance) (engineer|analyst|lead)\b|\b(automation|manual|software) test|\btest automation\b|\bembedded\b|\bfirmware\b|\bautosar\b|\blinux\b|\bqnx\b|\bc\+\+|\bc#|\.net\b|\bjava\b|\bpython\b|\bangular\b|\bsap\b|\bsalesforce\b|\bservicenow\b|\bsnow\b|\bworkday\b|\bbusiness systems\b|\btechnical (lead|architect|services|solutions|support|consultant)\b|\bsolutions? (architect|architecture|engineer|engineering|consultant)\b|\b(support|escalation|integration|reliability) engineer|\bforward deployed\b|\btechnical writ|\bdocumentation\b|\btse\b|\bprofessional services\b|\bimplementation\b|\brelease management\b|\badministrator\b|\bintegrat(ion|or)\b|\bcodebeamer\b|\btool support\b|\b(enterprise|system|solution|technology|consulting|cloud|software) architect\b|\bstaff engineer\b|\blead engineer\b|\bit (support|operations|infrastructure|manager|analyst)\b/i],
  // HR titles before sales: "Human Resource Business Partner" is not a partnerships job.
  ["hr-title", "consulting-ops-hr", /\bhuman resources?\b|\bhrbp\b|\bhr business partner\b|\bpeople (business )?partner\b|\btalent acquisition\b|\brecruit(er|ers|ing|ment)\b|\bemployee relations\b|\bindustrial relations\b/i],
  // Quality and warranty work before sales: "Sales Quality Warranty" is a quality job.
  ["quality-title", "other", /\bwarranty\b|\b(customer|supplier|sales|product|process) quality\b|\bquality (management|manager|engineer|engineering|control|head)\b/i],
  ["sales-marketing", "marketing-sales-growth", /\bsales\b|\baccount (manager|executive|management|director|lead)\b|\bkam\b|\bkey account|\bbusiness development\b|\bbdr?\b|\bsdr\b|\bmarketing\b|\bgrowth\b|\bpartner(ship)?s?\b|\balliances?\b|\bchannel(s)?\b|\bcustomer success\b|\bclient (representative|partner|relationship)|\bdemand gen|\bcontent (creator|writer|strategist|marketing)|\bcopy ?writ|\bcopy (editor|lead)\b|\bseo\b|\bsem\b|\bbrand\b|\badvertis|\baudience\b|\bprogrammatic\b|\bcommunications?\b|\bpr manager\b|\bsocial media\b|\bperformance market|\binfluencer\b/i],
  ["finance", "finance-banking", /\bfinanc(e|ial)\b|\binternal controls?\b|\bcontrolling\b|\baccount(ant|ing|s payable|s receivable)\b|\baudit|\btax\b|\btreasury\b|\bcontroller(ship)?\b|\bfp&a\b|\bcredit\b|\brisk\b|\bcollections?\b|\bcompliance\b|\bkyc\b|\baml\b|\bfincrime\b|\bfraud\b|\binvestment\b|\bequity research\b|\bwealth\b|\bm&a\b|\bvaluation\b|\bunderwrit|\bpayroll\b|\bbilling\b|\bcorporate development\b/i],
  ["data", "ai-ml-data", /\bdata (analyst|engineer|engineering|analytics|platform)|\banalytics\b|\bbusiness intelligence\b|\bbi (developer|analyst|engineer)\b|\bpower bi\b|\btableau\b|\bdata\b/i],
  ["ops-hr", "consulting-ops-hr", /\bconsult(ant|ing)\b|\bbusiness analyst\b|\bstrategy\b|\boperations?\b|\bops\b|\bsupply chain\b|\blogistic|\bwarehous|\bdemand plan|\bprocure|\bpurchas|\bbuyer\b|\bsourcing\b|\bcategory (manager|expert|lead)\b|\bvendor\b|\bhr\b|\bhrbp\b|\bhuman resources\b|\btalent\b|\brecruit|\bpeople (partner|support|operations|team)\b|\blearning (&|and) development\b|\btraining\b|\bchief of staff\b|\bceo('s)? office\b|\bsecretary\b|\bexecutive assistant\b|\badmin(istration|istrative)?\b|\bworkplace\b|\bfacilit(y|ies)\b|\bcontrol tower\b|\border management\b|\bcustomer (support|service|experience)\b|\bservicing\b|\bplanner\b|\bplanning\b/i],
  ["hardware-plant", "other", /\bhardware\b|\bmechanical\b|\belectrical\b|\belectronics?\b|\bmechatronic|\bmanufactur|\bproduction\b|\bplant\b|\bmaintenance\b|\bquality\b|\bemc\b|\bcalibration\b|\bthermal\b|\bstator\b|\bcomponent engineer\b|\bplc\b|\bcontrols?\b|\bvnv\b|\bvalidation\b|\bhomologation\b|\bindustrial engineer|\bcad\b|\bcae\b|\bsmt\b|\bassembly\b|\btool(ing)? design|\blegal\b|\bcounsel\b|\blawyer\b|\bparalegal\b|\bmedical\b|\bclinical\b/i],
  ["engineer-generic", "software-cloud-security", /\bengineer(ing)?\b|\barchitect\b|\bdeveloper\b|\btech lead\b|\bmember of technical staff\b|\bmts\b/i],
];

/** Department rules, used when the department is a stronger signal than the title or the title says nothing. */
const DATA_DEPARTMENT = /\bdata (engineering|science|platform)\b|\banalytics\b/i;
const DEPARTMENT_RULES: Rule[] = [
  ["dept-finance", "finance-banking", /\bfinanc|\baccount(ing|s)\b|\btax\b|\btreasury|\bcontrollership\b|\bwealth\b|\blending\b|\bcredit\b|\brisk\b|\bcompliance\b|\bcollections?\b|\brevenue, otc\b/i],
  ["dept-sales", "marketing-sales-growth", /\bsales\b|\bgtm\b|\bmarketing\b|\bgrowth\b|\bpartner|\balliances\b|\bbusiness development\b|\bcustomer success\b/i],
  ["dept-product", "product-design", /\bproduct\b|\bdesign\b/i],
  ["dept-data", "ai-ml-data", /\bdata\b|\banalytics\b|\bai\b/i],
  // Before dept-software: "Operations & Support/Customer Service Team" is service, not tech support.
  ["dept-customer-service", "consulting-ops-hr", /\bcustomer (service|support|experience)\b|\bcst\b/i],
  ["dept-software", "software-cloud-security", /\b(software|information technology|it services|tech|technology|security|engineering services|support)\b/i],
  ["dept-ops-hr", "consulting-ops-hr", /\bhr\b|\bhuman|\bpeople\b|\btalent\b|\brecruit|\bpurchas|\bprocure|\bsupply chain|\boperations\b|\blogistics\b|\badmin|\bstrategy\b|\bconsulting\b|\bceo\b|\bcustomer (service|support)\b/i],
  ["dept-plant", "other", /\bmanufactur|\bquality\b|\bplant\b|\bengineering\b|\blegal\b/i],
];

const SUB_ROLES: Record<CategorySlug, Array<[string, RegExp]>> = {
  "software-cloud-security": [
    ["Cybersecurity Analyst", /\bsecurity\b|\bcyber|\bappsec\b|\bsoc\b|\biam\b/i],
    ["Cloud / DevOps", /\bdevops\b|\bsre\b|\bsite reliability\b|\bcloud\b|\binfra|\bplatform\b|\bci\/cd\b|\blinux\b|\badministrator\b|\bnetwork\b/i],
    ["Frontend / Full-Stack", /\bfront[- ]?end\b|\bfull[- ]?stack\b|\bui engineer\b|\breact\b|\bangular\b|\bweb\b/i],
    ["Backend / Mobile", /\bback[- ]?end\b|\bandroid\b|\bios\b|\bmobile\b|\bjava\b|\bgolang\b|\bpython\b|\b\.net\b/i],
  ],
  "ai-ml-data": [
    ["AI / GenAI Engineer", /\b(gen(erative)? ?ai|llm|agent(ic)?|ai engineer|ai architect)\b/i],
    ["ML Engineer", /\bmachine learning\b|\bml\b|\bmlops\b|\bapplied scientist\b|\bresearch scientist\b|\bdata scien|\bdeep learning\b|\bcomputer vision\b|\bnlp\b/i],
    ["BI / Analytics", /\bbi\b|\bbusiness intelligence\b|\bpower bi\b|\btableau\b|\banalytics\b/i],
    ["Data Analyst", /\bdata analyst\b|\banalyst\b/i],
  ],
  "product-design": [
    ["UX Researcher", /\bux research|\buser research/i],
    ["UI/UX Designer", /\bui\b|\bux\b|\binteraction designer\b|\bvisual designer\b/i],
    ["Product Designer", /\bdesign/i],
    ["Product Operations", /\bproduct operations\b|\bproduct ops\b/i],
  ],
  "marketing-sales-growth": [
    ["Performance Marketing", /\bperformance\b|\bpaid\b|\bsem\b|\bppc\b|\bacquisition\b/i],
    ["SEO & Content Strategy", /\bseo\b|\bcontent\b|\bcopy/i],
    ["Influencer / Creator", /\binfluencer\b|\bcreator\b|\bcommunity\b/i],
    ["Growth Marketing", /\bgrowth\b|\blifecycle\b|\bretention\b|\bcrm\b|\bmarketing\b|\bbrand\b/i],
  ],
  "consulting-ops-hr": [
    ["HR / Talent Acquisition", /\bhr\b|\bhrbp\b|\bhuman resources?\b|\b(employee|industrial) relations\b|\btalent\b|\brecruit|\bpeople\b|\blearning\b|\btraining\b/i],
    ["Supply Chain & Ops", /\bsupply chain\b|\blogistic|\bwarehous|\bdemand plan|\bprocure|\bpurchas|\bbuyer\b|\bsourcing\b|\bcategory\b|\boperations?\b|\bops\b|\bcontrol tower\b|\bplanning\b|\bplanner\b/i],
    ["Business Analyst", /\bbusiness analyst\b|\banalyst\b/i],
    ["Management Trainee", /\bmanagement trainee\b|\bmt\b/i],
    ["Management Consulting", /\bconsult|\bstrategy\b|\bceo\b|\bchief of staff\b/i],
  ],
  "finance-banking": [
    ["Risk Analyst", /\brisk\b|\bcompliance\b|\bkyc\b|\baml\b|\bfincrime\b|\bfraud\b|\bcredit\b|\bcollections?\b|\bunderwrit/i],
    ["Investment Banking", /\binvestment bank|\bm&a\b|\bcorporate development\b|\bcapital markets\b/i],
    ["Equity Research", /\bequity research\b|\bresearch\b/i],
    ["FP&A", /\bfp&a\b|\bplanning\b|\bbusiness finance\b|\bstrategy\b/i],
  ],
  other: [
    ["Legal", /\blegal\b|\bcounsel\b|\blawyer\b|\bparalegal\b/i],
    ["Manufacturing & Quality", /\bmanufactur|\bproduction\b|\bplant\b|\bmaintenance\b|\bquality\b|\bassembly\b|\bsmt\b/i],
    ["Hardware & Electronics", /\bhardware\b|\belectr|\bmechanical\b|\bmechatronic|\bemc\b|\bcalibration\b|\bthermal\b|\bplc\b|\bcontrols?\b|\bvnv\b|\bvalidation\b|\bstator\b|\bcomponent\b/i],
  ],
};

/** The default sub-role when no rule matches: the first of the track's list. */
const DEFAULT_SUB_ROLE: Record<CategorySlug, string> = {
  "software-cloud-security": "Software Engineer",
  "ai-ml-data": "Data Analyst",
  "product-design": "Product Manager",
  "marketing-sales-growth": "Sales & Business Dev",
  "consulting-ops-hr": "Supply Chain & Ops",
  "finance-banking": "Financial Analyst",
  other: "Other",
};

function subRoleFor(category: CategorySlug, text: string): string {
  return SUB_ROLES[category].find(([, re]) => re.test(text))?.[0] ?? DEFAULT_SUB_ROLE[category];
}

/**
 * Rules that only guess: nothing matched, the department decided because the title said nothing,
 * a bare "Engineer", or a pre-sales title whose track depends on the industry. These jobs go to the AI step. A data department plus an engineer title
 * ("dept-data-engineer") is a clear signal and stays with the rules.
 */
export function needsAi(rule: string): boolean {
  return rule === "unclassified" || rule === "engineer-generic" || rule === "presales" || (rule.startsWith("dept-") && rule !== "dept-data-engineer");
}

/** Track and sub-role from the title, with the department as tie-breaker and fallback. */
export function trackOf(title: string, departments: string[] = []): Track {
  const t = title.replace(/_/g, " ").replace(/\s+/g, " ");
  const dept = departments.join(" / ");

  // A generic engineering title in a data department is data engineering ("SDE II", dept "Data Engineering").
  if (DATA_DEPARTMENT.test(dept) && /\b(engineer|developer|sde|scientist)\b/i.test(t) && !/\b(product|design)/i.test(t)) {
    return { category: "ai-ml-data", subRole: subRoleFor("ai-ml-data", `${t} ${dept}`), rule: "dept-data-engineer" };
  }

  for (const [name, category, re] of TITLE_RULES) {
    if (name === "engineer-generic") break;
    if (re.test(t)) return { category, subRole: subRoleFor(category, t), rule: name };
  }
  for (const [name, category, re] of DEPARTMENT_RULES) {
    if (re.test(dept)) {
      // An engineering department ("Engineering", "Engineering/General Engineering") can't tell software
      // from hardware; let a generic engineer title decide. Plant and quality departments still decide.
      if (name === "dept-plant" && /\bengineering\b/i.test(dept) && !/\bmanufactur|\bquality\b|\bplant\b|\blegal\b/i.test(dept) && /\b(engineer|engineering|architect|developer)\b/i.test(t)) break;
      return { category, subRole: subRoleFor(category, `${t} ${dept}`), rule: name };
    }
  }
  // "Design Engineer" with no department to say otherwise is mechanical or electronics design
  // (Bosch); in a product or design department the department rule above has already decided.
  if (/\bdesign engineer\b/i.test(t)) return { category: "other", subRole: subRoleFor("other", t), rule: "design-engineer" };
  const generic = TITLE_RULES.find(([name]) => name === "engineer-generic")!;
  if (generic[2].test(t)) return { category: generic[1], subRole: subRoleFor(generic[1], t), rule: generic[0] };
  return { category: "other", subRole: "Other", rule: "unclassified" };
}
