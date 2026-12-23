import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_JOBS } from "@/data/jobs";
import { POST } from "@/app/api/jobs/saved/route";
import { fetchSaved, readSavedIds, SAVED_BATCH, splitSaved } from "@/lib/jobs/saved";

const [a, b] = ALL_JOBS;
const post = (body: string) => POST(new Request("http://localhost/api/jobs/saved", { method: "POST", body }));

afterEach(() => vi.unstubAllGlobals());

describe("saved jobs", () => {
  it("accepts a list of ids, drops repeats and refuses anything else", () => {
    expect(readSavedIds({ ids: ["x", "y", "x"] })).toEqual(["x", "y"]);
    expect(readSavedIds({ ids: [] })).toEqual([]);
    for (const bad of [null, {}, { ids: "x" }, { ids: [1] }, { ids: [""] }, { ids: ["x".repeat(101)] }]) {
      expect(readSavedIds(bad)).toBeNull();
    }
    expect(readSavedIds({ ids: Array(SAVED_BATCH + 1).fill("x") })).toBeNull();
  });

  it("keeps saved order and tells gone jobs from ones not looked up", () => {
    const out = splitSaved(["new", b.id, "gone", a.id], { [a.id]: a, [b.id]: b, gone: null });
    expect(out.jobs.map((j) => j.id)).toEqual([b.id, a.id]);
    expect(out.gone).toEqual(["gone"]);
    expect(out.pending).toEqual(["new"]);
  });

  it("the route returns slim copies of known jobs and a 400 for a bad body", async () => {
    const res = await post(JSON.stringify({ ids: [a.id, "nope"] }));
    const jobs = await res.json();
    expect(jobs.map((j: { id: string }) => j.id)).toEqual([a.id]);
    expect(jobs[0].listOnly).toBe(true);
    expect((await post("not json")).status).toBe(400);
  });

  it("splits a long list, marks missing ids as gone, and fails when the server does", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const { ids } = JSON.parse(String(init.body)) as { ids: string[] };
      return Response.json(ids.includes(a.id) ? [a] : []);
    });
    vi.stubGlobal("fetch", fetchMock);
    const ids = [...Array.from({ length: SAVED_BATCH }, (_, i) => `gone-${i}`), a.id];
    const found = await fetchSaved(ids, new AbortController().signal);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(found[a.id]?.id).toBe(a.id);
    expect(found["gone-0"]).toBeNull();
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    await expect(fetchSaved(["x"], new AbortController().signal)).rejects.toThrow("500");
  });
});
