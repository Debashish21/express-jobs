// S0.3: copy data/companies.csv into the Supabase companies table.
// Usage: npm run registry:sync  (add --dry-run to only print what would change)
import { readFileSync } from "node:fs";
import { createAdminClient } from "@/lib/db/admin";

/** Minimal CSV reader: handles quoted cells with commas and doubled quotes. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...data] = rows;
  return data.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const rows = parseCsv(readFileSync("data/companies.csv", "utf8")).map((r) => ({
    name: r.name,
    domain: r.domain,
    ats_system: r.ats_system,
    board_id: r.board_id,
    careers_url: r.careers_url || null,
    hires_in_india: r.hires_in_india !== "false",
    segments: r.segments ? r.segments.split("|") : [],
    active: true,
  }));

  const db = createAdminClient();
  const { data: existing, error } = await db.from("companies").select("domain, active");
  if (error) throw new Error(`Reading companies: ${error.message}`);

  const inFile = new Set(rows.map((r) => r.domain));
  const toDeactivate = (existing ?? []).filter((c) => c.active && !inFile.has(c.domain)).map((c) => c.domain);
  const known = new Set((existing ?? []).map((c) => c.domain));
  console.log(`${rows.length} companies in the file: ${rows.filter((r) => !known.has(r.domain)).length} new, ` +
    `${rows.filter((r) => known.has(r.domain)).length} existing; ${toDeactivate.length} to switch off`);
  if (dryRun) return;

  const up = await db.from("companies").upsert(rows, { onConflict: "domain" });
  if (up.error) throw new Error(`Saving companies: ${up.error.message}`);
  if (toDeactivate.length) {
    const off = await db.from("companies").update({ active: false }).in("domain", toDeactivate);
    if (off.error) throw new Error(`Switching off companies: ${off.error.message}`);
  }
  console.log("Done.");
}

if (process.argv[1]?.endsWith("sync.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
