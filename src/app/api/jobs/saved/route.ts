import { NextResponse } from "next/server";
import { readSavedIds } from "@/lib/jobs/saved";
import { jobsByIds } from "@/lib/jobs/source";

/** The jobs behind a visitor's saved ids, for the saved drawer. Ids no longer on the site are left out. */
export async function POST(req: Request) {
  const ids = readSavedIds(await req.json().catch(() => null));
  if (!ids) return NextResponse.json({ error: "Send the saved job ids as a list." }, { status: 400 });
  return NextResponse.json(await jobsByIds(ids), { headers: { "Cache-Control": "no-store" } });
}
