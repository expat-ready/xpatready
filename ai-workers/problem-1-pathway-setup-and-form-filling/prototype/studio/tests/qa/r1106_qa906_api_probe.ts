// qa R1.106 (7 Dec, main aa8cca580, after #5563 QA-906): the lead's facts route underneath, past the browser's number
// box. QA-906's fix says grid facts are "checked at input" by the server; this sends answers straight to PUT facts, as a
// hand-made call would. Run after j_106 has set the copy up (the six, the Sample firms, AS-1c's FSW release). US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/r1106_qa906_api_probe.ts <name> <port>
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
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  R1.106 QA-906 API: ${n} — ${JSON.stringify(d).slice(0, 400)}`); };
const owner = sql(`select email from platform_staff where actor_id = 'user-R'`);
const token = (await j("POST", "/api/platform/session/local", { firmKey: "sample-firm", email: owner, secondStep: true })).body?.token;
const auth = { authorization: `Bearer ${token}` };
const lead = await j("POST", "/api/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client", familyName: "C", email: `client.c.${Date.now()}@example.com`, source: "Phone call (Sample)" }, auth);
const A = `/api/front-office/people/${lead.body?.personId ?? lead.body?.person?.id ?? ""}/assessment`;
const stored = () => sql(`select count(*) from fo_assessment_fact f join fo_lead l on l.person_id = f.person_id where l.id = '${lead.body?.id}'`);
const put = (key: string, value: unknown) => j("PUT", `${A}/facts`, { facts: [{ role: "principal", key, value }] }, auth);
const words = (b: { fields?: Record<string, string>; detail?: string }) => Object.values(b?.fields ?? {}).join(" ") || b?.detail || "";
for (const [what, key, value] of [["letters as the age", "person.age_years", "abc"], ["an age of 150", "person.age_years", 150], ["a marital status off the list", "person.marital_status", "maried"]] as const) {
  const before = stored(), r = await put(key, value);
  ok(`${what} is refused (4xx) at its field, in words, and nothing is stored`, r.status >= 400 && r.status < 500 && /facts\.0\.value/.test(JSON.stringify(r.body?.fields ?? {})) && words(r.body).length > 0 && stored() === before, { status: r.status, fields: r.body?.fields, stored: [before, stored()] });
}
const good = await put("person.age_years", 29);
ok("a readable age (29) is stored", good.status >= 200 && good.status < 300 && stored() !== "0", { status: good.status, stored: stored() });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fsw = ((await j("GET", `${A}/assessable`, undefined, auth)).body?.releases ?? []).find((r: any) => /federal skilled worker/i.test(r.name));
const run = await j("POST", `${A}/run`, { release_ids: [fsw?.release_id] }, auth);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lines = (run.body?.assessments?.[0]?.scores ?? []).flatMap((g: any) => (g.lines ?? []).map((l: any) => ({ ...l, grid: g.grid })));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pts = (k: string) => lines.find((l: any) => l.factor === k)?.points;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const missing = (run.body?.assessments?.[0]?.missing_facts ?? []).map((m: any) => m.key);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
ok("with only the age answered, FSW Age is earned (a number, not missing) and every other FSW line is missing, never 0", run.status === 201 && typeof pts("fsw.age") === "number" && lines.filter((l: any) => /fsw/.test(l.grid) && l.factor !== "fsw.age").every((l: any) => l.points === null), { status: run.status, fswAge: pts("fsw.age") });
ok("CRS Age, which also reads with or without a spouse, stays missing and the marital status is named as needed", pts("crs.age") === null && missing.includes("person.marital_status"), { crsAge: pts("crs.age"), asksMarital: missing.includes("person.marital_status"), missing: missing.length });
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
