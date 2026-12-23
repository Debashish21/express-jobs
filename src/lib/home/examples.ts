import { SAMPLE_RESUME_TEXT } from "@/data/ats-taxonomy";
import { extractCanonicalSkills, runAtsScan } from "@/lib/ats-engine";
import { formatExperienceRange, formatPostedAgo, formatSalary } from "@/lib/format";
import { newestFirst, spreadCompanies } from "@/lib/home/pick";
import { buildInterviewPrep } from "@/lib/interview-prep";
import { buildJobJdText, computeQuickSkillMatchScore, filterJobs } from "@/lib/job-filters";
import { jobAgeDays } from "@/lib/job-meta";
import { jobBySlug, LIVE } from "@/lib/jobs/source";
import type { AskAiExample } from "@/components/home/AskAiExamples";
import type { McpDemoScript } from "@/components/home/McpDemo";
import type { JobListing } from "@/types/portal";

/** The worked examples on the home page: real listings through the real engines, never typed-in answers. */

export interface ResumeExample {
  score: number;
  verdict: string;
  missing: string[];
}

export interface HomeExamples {
  demo: McpDemoScript[];
  askAi: AskAiExample[];
  resume: ResumeExample | null;
}

/** Remote roles, best paid first where listings state pay, otherwise newest first. */
export function remoteExample(jobs: JobListing[], count: number) {
  const remote = filterJobs(jobs, { city: "Remote (India)" });
  const paid = remote.some((j) => j.salary);
  const list = paid ? filterJobs(remote, { sort: "ctc-desc" }) : spreadCompanies(newestFirst(remote));
  return { order: paid ? "best paid first" : "newest first", jobs: list.slice(0, count) };
}

/** The listing the sample resume is scored against: a featured one, else the one whose skills it covers best. */
export function fitJobFor(jobs: JobListing[]): JobListing | undefined {
  const featured = jobs.find((j) => j.featured);
  if (featured) return featured;
  const skills = extractCanonicalSkills(SAMPLE_RESUME_TEXT);
  // Few listed skills make a match look better than it is.
  const pool = newestFirst(jobs.filter((j) => j.skills.length >= 5));
  return pool
    .map((job) => ({ job, score: computeQuickSkillMatchScore(job, skills) }))
    .sort((a, b) => b.score - a.score)[0]?.job;
}

/** Scores the sample resume against a listing's full text, which lists don't carry. */
async function scan(job: JobListing | undefined) {
  const full = job && (await jobBySlug(job.slug));
  return full ? { job: full, result: runAtsScan(SAMPLE_RESUME_TEXT, buildJobJdText(full)) } : null;
}

const shortest = (questions: string[]) => [...questions].sort((a, b) => a.length - b.length)[0];

export async function homeExamples(jobs: JobListing[]): Promise<HomeExamples> {
  const engineering = remoteExample(
    jobs.filter((j) => j.category === "software-cloud-security"),
    2,
  );
  const remote = remoteExample(jobs, 3);
  const [demoFit, fit] = await Promise.all([scan(engineering.jobs[0]), scan(fitJobFor(jobs))]);

  // Real listings rarely describe their interview rounds, so live data shows the usual rounds for the employer type.
  const prep = buildInterviewPrep({ company: "Bain", ...(LIVE ? { jobs: [] } : {}) });
  const fromListing = prep.basis === "listing";
  const prepRound = prep.rounds.find((r) => r.kind === "case") ?? prep.rounds[0];

  const demo: McpDemoScript[] = [];
  if (demoFit) {
    demo.push({
      kind: "search",
      ask: `Remote engineering roles, ${engineering.order}`,
      jobs: engineering.jobs.map((j) => ({
        title: j.title,
        company: j.company,
        note: j.salary ? formatSalary(j.salary) : formatPostedAgo(jobAgeDays(j)),
        slug: j.slug,
      })),
      fit: { score: demoFit.result.overallScore, verdict: demoFit.result.verdict },
    });
  }
  demo.push({
    kind: "prep",
    ask: "I have a Bain interview next week. Help me prep.",
    company: prep.company,
    fromListing,
    rounds: prep.rounds.map((r) => r.name),
    // The shortest of the round's practice questions: it has to read at a glance.
    practice: { round: prepRound.name, question: shortest(prepRound.practice) },
  });

  const askAi: AskAiExample[] = [];
  if (remote.jobs.length > 0) {
    askAi.push({
      kind: "search",
      label: "Find roles",
      ask: `Remote roles in India, ${remote.order}.`,
      tool: "search_jobs",
      jobs: remote.jobs.map((j) => ({
        title: j.title,
        company: j.company,
        salary: j.salary,
        detail: [
          formatExperienceRange(j.minYears, j.maxYears),
          j.notice ? `notice: ${j.notice.policy.toLowerCase()}` : !j.salary && formatPostedAgo(jobAgeDays(j)),
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/jobs/${j.category}/${j.slug}`,
      })),
    });
  }
  if (fit) {
    askAi.push({
      kind: "fit",
      label: "Resume fit",
      ask: `Here’s my resume. Score it against the ${fit.job.company} role and tell me what to fix.`,
      tool: "check_resume_fit",
      role: `${fit.job.title}, ${fit.job.company}`,
      score: fit.result.overallScore,
      verdict: fit.result.verdict,
      missing: fit.result.missingCriticalKeywords.slice(0, 3),
      fixes: fit.result.recommendations.slice(0, 2).map((r) => r.title),
    });
  }
  askAi.push({
    kind: "prep",
    label: "Prepare",
    ask: "I have a Bain interview next week. Help me prepare.",
    tool: "interview_prep",
    company: prep.company,
    fromListing,
    rounds: prep.rounds.slice(0, 3).map((r) => ({ name: r.name, question: shortest(r.practice) })),
  });

  return {
    demo,
    askAi,
    resume: fit && {
      score: fit.result.overallScore,
      verdict: fit.result.verdict,
      missing: fit.result.missingCriticalKeywords.slice(0, 2),
    },
  };
}
