import { NextResponse, type NextRequest } from "next/server";
import { handleMcpMessage, JSON_RPC_ERRORS } from "@/lib/mcp/server";

// Stateless Streamable HTTP endpoint: every POST is answered on its own with application/json.
// No session, no server-to-client stream, and nothing a client sends is stored.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const MAX_BODY_BYTES = 256 * 1024;

export async function POST(req: NextRequest) {
  const origin = new URL(req.url).origin;
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: JSON_RPC_ERRORS.invalidRequest, message: "Request too large" } },
      { status: 413, headers: CORS },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: JSON_RPC_ERRORS.parse, message: "Parse error" } },
      { status: 400, headers: CORS },
    );
  }

  // Older clients may batch; answer each message and drop the ones that need no reply.
  const replies = (Array.isArray(body) ? body : [body]).map((m) => handleMcpMessage(m, origin)).filter((r) => r !== null);

  if (replies.length === 0) return new NextResponse(null, { status: 202, headers: CORS });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0], { headers: CORS });
}

// This server never pushes messages, so there is no stream to open.
export function GET() {
  return new NextResponse("Express Jobs MCP: send JSON-RPC requests with POST.", {
    status: 405,
    headers: { ...CORS, Allow: "POST, OPTIONS" },
  });
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
