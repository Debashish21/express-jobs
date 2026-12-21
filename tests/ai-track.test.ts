import { describe, expect, it } from "vitest";
import { classifyPendingTracks, roleText, type PendingTrackJob, type TrackStore } from "@/lib/ingest/ai-pass";
import { checkModel, classifyTracks, parseTrackAnswers, trackPrompt, type TrackInput } from "@/lib/ingest/ai-track";
import { needsAi, normalise, trackOf } from "@/lib/ingest/normalise";
import { savedRow, type ExistingJob } from "@/lib/ingest/supabase-store";
import type { CompanyRecord } from "@/lib/ingest/types";

const BOSCH: CompanyRecord = { id: "c1", name: "Bosch", domain: "bosch.com", atsSystem: "smartrecruiters", boardId: "BoschGroup", careersUrl: null };
const KEY = "test-key";

const job = (n: number, title = `Job ${n}`): TrackInput => ({ id: `job-${n}`, title, company: "Bosch", departments: [], text: "Write software." });

/** A Gemini reply whose text is `entries` as JSON. */
function reply(entries: unknown) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(entries) }] } }] }), { status: 200 });
}

/** Answers every job in the prompt as software. */
function answerAll(body: string) {
  const count = (JSON.parse(body).contents[0].parts[0].text.match(/^### Job \d+/gm) ?? []).length;
  return Array.from({ length: count }, (_, i) => ({ id: String(i + 1), category: "software-cloud-security", subRole: "Software Engineer" }));
}

function fakeGemini(responses: Array<(body: string) => Response> = []) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    const next = responses.shift();
    return next ? next(String(init.body)) : reply(answerAll(String(init.body)));
  }) as typeof globalThis.fetch;
  const slept: number[] = [];
  const sleep = async (ms: number) => { slept.push(ms); };
  return { fetch, calls, slept, sleep };
}

describe("which jobs go to the AI", () => {
  it("only rule results that guess", () => {
    expect(needsAi("unclassified")).toBe(true);
    expect(needsAi("engineer-generic")).toBe(true);
    expect(needsAi("dept-software")).toBe(true);
    expect(needsAi("dept-data-engineer")).toBe(false);
    expect(needsAi("software")).toBe(false);
    expect(needsAi("product")).toBe(false);
  });

  it("the normaliser marks them pending and keeps the rules' guess meanwhile", () => {
    const raw = { sourceJobId: "1", url: "https://x.test/1", location: "Bengaluru, India" };
    const unclear = normalise({ ...raw, title: "ADAS BSW Expert" }, BOSCH)!;
    expect(unclear.trackSource).toBe("pending-ai");
    expect(unclear.trackRule).toBe("unclassified");
    expect(unclear.category).toBe("other");

    const clear = normalise({ ...raw, title: "Senior Software Engineer", departments: ["Platform"] }, BOSCH)!;
    expect(clear.trackSource).toBe("rules");
    expect(clear.departments).toEqual(["Platform"]);
    expect(trackOf("Senior Software Engineer").rule).toBe("software");
  });
});

describe("the prompt and the reply", () => {
  it("numbers the jobs and lists every track", () => {
    const prompt = trackPrompt([job(1, "ADAS BSW Expert"), { ...job(2, "Lead Engineer"), departments: ["Mobility"] }]);
    expect(prompt).toContain("### Job 1\nTitle: ADAS BSW Expert");
    expect(prompt).toContain("### Job 2\nTitle: Lead Engineer\nCompany: Bosch\nDepartment: Mobility");
    for (const slug of ["software-cloud-security", "ai-ml-data", "product-design", "marketing-sales-growth", "consulting-ops-hr", "finance-banking", "other"]) {
      expect(prompt).toContain(`- ${slug}:`);
    }
  });

  it("clips long descriptions", () => {
    const prompt = trackPrompt([{ ...job(1), text: "x".repeat(5000) }], 100);
    expect(prompt).toContain(`Description: ${"x".repeat(100)}`);
    expect(prompt).not.toContain("x".repeat(101));
  });

  it("maps numbers back to ids, drops bad entries and fixes unknown sub-roles", () => {
    const jobs = [job(1), job(2), job(3), job(4)];
    const answers = parseTrackAnswers(
      JSON.stringify([
        { id: "1", category: "software-cloud-security", subRole: "Cloud / DevOps" },
        { id: "2", category: "ai-ml-data", subRole: "Wizard" },
        { id: "3", category: "astrology", subRole: "x" },
        { id: "9", category: "other", subRole: "Other" },
      ]),
      jobs,
    );
    expect(answers.get("job-1")).toEqual({ category: "software-cloud-security", subRole: "Cloud / DevOps" });
    expect(answers.get("job-2")).toEqual({ category: "ai-ml-data", subRole: "AI / GenAI Engineer" });
    expect(answers.has("job-3")).toBe(false);
    expect(answers.size).toBe(2);
  });

  it("accepts ids written as the heading (\"Job 2\")", () => {
    const answers = parseTrackAnswers(JSON.stringify([{ id: "Job 2", category: "other", subRole: "Legal" }, { id: "Job", category: "other", subRole: "Legal" }]), [job(1), job(2)]);
    expect([...answers.keys()]).toEqual(["job-2"]);
  });

  it("returns nothing for a reply that isn't JSON", () => {
    expect(parseTrackAnswers("Sorry, I can't help", [job(1)]).size).toBe(0);
  });
});

describe("classifyTracks", () => {
  it("sends batches with the key in a header and a JSON schema, spacing the requests", async () => {
    const gemini = fakeGemini();
    const jobs = Array.from({ length: 45 }, (_, i) => job(i + 1));
    const result = await classifyTracks(jobs, { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep, minGapMs: 5000 });

    expect(result.requests).toBe(3);
    expect(result.answers.size).toBe(45);
    expect(result.stopped).toBeNull();
    const first = gemini.calls[0];
    expect(first.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    expect(first.url).not.toContain(KEY);
    expect((first.init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    const body = JSON.parse(String(first.init.body));
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseJsonSchema.items.properties.category.enum).toContain("other");
    // Requests 2 and 3 waited for the gap.
    expect(gemini.slept.length).toBe(2);
  });

  it("retries once after a rate limit, then carries on", async () => {
    const gemini = fakeGemini([() => new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), { status: 429 })]);
    const result = await classifyTracks([job(1), job(2)], { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep });
    expect(result.answers.size).toBe(2);
    expect(result.requests).toBe(2);
    expect(gemini.slept).toContain(30_000);
  });

  it("stops after three retries and keeps what it already has", async () => {
    const limited = () => new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), { status: 429 });
    const gemini = fakeGemini([(b) => reply(answerAll(b)), limited, limited, limited, limited]);
    const jobs = Array.from({ length: 30 }, (_, i) => job(i + 1));
    const result = await classifyTracks(jobs, { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep, batchSize: 10 });
    expect(result.answers.size).toBe(10);
    expect(result.stopped).toBe("Gemini HTTP 429: Quota exceeded");
    expect(gemini.slept.filter((ms) => ms >= 30_000)).toEqual([30_000, 60_000, 120_000]);
  });

  it("stops at once on a bad request, without retrying", async () => {
    const gemini = fakeGemini([() => new Response(JSON.stringify({ error: { message: "Invalid JSON payload" } }), { status: 400 })]);
    const result = await classifyTracks([job(1)], { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep });
    expect(result.requests).toBe(1);
    expect(result.stopped).toContain("HTTP 400");
  });

  it("keeps to the cap on requests per run", async () => {
    const gemini = fakeGemini();
    const jobs = Array.from({ length: 100 }, (_, i) => job(i + 1));
    const result = await classifyTracks(jobs, { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep, batchSize: 10, maxRequests: 3 });
    expect(result.requests).toBe(3);
    expect(result.answers.size).toBe(30);
    expect(result.stopped).toContain("cap of 3");
  });

  it("ignores the model's thinking parts", async () => {
    const gemini = fakeGemini([
      () => new Response(JSON.stringify({ candidates: [{ content: { parts: [
        { text: "thinking about it", thought: true },
        { text: JSON.stringify([{ id: "1", category: "other", subRole: "Legal" }]) },
      ] } }] }), { status: 200 }),
    ]);
    const result = await classifyTracks([job(1)], { apiKey: KEY, fetch: gemini.fetch, sleep: gemini.sleep });
    expect(result.answers.get("job-1")).toEqual({ category: "other", subRole: "Legal" });
  });
});

describe("checkModel", () => {
  it("says plainly when the model is gone", async () => {
    const fetch = (async () => new Response("{}", { status: 404 })) as typeof globalThis.fetch;
    await expect(checkModel({ apiKey: KEY, model: "gemini-old", fetch })).rejects.toThrow(/"gemini-old" not found.*GEMINI_MODEL/);
  });

  it("passes for a model that supports generateContent", async () => {
    const fetch = (async () => new Response(JSON.stringify({ supportedGenerationMethods: ["generateContent"] }))) as typeof globalThis.fetch;
    await expect(checkModel({ apiKey: KEY, fetch })).resolves.toBeUndefined();
  });
});

describe("classifyPendingTracks", () => {
  function memoryTrackStore(pending: PendingTrackJob[]) {
    const saved: Array<{ id: string; category: string; subRole: string }> = [];
    const store: TrackStore = {
      async listPendingTracks(limit) { return pending.slice(0, limit); },
      async saveTracks(updates) { saved.push(...updates); },
    };
    return { store, saved };
  }

  it("sends the role text, not the company blurb, and saves what came back", async () => {
    const { store, saved } = memoryTrackStore([
      { id: "a", title: "ADAS BSW Expert", company: "Bosch", departments: [], descriptionHtml: "<h3>About us</h3><p>Bosch makes things.</p><h3>Job Description</h3><p>Develop AUTOSAR basic software.</p>" },
      { id: "b", title: "Lead Engineer", company: "Bosch", departments: ["Mobility"], descriptionHtml: null },
    ]);
    let seen: TrackInput[] = [];
    const summary = await classifyPendingTracks({
      store,
      classify: async (jobs) => {
        seen = jobs;
        return { answers: new Map([["a", { category: "software-cloud-security" as const, subRole: "Software Engineer" }]]), requests: 1, stopped: "Gemini HTTP 429" };
      },
    });
    expect(seen[0].text).toContain("AUTOSAR");
    expect(seen[0].text).not.toContain("Bosch makes things");
    expect(seen[1].departments).toEqual(["Mobility"]);
    expect(saved).toEqual([{ id: "a", category: "software-cloud-security", subRole: "Software Engineer" }]);
    // "b" got no answer: it stays pending for the next run.
    expect(summary).toEqual({ pending: 2, classified: 1, requests: 1, stopped: "Gemini HTTP 429" });
  });

  it("does nothing when no job is waiting", async () => {
    const { store } = memoryTrackStore([]);
    let called = false;
    const summary = await classifyPendingTracks({ store, classify: async () => { called = true; return { answers: new Map(), requests: 0, stopped: null }; } });
    expect(called).toBe(false);
    expect(summary.pending).toBe(0);
  });

  it("roleText handles a missing description", () => {
    expect(roleText(null)).toBe("");
  });
});

describe("saving keeps the AI's answer", () => {
  const unclear = normalise({ sourceJobId: "1", title: "ADAS BSW Expert", url: "https://x.test/1", location: "Bengaluru, India" }, BOSCH)!;
  const before = (track_source: ExistingJob["track_source"]): ExistingJob => ({
    source_job_id: "1", slug: "adas-bsw-expert-bosch-abc", first_seen_at: "2026-12-20T00:00:00Z",
    category: "software-cloud-security", sub_role: "Software Engineer", track_source,
  });

  it("a new unclear job is saved pending, with the rules' guess", () => {
    const row = savedRow(BOSCH, unclear, undefined, "2026-12-22T00:00:00Z");
    expect(row.track_source).toBe("pending-ai");
    expect(row.category).toBe("other");
    expect(row.track_rule).toBe("unclassified");
  });

  it("a job the AI already decided keeps that answer", () => {
    const row = savedRow(BOSCH, unclear, before("ai"), "2026-12-22T00:00:00Z");
    expect(row.track_source).toBe("ai");
    expect(row.category).toBe("software-cloud-security");
    expect(row.sub_role).toBe("Software Engineer");
    expect(row.slug).toBe("adas-bsw-expert-bosch-abc");
  });

  it("a job still waiting stays waiting", () => {
    expect(savedRow(BOSCH, unclear, before("pending-ai"), "2026-12-22T00:00:00Z").track_source).toBe("pending-ai");
  });
});
