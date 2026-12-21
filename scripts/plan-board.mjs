#!/usr/bin/env node
// A local board for docs/specs/plan.md. No dependencies.
// Run: npm run plan  →  http://localhost:4321
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLAN = path.join(root, "docs/specs/plan.md");
const PAGE = path.join(root, "scripts/plan-board.html");
const PORT = Number(process.env.PORT) || 4321;
export const COLUMNS = ["To do", "In progress", "Blocked", "Done"];

function splitFields(text) {
  const [head, ...rest] = text.split(" · ");
  const fields = {};
  for (const part of rest) {
    const i = part.indexOf(":");
    if (i > 0) fields[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
  }
  return { head: head.trim(), fields };
}

export function parsePlan(text) {
  const plan = { title: "", milestones: [], items: [] };
  let section = null;
  let current = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("# ")) { plan.title = line.slice(2).trim(); continue; }
    if (line.startsWith("## ")) { section = line.slice(3).trim(); current = null; continue; }
    const top = line.match(/^- (.+)$/);
    if (top && section === "Milestones") {
      const { head, fields } = splitFields(top[1]);
      const i = head.indexOf(":");
      plan.milestones.push({ id: head.slice(0, i).trim(), name: head.slice(i + 1).trim(), ...fields });
      continue;
    }
    if (top && COLUMNS.includes(section)) {
      const { head, fields } = splitFields(top[1]);
      const id = head.split(/\s+/)[0];
      current = { id, title: head.slice(id.length).trim(), status: section, ...fields, notes: [] };
      plan.items.push(current);
      continue;
    }
    const note = line.match(/^\s{2,}- (.+)$/);
    if (note && current) current.notes.push(note[1].trim());
  }
  return plan;
}

export function moveItem(text, id, to, today = new Date().toISOString().slice(0, 10)) {
  if (!COLUMNS.includes(to)) throw new Error(`Unknown column: ${to}`);
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`- ${id} `));
  if (start < 0) throw new Error(`No card with id ${id}`);
  let end = start + 1;
  while (end < lines.length && /^\s{2,}\S/.test(lines[end])) end++;
  const block = lines.splice(start, end - start);

  // Stamp or clear the done date.
  block[0] = block[0].replace(/ · done: [^·]+$/, "").trimEnd();
  if (to === "Done") block[0] += ` · done: ${today}`;

  const h = lines.findIndex((l) => l.trim() === `## ${to}`);
  if (h < 0) throw new Error(`Column heading "## ${to}" is missing from plan.md`);
  let next = h + 1;
  while (next < lines.length && !lines[next].startsWith("## ")) next++;
  let at = next;
  while (at > h + 1 && lines[at - 1].trim() === "") at--;
  if (at === h + 1) {
    lines.splice(at, 0, "", ...block);
    if (lines[at + 1 + block.length] !== "") lines.splice(at + 1 + block.length, 0, "");
  } else {
    lines.splice(at, 0, ...block);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function handle(req, res) {
  try {
    if (req.method === "GET" && req.url === "/") return send(res, 200, await readFile(PAGE, "utf8"), "text/html");
    if (req.method === "GET" && req.url === "/api/plan") return send(res, 200, parsePlan(await readFile(PLAN, "utf8")));
    if (req.method === "POST" && req.url === "/api/move") {
      // JSON only: browsers can't send this cross-site without a CORS preflight, which we never allow.
      if (req.headers["content-type"] !== "application/json") return send(res, 415, { error: "JSON only" });
      let raw = "";
      for await (const chunk of req) { raw += chunk; if (raw.length > 10_000) return send(res, 413, { error: "Too large" }); }
      const { id, to } = JSON.parse(raw);
      if (typeof id !== "string" || !/^[\w.-]+$/.test(id)) return send(res, 400, { error: "Bad id" });
      await writeFile(PLAN, moveItem(await readFile(PLAN, "utf8"), id, to));
      return send(res, 200, parsePlan(await readFile(PLAN, "utf8")));
    }
    send(res, 404, { error: "Not found" });
  } catch (err) {
    send(res, 400, { error: err.message });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  http.createServer(handle).listen(PORT, "127.0.0.1", () => {
    console.log(`Plan board: http://localhost:${PORT}  (reading ${path.relative(root, PLAN)})`);
  });
}
