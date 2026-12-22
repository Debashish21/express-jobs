import { NextResponse } from "next/server";
import { jobBySlug } from "@/lib/jobs/source";
import type { JobListing } from "@/types/portal";

/** The parts of a job a list leaves out (see `JobListing.listOnly`), for the quick view. */
export type JobDetails = Pick<JobListing, "responsibilities" | "requirements" | "hiringProcess">;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const job = await jobBySlug(slug);
  if (!job) return NextResponse.json({ error: "This role has closed or the link is wrong." }, { status: 404 });
  const details: JobDetails = {
    responsibilities: job.responsibilities,
    requirements: job.requirements,
    hiringProcess: job.hiringProcess,
  };
  // Jobs change at most once a day (the 06:00 run), so a few minutes of caching is safe.
  return NextResponse.json(details, { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
