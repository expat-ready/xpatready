// AS-2d1 (R1.107, map row 107; shape product/screens/AS-2/shape.md; P-831, P-650 (2)): loads the provincial streams of
// samples/provincial-streams/*.json on an isolated copy, through the endpoints the screens call, as the simulated people
// (scaffolding, P-33: every step is a product capability). For each stream:
//   1. a category under Permanent residence › Provincial nominees (the six's program), and its combination (no form);
//   2. each fact a gate reads that the library lacks: "Add the fact this rule needs" with the gate (the `gate` kind,
//      api/src/rule-facts.ts), carrying the gate's official quote; the author accepts it on To review, and a second person
//      approves the library change (Lead 5's second answer on #3663: never a direct insert);
//   3. the gates saved, each with its official page, section, quote and date, as assessment only;
//   4. submitted, every change signed by the content reviewer, released by a different person.
// No model call (US$0). Each file says what is quoted and what is Sample (AGENTS rule 4).
//   zsh studio/tools/isolated.sh runtime_as2d1 4438 start && tsx --tsconfig studio/api/tsconfig.json studio/tests/runtime/setup_provincial_streams.ts 4438 xr_studio_runtime_as2d1 [on bc sk]
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { client } from "./api.ts";
import { loadStream, STREAMS_DIR, streamFiles } from "../../tools/provincial-streams-load.ts";
// QA-908 (#5766): the loader lives in tools/provincial-streams-load.ts (shared with start.sh's demo step); re-exported here
// for the walks and checks that import it from this file.
export * from "../../tools/provincial-streams-load.ts";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = Number(process.argv[2] ?? 4438), DB = process.argv[3] ?? "xr_studio_runtime_as2d1";
  if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
  if (!existsSync(STREAMS_DIR)) { console.log(`no ${STREAMS_DIR}`); process.exit(2); }
  const { call, sql } = client(PORT, DB);
  let bad = 0;
  for (const { name, file } of streamFiles(process.argv.slice(4))) {
    const r = await loadStream(call, sql, file);
    console.log(`${r.problems.length ? "FAIL" : "PASS"}  ${name}: ${file.label}${r.problems.length ? ` — ${r.problems.join("; ")}` : ` (combination ${r.combination})`}`);
    bad += r.problems.length ? 1 : 0;
  }
  process.exit(bad ? 1 : 0);
}
