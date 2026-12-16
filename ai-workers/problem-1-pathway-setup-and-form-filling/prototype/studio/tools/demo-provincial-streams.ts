// QA-908 (R1.107, lane Q-107; P-782 (1)): the demo's data step for the five provincial streams. The founder's 7 Dec sample
// on :4400 found Assess offering only "Visitor visa · release 2": the streams were loaded only by
// tests/runtime/setup_provincial_streams.ts on isolated copies. This loads the same files (samples/provincial-streams/*.json)
// through the same product endpoints and the same people (author, content reviewer, a different approver), with the
// same loadStream (tools/provincial-streams-load.ts), into the demo (:4400, database xr_studio_demo). start.sh runs it after the API is up.
// Idempotent: a stream whose combination already has a RELEASED release is left as it is (loadStream), so a restart with
// the data kept adds nothing; after Demo › Reset to the six, the next start loads them again.
// Only on a local configuration (the simulated-person door, x-actor, is local only; Sample data never reaches production).
// No model call (US$0).
//   tsx --tsconfig api/tsconfig.json tools/demo-provincial-streams.ts [port=4400] [database=xr_studio_demo]
import { execFileSync } from "node:child_process";
import { request } from "node:http";
import { loadStream, type Res, streamFiles } from "./provincial-streams-load.ts";
// #5766 (Lead 53): nothing from tests/ (start.sh runs this file; a test import made every suite run on a contract change).
// The same simulated-person call and read-only psql as tests/runtime/api.ts's client.
function client(port: number, db: string) {
  const call = (method: string, path: string, body?: unknown, actor: string | null = "user-A"): Promise<Res> => new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const headers: Record<string, string | number> = { "content-type": "application/json", ...(data ? { "content-length": data.length } : {}) };
    if (actor !== null) headers["x-actor"] = actor;
    const req = request({ host: "127.0.0.1", port, path: `/api${path}`, method, headers, agent: false }, (res) => {
      const chunks: Buffer[] = []; res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => { const t = Buffer.concat(chunks).toString("utf8"); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ } resolve({ status: res.statusCode ?? 0, body: j }); });
    });
    req.on("error", reject); if (data) req.write(data); req.end();
  });
  const sql = (q: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${db}`, "-Atc", q], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).trim();
  return { call, sql };
}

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
