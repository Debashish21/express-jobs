import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PageMasthead } from "@/components/layout/PageMasthead";
import { CATEGORY_MAP, isCategorySlug } from "@/data/categories";
import { DEAD_LINK_GOAL, isLocalHost, istDate } from "@/lib/quality";
import { readQuality } from "@/lib/quality-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quality report", robots: { index: false, follow: false } };

const IST = { timeZone: "Asia/Kolkata" } as const;
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { ...IST, hour: "2-digit", minute: "2-digit", hour12: false });
const day = (date: string) =>
  new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { ...IST, weekday: "short", day: "numeric", month: "short" });
const num = (n: number) => n.toLocaleString("en-IN");
const pct = (part: number, whole: number) => (whole === 0 ? "–" : `${((100 * part) / whole).toFixed(1)}%`);
const SYSTEMS: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", smartrecruiters: "SmartRecruiters", keka: "Keka", workday: "Workday", darwinbox: "Darwinbox", kula: "Kula" };

type Tone = "good" | "bad" | "plain";
const TONES: Record<Tone, string> = { good: "text-success", bad: "text-danger", plain: "text-ink" };

function Tile({ label, value, note, tone = "plain" }: { label: string; value: string; note: string; tone?: Tone }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-4">
      <dt className="text-[13px] font-medium text-muted">{label}</dt>
      <dd className={`mt-1 font-display text-3xl font-semibold tabular-nums tracking-[-0.02em] ${TONES[tone]}`}>{value}</dd>
      <dd className="mt-1 text-[13px] leading-snug text-muted">{note}</dd>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Numbers right-aligned from the second column on, except the columns named in `text`. */
function Table({ caption, head, rows, text = [] }: { caption: string; head: string[]; rows: { key: string; cells: ReactNode[] }[]; text?: number[] }) {
  const align = (i: number) => (i === 0 || text.includes(i) ? "text-start" : "text-end tabular-nums");
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-max text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-[13px] text-muted">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-4 py-3 font-medium ${align(i)}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line last:border-0">
              {r.cells.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-4 py-2.5 text-start font-medium text-ink">
                    {c}
                  </th>
                ) : (
                  <td key={i} className={`px-4 py-2.5 text-ink ${align(i)}`}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const bad = (text: ReactNode) => <span className="font-medium text-danger">{text}</span>;
const quiet = (text: ReactNode) => <span className="text-faint">{text}</span>;

/**
 * The internal quality report (S0.12). There's no admin login yet, so it exists only under
 * `npm run dev`, opened on the same computer; anywhere else the address isn't found.
 */
export default async function QualityPage() {
  if (process.env.NODE_ENV !== "development" || !isLocalHost((await headers()).get("host"))) notFound();
  const q = await readQuality();
  const today = q.days[0];
  const live = q.days.reduce((n, d) => n + d.linksLive, 0);
  const dead = q.days.reduce((n, d) => n + d.linksDead, 0);
  const share = (n: number) => `${pct(n, q.openListings)} of open listings`;
  const failed = q.systems.flatMap((s) => s.failed.map((f) => ({ ...f, system: s.system, partly: false })));
  const partly = q.systems.flatMap((s) => s.partly.map((f) => ({ ...f, system: s.system, partly: true })));
  const names = (list: { name: string }[]) => list.map((f) => f.name).join(", ");

  return (
    <div className="bg-bg">
      <PageMasthead
        title="Quality report"
        description={
          today.runs.length > 0
            ? `Today’s runs started at ${today.runs.map(time).join(" and ")}.`
            : "Today’s run hasn’t started yet; these are yesterday’s jobs."
        }
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            label="Dead links, last 7 days"
            value={pct(dead, live + dead)}
            note={`${dead} of ${live + dead} links tested. Goal: under 2%`}
            tone={live + dead === 0 ? "plain" : dead / (live + dead) < DEAD_LINK_GOAL ? "good" : "bad"}
          />
          <Tile label="Not seen in 24 hours" value={num(q.unseen)} note="Open listings. Goal: 0" tone={q.unseen === 0 ? "good" : "bad"} />
          <Tile label="Good days in a row" value={`${q.goodDays} of 7`} note="A run, and dead links under 2%. Needed to finish S0.6" />
          <Tile
            label="Boards that failed"
            value={num(failed.length)}
            note={failed.length ? `Latest run: ${names(failed)}` : "None in the latest run"}
            tone={failed.length ? "bad" : "good"}
          />
          <Tile label="Jobs shown" value={num(q.shownJobs)} note={`At ${q.companiesHiring} of ${q.companiesTracked} companies. Goal: 10,000 at 400`} />
          <Tile label="Copies hidden" value={num(q.copies)} note={share(q.copies)} />
          <Tile label="No clear track" value={num(q.unclassified)} note={`${share(q.unclassified)}, filed under Other`} />
          <Tile label="Waiting for AI" value={num(q.waitingForAi)} note="Listings whose track is still the rules’ guess" />
        </dl>

        <Section title="Last 7 days" note="Newest first, in India time. Open is the count at the end of the day, or now for today.">
          <Table
            caption="Daily runs, last 7 days"
            head={["Day", "Runs started", "Open", "New", "Closed", "Links tested", "Dead", "Unsure", "Boards that failed"]}
            text={[1, 8]}
            rows={q.days.map((d) => {
              const ran = d.runs.length > 0;
              const tested = d.linksLive + d.linksDead + d.linksUnsure;
              return {
                key: d.date,
                cells: [
                  day(d.date),
                  ran ? d.runs.map(time).join(", ") : quiet("No run"),
                  d.openAtEnd ? num(d.openAtEnd) : quiet("–"),
                  ran ? num(d.created) : quiet("–"),
                  ran ? num(d.closed) : quiet("–"),
                  tested || quiet("–"),
                  tested ? (d.linksDead ? bad(d.linksDead) : 0) : quiet("–"),
                  tested ? d.linksUnsure : quiet("–"),
                  d.failedCompanies.length ? bad(d.failedCompanies.join(", ")) : quiet(ran ? "None" : "–"),
                ],
              };
            })}
          />
        </Section>

        <Section
          title="Job board reads"
          note="The latest run, by hiring system. When a board fails, its saved jobs stay listed and the next run tries again."
        >
          <Table
            caption="Job board reads by hiring system"
            head={["Hiring system", "Companies", "Read", "Partly read", "Failed", "Not run yet", "Open listings", "Companies that failed"]}
            text={[7]}
            rows={q.systems.map((s) => ({
              key: s.system,
              cells: [
                SYSTEMS[s.system] ?? s.system, s.companies, s.read, s.partly.length || quiet(0), s.failed.length ? bad(s.failed.length) : quiet(0),
                s.notRunYet || quiet(0), num(s.openJobs),
                s.failed.length ? <span className="block max-w-md whitespace-normal">{names(s.failed)}</span> : quiet("None"),
              ],
            }))}
          />
          {failed.length + partly.length > 0 && (
            <div className="mt-4">
              <Table
                caption="Boards that failed or were partly read"
                head={["Company", "Hiring system", "Result", "Why", "Days in a row", "Saved error"]}
                text={[1, 2, 3, 5]}
                rows={[...failed, ...partly].map((f) => ({
                  key: `${f.system}-${f.name}`,
                  cells: [
                    f.name, SYSTEMS[f.system] ?? f.system, f.partly ? "Partly read" : bad("Failed"), f.why, f.days >= 3 ? bad(f.days) : f.days,
                    <span key="e" className="block max-w-sm whitespace-normal break-words text-muted">{f.error}</span>,
                  ],
                }))}
              />
            </div>
          )}
        </Section>

        <Section title="Missing from listings" note="Some companies really don’t say. A high share at one company usually means a heading we don’t recognise.">
          <Table
            caption="Open listings with missing details"
            head={["Detail", "Listings without it", "Share"]}
            rows={[
              ["Duties", q.noDuties],
              ["Requirements", q.noRequirements],
              ["Summary", q.noSummary],
              ["Years of experience", q.noExperience],
              ["Salary", q.openListings - q.statedSalary],
              ["Notice period", q.openListings - q.statedNotice],
            ].map(([name, n]) => ({ key: String(name), cells: [name, num(Number(n)), pct(Number(n), q.openListings)] }))}
          />
        </Section>

        <Section title="By company" note="Boards with a problem first, then the most missing sections.">
          <Table
            caption="Quality by company"
            head={["Company", "Open", "No duties", "No requirements", "No summary", "Copies", "Problem in the latest run"]}
            text={[6]}
            rows={q.companies.map((c) => {
              // Red when over half of a company's listings (5 or more) miss a section.
              const cell = (n: number) => (n === 0 ? quiet(0) : c.open >= 5 && n > c.open / 2 ? bad(n) : n);
              return {
                key: c.id,
                cells: [
                  c.name, c.open || quiet(0), cell(c.noDuties), cell(c.noRequirements), cell(c.noSummary), c.copies || quiet(0),
                  c.problem ? <span className="block max-w-md whitespace-normal font-medium text-danger">{c.problem}</span> : quiet("None"),
                ],
              };
            })}
          />
        </Section>

        <Section title="By track">
          <Table
            caption="Open listings by track"
            head={["Track", "Open", "Share"]}
            rows={q.byTrack.map(([slug, n]) => ({
              key: slug,
              cells: [isCategorySlug(slug) ? CATEGORY_MAP[slug].shortName : slug, num(n), pct(n, q.openListings)],
            }))}
          />
        </Section>

        <Section title="Links that didn’t open" note="Dead and unsure links from the last 7 days’ checks. Unsure usually means the site blocks automatic visits.">
          {q.badLinks.length === 0 ? (
            <p className="text-sm text-muted">None.</p>
          ) : (
            <Table
              caption="Links that didn’t open"
              head={["When", "Result", "Link", "Why"]}
              text={[1, 2, 3]}
              rows={q.badLinks.map((l) => ({
                key: `${l.jobId}-${l.checkedAt}`,
                cells: [
                  `${day(istDate(Date.parse(l.checkedAt)))}, ${time(l.checkedAt)}`,
                  l.outcome === "dead" ? bad("Dead") : "Unsure",
                  <a key="a" href={l.url} target="_blank" rel="noopener noreferrer" className="block max-w-sm truncate text-accent-text underline underline-offset-2">
                    {l.url}
                  </a>,
                  l.reason,
                ],
              }))}
            />
          )}
        </Section>
      </div>
    </div>
  );
}
