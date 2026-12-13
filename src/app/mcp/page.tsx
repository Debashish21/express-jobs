import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { PageMasthead } from "@/components/layout/PageMasthead";
import {
  ConnectTabs,
  CopyButton,
  McpEndpoint,
} from "@/components/mcp/McpConnect";
import { OnThisPage } from "@/components/mcp/OnThisPage";
import { WorksWith } from "@/components/mcp/AppLogo";
import { handleMcpMessage } from "@/lib/mcp/server";

export const metadata: Metadata = {
  title: "Use Express Jobs from your AI app",
  description:
    "Add the Express Jobs MCP server to Claude, ChatGPT, Cursor or any MCP client. Search listings with salaries, score your resume against a role and prepare for interviews from the chat.",
};

// ---------- A real answer, produced at build time by the same server your AI app talks to ----------

function sampleOutput() {
  const res = handleMcpMessage(
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "interview_prep", arguments: { company: "Bain" } },
    },
    "",
  ) as { result?: { content?: { text: string }[] } } | null;
  const text = res?.result?.content?.[0]?.text ?? "";
  // The rounds and skills are the useful part; the listing links depend on where the site is hosted.
  const lines = text.split("\n");
  const end = lines.findIndex((l) => l.startsWith("Open roles at"));
  return (end > 0 ? lines.slice(0, end) : lines).join("\n").trim();
}
const SAMPLE = sampleOutput();

const PROMPTS: { group: string; items: string[] }[] = [
  {
    group: "Finding roles",
    items: [
      "Remote backend roles in India, best paid first.",
      "Which product design roles in Bengaluru are open to freshers?",
      "Roles posted this week that accept a 60–90 day notice period.",
    ],
  },
  {
    group: "Checking your resume",
    items: [
      "Here’s my resume. Score it against the Razorpay full-stack role and tell me what to fix first.",
      "Score my resume against this job description: [paste it]",
    ],
  },
  {
    group: "Preparing for interviews",
    items: [
      "I have a Bain interview next week. Help me prepare.",
      "Prep me for a Google product manager interview.",
      "What rounds does the Zepto APM role have, and what should I practise for each?",
    ],
  },
  {
    group: "Reading the market",
    items: [
      "Which tracks are hiring fastest this month?",
      "Where are most data roles based right now?",
    ],
  },
];

const TOOLS: { name: string; does: string }[] = [
  {
    name: "search_jobs",
    does: "Search listings by words, track, city, work mode, experience, notice and posting date. Every result includes the salary.",
  },
  {
    name: "get_job",
    does: "The full listing: responsibilities, requirements, skills, hiring process and the apply link.",
  },
  {
    name: "check_resume_fit",
    does: "Scores a resume out of 100 against a listing or any pasted job description, with the missing skills and the fixes that matter most.",
  },
  {
    name: "interview_prep",
    does: "The rounds for a company and role, what each one tests, practice questions and the skills to revise.",
  },
  {
    name: "hiring_patterns",
    does: "Postings over the last 30 days, by week, track and city.",
  },
];

const INDEX = [
  { id: "setup", label: "Set it up" },
  { id: "prompts", label: "Things to ask" },
  { id: "sample", label: "What comes back" },
  { id: "tools", label: "Tools" },
  { id: "privacy", label: "Privacy" },
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="scroll-mt-24 border-t border-line py-12 first:border-t-0 first:pt-0 sm:py-14"
    >
      <h2
        id={id}
        className="font-display scroll-mt-24 text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-2xl"
      >
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function McpPage() {
  return (
    <div className="bg-bg">
      <PageMasthead
        crumbs={[{ href: "/", label: "Home" }, { label: "Use with AI" }]}
        title="Use Express Jobs from your AI app"
        description="Express Jobs runs an MCP server. Add it to Claude, ChatGPT, Cursor or another MCP client, and your assistant can search these listings, score your resume against one and help you prepare for the interview."
      >
        <McpEndpoint />
        <p className="mt-3 text-[13px] text-white/75">
          Free and read-only. No account or API key.
        </p>
        <div className="mt-8 border-t border-white/15 pt-5">
          <p className="text-[13px] text-white/70">Works with</p>
          <WorksWith tone="dark" className="mt-3" />
        </div>
      </PageMasthead>

      <div className="mx-auto grid max-w-6xl gap-16 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="min-w-0 max-w-3xl">
          <Section id="setup" title="Set it up">
            <p className="mb-6 max-w-[60ch] text-[15px] leading-relaxed text-muted">
              Use the server URL above. Pick your app for the steps.
            </p>
            <ConnectTabs />
          </Section>

          <Section id="prompts" title="Things to ask">
            <p className="max-w-[60ch] text-[15px] leading-relaxed text-muted">
              Once it’s connected, ask in your own words. Your assistant picks
              the right tool. A few to start with:
            </p>
            <div className="mt-6 space-y-7">
              {PROMPTS.map((g) => (
                <div key={g.group}>
                  <h3 className="text-[13px] font-semibold text-muted">
                    {g.group}
                  </h3>
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {g.items.map((p) => (
                      <li
                        key={p}
                        className="flex items-center justify-between gap-4 py-2.5"
                      >
                        <span className="text-[15px] leading-snug text-ink">
                          {p}
                        </span>
                        <CopyButton
                          text={p}
                          label={`Copy “${p}”`}
                          tone="ghost"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>

          <Section id="sample" title="What comes back">
            <p className="max-w-[60ch] text-[15px] leading-relaxed text-muted">
              This is the actual response to “I have a Bain interview”, before
              your assistant puts it in its own words. The rounds come from
              Bain’s listing here. The questions are practice questions for each
              kind of round, not questions reported from real interviews.
            </p>
            <pre className="mt-5 max-h-[26rem] overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-surface p-4 font-mono text-[13px] leading-relaxed text-ink sm:p-5">
              {SAMPLE}
            </pre>
          </Section>

          <Section id="tools" title="Tools">
            <dl className="divide-y divide-line border-y border-line">
              {TOOLS.map((t) => (
                <div
                  key={t.name}
                  className="grid gap-1 py-4 sm:grid-cols-[10.5rem_minmax(0,1fr)] sm:gap-6"
                >
                  <dt>
                    <code className="font-mono text-[14px] font-semibold text-ink">
                      {t.name}
                    </code>
                  </dt>
                  <dd className="text-[15px] leading-relaxed text-muted">
                    {t.does}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[14px] text-muted">
              Works with any client that supports MCP over HTTP, including
              Claude, ChatGPT (developer mode), Claude Code, Cursor, Windsurf
              and VS Code.
            </p>
          </Section>

          <Section id="privacy" title="Privacy">
            <p className="max-w-[60ch] text-[15px] leading-relaxed text-muted">
              The server only reads listings. When your assistant asks for a fit
              score it sends your resume text, which is scored in memory and
              never stored. If you’d rather keep your resume on your own device,
              the{" "}
              <Link
                href="/ats-scanner"
                className="font-medium text-accent-text underline-offset-4 hover:underline"
              >
                resume check on this site
              </Link>{" "}
              runs entirely in your browser.
            </p>
          </Section>
        </div>
        <aside className="hidden lg:block">
          <OnThisPage items={INDEX} />
        </aside>
      </div>
    </div>
  );
}
