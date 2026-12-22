import { NextResponse, type NextRequest } from "next/server";
import { boardMatches } from "@/lib/jobs/board";

/**
 * Every job matching a board's search and filters (same query string as the board, plus `track` on
 * a track page). Used only to rank by resume match, which runs in the browser.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const jobs = await boardMatches((key) => params.get(key));
  return NextResponse.json(jobs, { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
