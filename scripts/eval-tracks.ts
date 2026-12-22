// Scores track accuracy on the hand-labelled sets: rules alone, rules + AI for unclear jobs
// ("hybrid"), and AI for every job ("all"). Needs GEMINI_API_KEY for the AI modes.
//   npm run tracks:eval                      all sets, all modes
//   npm run tracks:eval -- --set=fresh-60    one set
//   npm run tracks:eval -- --mode=rules      no AI calls
//   GEMINI_MODEL=gemini-3.8-flash npm run tracks:eval -- --rpm=4 --batch=30   another model (5 a minute)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkModel, classifyTracks, DEFAULT_MODEL, type TrackInput } from "@/lib/ingest/ai-track";
import { needsAi, trackOf } from "@/lib/ingest/normalise";
import { jobText, splitSections } from "@/lib/ingest/normalise/text";
import type { CategorySlug } from "@/types/portal";

interface Labelled {
  label: { category: CategorySlug };
  raw: { company: string; title: string; departments?: string[]; description: string };
}

const SETS = ["fresh-80b", "fresh-80", "fresh-60", "holdout-60", "holdout-50", "labelled-200"];
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

async function main() {
  const sets = arg("set") ? [arg("set")!] : SETS;
  const modes = arg("mode") ? [arg("mode")!] : ["rules", "hybrid", "all"];
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const wantsAi = modes.some((m) => m !== "rules");
  if (wantsAi) {
    if (!apiKey) throw new Error("Set GEMINI_API_KEY in .env.local for the AI modes, or pass --mode=rules");
    await checkModel({ apiKey, model });
  }

  for (const set of sets) {
    const jobs: Labelled[] = JSON.parse(readFileSync(join("tests/fixtures/normalise", `${set}.json`), "utf8")).jobs;
    const rules = jobs.map((j) => trackOf(j.raw.title, j.raw.departments));
    const inputs: TrackInput[] = jobs.map((j, i) => ({
      id: String(i),
      title: j.raw.title,
      company: j.raw.company,
      departments: j.raw.departments ?? [],
      text: jobText(splitSections(j.raw.description)),
    }));

    // One AI pass serves both AI modes; without "all", only the jobs the rules guess at are sent.
    let ai = new Map<string, { category: CategorySlug }>();
    if (wantsAi) {
      const started = Date.now();
      const toSend = modes.includes("all") ? inputs : inputs.filter((_, i) => needsAi(rules[i].rule));
      const result = await classifyTracks(toSend, {
        apiKey: apiKey!, model, log: (l) => console.log(l),
        batchSize: Number(arg("batch")) || undefined,
        requestsPerMinute: Number(arg("rpm")) || undefined,
        timeoutMs: Number(arg("timeout")) || undefined,
      });
      ai = result.answers;
      console.log(`${set}: ${result.requests} requests, ${ai.size}/${toSend.length} answered, ${Math.round((Date.now() - started) / 1000)}s${result.stopped ? `, stopped: ${result.stopped}` : ""}`);
    }

    for (const mode of modes) {
      let right = 0;
      const misses: string[] = [];
      jobs.forEach((j, i) => {
        const r = rules[i];
        const fromAi = ai.get(String(i))?.category;
        const got = mode === "rules" ? r.category : mode === "all" ? fromAi ?? r.category : needsAi(r.rule) ? fromAi ?? r.category : r.category;
        if (got === j.label.category) right += 1;
        else misses.push(`   #${i} ${j.raw.title} → ${got}, want ${j.label.category} (rule ${r.rule})`);
      });
      console.log(`${set} ${mode.padEnd(6)} ${right}/${jobs.length} = ${((100 * right) / jobs.length).toFixed(1)}%`);
      if (process.argv.includes("--misses")) console.log(misses.join("\n"));
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
