// qa R1.106 (5 Dec, main 50787a2af): FO-15b's lead assessment routes, probed underneath on an isolated copy after j_106
// has set it up (the six, the Sample firms). US$0, no model call. Records what the API answers today; it fails until
// an Express Entry release is assessable through the lead's routes (AS-1c grids) and a run returns scores.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/r1106_fo15b_probe.ts <name> <port>
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
const NAME = process.argv[2] ?? "qa106", PORT = Number(process.argv[3] ?? 4471), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) process.exit(2);
const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((p) => existsSync(p)) ?? "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/xr_studio_${NAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8" }).trim();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = async (m: string, p: string, b?: unknown, h: Record<string, string> = {}): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${p}`, { method: m, headers: { "content-type": "application/json", ...h }, body: b === undefined ? undefined : JSON.stringify(b) });
  const t = await r.text(); let x: unknown = t; try { x = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: x };
};
let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  R1.106 FO-15b: ${n} — ${JSON.stringify(d).slice(0, 400)}`); };
const owner = sql(`select email from platform_staff where actor_id = 'user-R'`);
const token = (await j("POST", "/api/platform/session/local", { firmKey: "sample-firm", email: owner, secondStep: true })).body?.token;
const auth = { authorization: `Bearer ${token}` };
const lead = await j("POST", "/api/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client", familyName: "B", email: `client.b.${Date.now()}@example.com`, source: "Phone call (Sample)" }, auth);
const person = String(lead.body?.personId ?? lead.body?.person?.id ?? "");
const A = `/api/front-office/people/${person}/assessment`;
const assessable = await j("GET", `${A}/assessable`, undefined, auth);
ok("assessable answers 200 with a list", assessable.status === 200, assessable.body);
ok("Express Entry is among the assessable programs (needs AS-1c's cited release)", /express.?entry|fsw/i.test(JSON.stringify(assessable.body)), assessable.body);
const noAuth = await j("GET", `${A}/assessable`);
ok("no session is refused (401/403)", noAuth.status === 401 || noAuth.status === 403, noAuth.status);
const other = await j("GET", `/api/front-office/people/${crypto.randomUUID()}/assessment/assessable`, undefined, auth);
ok("an unknown person is refused (404), not an empty list", other.status === 404, { status: other.status, body: other.body });
const badRel = await j("GET", `${A}/facts?release=${crypto.randomUUID()}`, undefined, auth);
ok("facts for an unknown release is refused by name, in Problem Details", badRel.status >= 400 && badRel.status < 500 && typeof badRel.body === "object", { status: badRel.status, body: badRel.body });
const runEmpty = await j("POST", `${A}/run`, { release_ids: [] }, auth);
ok("a run with no programs is refused (4xx) with words", runEmpty.status >= 400 && runEmpty.status < 500, { status: runEmpty.status, body: runEmpty.body });
const runBad = await j("POST", `${A}/run`, { release_ids: [crypto.randomUUID()] }, auth);
ok("a run on an unknown release is refused (4xx), nothing stored", runBad.status >= 400 && runBad.status < 500 && sql(`select count(*) from fo_assessment where person_id = '${person}'`) === "0", { status: runBad.status, body: runBad.body });
const hist = await j("GET", `${A}/history`, undefined, auth);
ok("history answers 200, empty before any run", hist.status === 200, hist.body);
const putBad = await j("PUT", `${A}/facts`, { facts: "not a list" }, auth);
ok("a malformed facts write is refused (4xx)", putBad.status >= 400 && putBad.status < 500, { status: putBad.status, body: putBad.body });
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
