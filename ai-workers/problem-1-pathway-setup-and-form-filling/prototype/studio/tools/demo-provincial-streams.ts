// QA-908 (R1.107, lane Q-107; P-782 (1)): the demo's data step for the five provincial streams. The founder's 7 Dec sample
// on :4400 found Assess offering only "Visitor visa · release 2": the streams were loaded only by
// tests/runtime/setup_provincial_streams.ts on isolated copies. This loads the same files (samples/provincial-streams/*.json)
// through the same product endpoints and the same people (author, content reviewer, a different approver) as that script's
// loadStream, into the demo (:4400, database xr_studio_demo). start.sh runs it after the API is up.
// Idempotent: a stream whose combination already has a RELEASED release is left as it is (loadStream), so a restart with
// the data kept adds nothing; after Demo › Reset to the six, the next start loads them again.
// Only on a local configuration (the simulated-person door, x-actor, is local only; Sample data never reaches production).
// No model call (US$0).
//   tsx --tsconfig api/tsconfig.json tools/demo-provincial-streams.ts [port=4400] [database=xr_studio_demo]
import { client } from "../tests/runtime/api.ts";
import { loadStream, streamFiles } from "../tests/runtime/setup_provincial_streams.ts";

const PORT = Number(process.argv[2] ?? process.env.STUDIO_PORT ?? 4400), DB = process.argv[3] ?? "xr_studio_demo";
// Review nit 3: reads and writes on one copy only: another port names its own database, and the demo database goes with :4400.
if ((PORT === 4400) !== (DB === "xr_studio_demo")) { console.log(`demo provincial streams: refused: port ${PORT} with database ${DB} (the demo is 4400 with xr_studio_demo; a copy names its own)`); process.exit(2); }
if ((process.env.PLATFORM_ENVIRONMENT ?? "local") !== "local") { console.log("demo provincial streams: skipped (not a local configuration)"); process.exit(0); }
const { call, sql } = client(PORT, DB);
let bad = 0;
const t0 = Date.now();
for (const { name, file } of streamFiles()) {
  const r = await loadStream(call, sql, file);
  if (r.problems.length) { bad++; console.log(`demo provincial streams: FAIL ${name}: ${file.label} — ${r.problems.join("; ")}`); }
  else console.log(`demo provincial streams: ${name}: ${file.label} released (combination ${r.combination})`);
}
console.log(`demo provincial streams: ${bad ? `${bad} not loaded` : "all loaded"} (${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(bad ? 1 : 0);
