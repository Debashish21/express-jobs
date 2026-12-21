import type { JobListing } from "@/types/portal";
import { formatExperienceRange, formatSalary } from "@/lib/format";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-base font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h2>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 ps-5 text-[15px] leading-relaxed text-muted marker:text-faint [list-style:disc]">
      {items.map((item) => (
        <li key={item} className="ps-1">
          {item}
        </li>
      ))}
    </ul>
  );
}

function SkillGroup({
  label,
  skills,
  strong = false,
}: {
  label: string;
  skills: string[];
  strong?: boolean;
}) {
  return (
    <div>
      <h3 className="text-[13px] font-medium text-muted">{label}</h3>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {skills.map((s) => (
          <li
            key={s}
            className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${
              strong
                ? "border border-line bg-surface text-ink"
                : "bg-surface-subtle text-muted"
            }`}
          >
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The written part of a listing, shared by the quick-view sheet and the full page. */
export function JobDetailBody({ job }: { job: JobListing }) {
  return (
    <div className="space-y-8">
      <Section title="About the role">
        <p className="text-[15px] leading-relaxed text-muted">{job.summary}</p>
      </Section>
      <Section title="What you’ll do">
        <Bullets items={job.responsibilities} />
      </Section>
      <Section title="What they’re looking for">
        <Bullets items={job.requirements} />
      </Section>
      <Section title="Skills">
        <div className="space-y-4">
          <SkillGroup label="Required" skills={job.skills} strong />
          {job.preferredSkills.length > 0 && (
            <SkillGroup label="Nice to have" skills={job.preferredSkills} />
          )}
        </div>
      </Section>
      <Section title="Hiring process">
        <ol>
          {job.hiringProcess.map((stage, i) => {
            const last = i === job.hiringProcess.length - 1;
            return (
              <li key={stage} className="flex gap-3.5">
                {/* Number and the line down to the next stage, drawn as one column so they always line up. */}
                <span aria-hidden="true" className="flex flex-col items-center">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-[12px] font-semibold tabular-nums text-muted">
                    {i + 1}
                  </span>
                  {!last && <span className="my-1 w-px flex-1 bg-line" />}
                </span>
                <span
                  className={`min-w-0 pt-[3px] text-[15px] leading-snug text-ink ${last ? "" : "pb-5"}`}
                >
                  <span className="sr-only">Stage {i + 1}: </span>
                  {stage}
                </span>
              </li>
            );
          })}
        </ol>
      </Section>
    </div>
  );
}

interface Fact {
  label: string;
  value: string;
  sub?: string;
}

export function jobFacts(job: JobListing): Fact[] {
  const experience = formatExperienceRange(job.minYears, job.maxYears);
  const experienceSub =
    job.minYears === 0 && job.maxYears !== null && job.maxYears > 1 ? "Open to freshers" : undefined;
  return [
    {
      label: "Salary (CTC)",
      value: formatSalary(job.salary),
      sub: job.salary
        ? [job.salary.structure, job.salary.label === "estimate" ? "Our estimate" : "Stated by company"]
            .filter(Boolean)
            .join(" · ")
        : "The company doesn't say",
    },
    { label: "Experience", value: experience, sub: experienceSub },
    { label: "Location", value: job.city, sub: job.workMode },
    {
      label: "Notice period",
      value: job.notice?.policy ?? "Not stated",
      sub: job.notice ? undefined : "The company doesn't say",
    },
  ];
}

export function JobFacts({
  facts,
  tone = "light",
}: {
  facts: Fact[];
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <dl
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl md:grid-cols-4 ${
        dark ? "bg-white/15" : "border border-line bg-line"
      }`}
    >
      {facts.map((f) => (
        <div
          key={f.label}
          className={`p-4 ${dark ? "bg-[var(--sky-1)]" : "bg-surface"}`}
        >
          <dt
            className={`text-[13px] ${dark ? "text-white/78" : "text-muted"}`}
          >
            {f.label}
          </dt>
          <dd
            className={`mt-1 text-[15px] font-semibold tabular-nums ${dark ? "text-white" : "text-ink"}`}
          >
            {f.value}
          </dd>
          {f.sub && (
            <dd
              className={`mt-0.5 text-[13px] ${dark ? "text-white/78" : "text-muted"}`}
            >
              {f.sub}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
