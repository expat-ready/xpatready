// AS-1c (R1.106; P-577; AGENTS rule 4, P-170): loads Express Entry's Federal Skilled Worker combination on an isolated
// copy, through the endpoints the screens call, as the simulated people (scaffolding, P-33: every step is a product
// capability), then releases it as assessment only:
//   1. the program "Express Entry" under Permanent residence (Sample description), then AS-2d1's loadStream for the
//      category, its facts (each with the gate that reads it), its cited gates and the source register;
//   2. before the submit, both grid files (samples/score-grids/express-entry-fsw.json, express-entry-crs.json) imported by
//      the author and approved by a second person, so the release carries them (snapshot.score_grids);
//   3. submitted, signed and released by a different person (loadStream).
// Every value comes from the files, which cite IRCC's pages read on 5 Dec 2026 (product/screens/AS-1c/sources-2026-12-05.md)
// or say Sample. No model call (US$0). Run from prototype/:
//   zsh studio/tools/isolated.sh runtime_as1c 4437 start && tsx --tsconfig studio/api/tsconfig.json studio/tests/runtime/setup_express_entry.ts 4437 xr_studio_runtime_as1c
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { GridFile, gridSha } from "../../api/src/library-score-grids.ts";
import { client, type Res } from "./api.ts";
import { loadStream, type StreamFile } from "./setup_provincial_streams.ts";

const STUDIO = join(import.meta.dirname, "..", "..");
export type ExpressEntryFile = StreamFile & { program: { pathway: string; label: string; description: string }; grids: string[] };
export const expressEntryFile = (): ExpressEntryFile => JSON.parse(readFileSync(join(STUDIO, "samples", "express-entry", "federal-skilled-worker.json"), "utf8"));
export const gridFile = (name: string) => JSON.parse(readFileSync(join(STUDIO, "samples", "score-grids", name), "utf8"));
type Call = (method: string, path: string, body?: unknown, actor?: string | null) => Promise<Res>;
const words = (r: Res) => `${r.status} ${JSON.stringify(r.body?.detail ?? r.body?.message ?? r.body).slice(0, 300)}`;

/** Imports each grid (author) and approves it (a second person), unless the library already holds that exact file; the
 *  first refusal, or null. Copilot on #5296: an older stored grid is never kept as it is: it is replaced through the same
 *  door, or the door's refusal (an approved import waiting for a release) stops the load. */
export async function importGrids(call: Call, sql: (q: string) => string, grids: { key: string; label: string }[]): Promise<string | null> {
  for (const g of grids) {
    if (sql(`select coalesce(max(import_sha256), '') from score_ruleset where key='${g.key}'`) === gridSha(GridFile.parse(g))) continue;
    const p = await call("POST", "/library/score-grids", { grid: g, reason: `AS-1c: ${g.label}, cited from IRCC's pages read on 5 Dec 2026 (or Sample)` }, "user-A");
    if (p.status >= 300) return `importing ${g.key}: ${words(p)}`;
    const a = await call("POST", `/library/changes/${p.body.id}/approve`, { note: "Second person: the grid's rows checked against the sources file (AS-1c)." }, "user-C");
    if (a.status >= 300) return `approving ${g.key}: ${words(a)}`;
  }
  return null;
}

/** Loads and releases the combination; its id and each step's refusal, if any. */
export async function loadExpressEntry(call: Call, sql: (q: string) => string, f: ExpressEntryFile = expressEntryFile()): Promise<{ combination: string; problems: string[] }> {
  let prog = await call("POST", "/program-nodes", { kind: "PROGRAM", parentKey: f.program.pathway, label: f.program.label, description: f.program.description }, "user-A");
  if (prog.status === 409 && prog.body?.existing?.key) prog = { status: 200, body: { programNodeKey: prog.body.existing.key } };
  if (prog.status >= 300) return { combination: "", problems: [`the program: ${words(prog)}`] };
  return loadStream(call, sql, { ...f, province: f.program.label }, {
    parentKey: String(prog.body.programNodeKey),
    beforeSubmit: () => importGrids(call, sql, f.grids.map(gridFile)),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = Number(process.argv[2] ?? 4437), DB = process.argv[3] ?? "xr_studio_runtime_as1c";
  if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
  const { call, sql } = client(PORT, DB);
  const r = await loadExpressEntry(call, sql);
  console.log(`${r.problems.length ? "FAIL" : "PASS"}  Express Entry (FSW)${r.problems.length ? ` — ${r.problems.join("; ")}` : ` (combination ${r.combination})`}`);
  process.exit(r.problems.length ? 1 : 0);
}
