// QA-1077 (runtime lane, R1.3; Lead 3's answer on #6501): a case opened by a firm made by the public sign-up no longer
// stops the demo resets. On the demo workspace, Demo › Reset, Reset to the six and Load the finished story remove that
// firm's cases (each in its own firm, one platform.bypass line on its trail) and answer 2xx; a case of any other
// non-Sample firm still makes the reset refuse (409) before it deletes anything (CS-W3 part 3's guard). Off the demo
// workspace nothing changes: all three refuse (409) and the sign-up firm's case stays.
//   demo:  zsh studio/tools/isolated.sh rt_qa1077 4481 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && \
//            npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1077_demo_reset_signup.ts 4481 xr_studio_rt_qa1077 demo
//   real:  zsh studio/tools/isolated.sh rt_qa1077r 4482 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && \
//            npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1077_demo_reset_signup.ts 4482 xr_studio_rt_qa1077r real
//          (the sign-up's code is read from the demo-only inbox, so the copy starts as the demo; the test then restarts it
//          as workspace "real", STUDIO_WORKSPACE_KEY=real, same database, and opens the case there)
// US$0: no model call (the Visitor visa setup replays a saved run). Every name and value is Sample.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { client } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4481), DB = process.argv[3] ?? "xr_studio_rt_qa1077", MODE = process.argv[4] ?? "demo";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (MODE !== "demo" && MODE !== "real") { console.log('mode: "demo" or "real"'); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 500)}`); } };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
  const go = () => fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  // After the copy restarts (real mode) a kept-alive socket is closed: one more try on a fresh connection.
  const r = await go().catch(async () => { await new Promise((ok) => setTimeout(ok, 1000)); return go(); });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const run = Date.now().toString(36);
const AUTHOR = { "x-actor": "user-A" };

/** A startable combination, configuring Visitor visa first when none is (tests/runtime/setup_visitor_visa.ts, ~20 s). */
const startable = async (): Promise<string | null> => {
  const find = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find?.((r: { startable: boolean }) => r.startable)?.combination_id ?? null;
  let id = await find();
  if (!id) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); id = await find(); }
  return id;
};

/** A firm made by the public sign-up (the code read from the demo inbox), its Owner signed in with a licence record. */
const signUp = async (tag: string) => {
  const email = `owner.qa1077.${tag}.${run}@example.com`;
  const pub = await api("GET", "/public/plans", {}); await wait(3300);   // the form's stamp needs its few seconds
  await api("POST", "/public/signup", {}, { email, password: "Correct-horse-9!", firmName: `Sample QA1077 ${tag} ${run}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
  let mail: { subject: string; body: string } | undefined;
  for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await api("GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`, {})).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your ExpatReady verification code"); }
  const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
  const made = m ? await api("POST", "/public/signup/verify", {}, { token: m[1], code: m[2] }) : { status: 0, body: {} };
  const key: string = made.body?.firmKey ?? "";
  if (!key) return { key, id: "", token: "" };
  const s = await api("POST", "/platform/session/local", {}, { firmKey: key, email, secondStep: true });
  const token = String(s.body?.token ?? "");
  const ownerId = String((await api("GET", "/platform/me", { authorization: `Bearer ${token}` })).body?.staffId ?? "").toLowerCase();
  await api("PUT", `/platform/staff/${ownerId}/credential`, { authorization: `Bearer ${token}` }, { representativeType: "College member (CICC)", licensingBody: "CICC", licenceNumber: "R710001" });
  return { key, id: sql(`select id from platform_firm where key = '${key}'`), token };
};
type Firm = Awaited<ReturnType<typeof signUp>>;
const openCase = async (f: Firm, ref: string) => {
  const combinationId = await startable();
  return api("POST", "/runtime/cases", { "x-staff-session": f.token }, { combinationId, reference: `${ref}-${run}`, clientActor: "user-Q", principal: { displayName: `Sample Client ${ref}` } });
};
const casesOf = (f: Firm) => Number(sql(`select count(*) from runtime_case where firm_id = '${f.id}'`));
const realCases = (f: Firm) => Number(sql(`select count(*) from runtime_case c join workspace w on w.id = c.workspace_id where c.firm_id = '${f.id}' and w.key = 'real'`));
const firmLeft = (f: Firm) => Number(sql(`select count(*) from platform_firm where id = '${f.id}'`));
const sampleCases = () => Number(sql(`select count(*) from runtime_case c join platform_firm f on f.id = c.firm_id where f.key like 'sample-%'`));
/** Review r1 Important 1: the Sample chains of deleted workspaces are gone (a reset removes whole Sample chains). */
const strandedSample = () => Number(sql(`select count(*) from audit_event a where a.chain_key like 'sample:%' and not exists (select 1 from workspace w where w.id = a.workspace_id)`));
/** The firm's own hash chain is whole: seq 1..n with no gap, each line's prev_hash the entry_hash before it. */
const chainWhole = (f: Firm) => sql(`select (select count(*) = coalesce(max(seq), 0) from audit_event where chain_key = '${f.id}') and not exists (select 1 from audit_event a join audit_event b on b.chain_key = a.chain_key and b.seq = a.seq - 1 where a.chain_key = '${f.id}' and a.prev_hash <> b.entry_hash)`) === "t";
const resetLines = (f: Firm) => Number(sql(`select count(*) from audit_event where firm_id = '${f.id}' and action = 'platform.bypass' and detail->>'use' = 'platform.demo.reset'`));

const A = await signUp("a");
ok("setup: a firm is made by the public sign-up", !!A.key && !!A.id && !!A.token, A.key);
if (!A.id) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }
// The firm's plan seats are not needed: only its Owner opens cases.

const RESETS: { name: string; go: () => Promise<Res> }[] = [
  { name: "Demo › Reset", go: () => api("POST", "/demo/reset", AUTHOR, { confirm: "RESET" }) },
  { name: "Demo › Load the finished story", go: () => api("POST", "/demo/checkpoints/finished-story", AUTHOR, { confirm: "RESET" }) },
  { name: "Demo › Reset to the six", go: () => api("POST", "/demo/reset-to-six", AUTHOR, { confirm: "RESET" }) },
];

if (MODE === "real") {
  // Off the demo workspace: every demo reset refuses (409) and the sign-up firm's case stays (CS-W3's refusal holds).
  // The case is opened while the copy runs the demo (Visitor visa's setup uses the demo loader), then that workspace is
  // renamed "real" and the copy restarted with STUDIO_WORKSPACE_KEY=real (same database): a workspace that is not the demo
  // and holds a sign-up firm's case on a released combination.
  const c = await openCase(A, "QA1077-R1");
  ok("setup real: the sign-up firm's Owner opens a case (201)", c.status === 201, c.body);
  // The key 'demo' is guarded by a trigger (the audit trail's delete rule reads it): on this test copy only, the rename
  // runs with triggers off (session_replication_role = replica), as a restore of a real workspace would arrive.
  rawSql(`set session_replication_role = replica; update workspace set key = 'real' where key = 'demo'`);
  const name = DB.replace(/^xr_studio_/, "");
  execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), name, String(PORT), "restart", "--ttl", "30", "PLATFORM_IDENTITY=local", "AI_LIVE=off", "STUDIO_WORKSPACE_KEY=real"], { stdio: ["ignore", "ignore", "inherit"], timeout: 300_000 });
  const inbox = await api("GET", "/demo/platform-inbox?address=x%40example.com", {});
  ok("setup real: the copy now runs a workspace that is not the demo (the demo-only inbox refuses)", inbox.status === 404 || inbox.status === 409, inbox.status);
  for (const r of RESETS) {
    const before = realCases(A), res = await r.go();
    ok(`real: ${r.name} refuses off the demo workspace (409) and the sign-up firm's ${before} case(s) there stay`, res.status === 409 && before > 0 && realCases(A) === before, { status: res.status, body: res.body, before, after: realCases(A) });
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

// demo 1. CS-W3 part 3's guard holds on the demo: a firm not made by sign-up (here a second sign-up firm whose
// "firm.created" line is set aside, as a restored or copied firm has none) still makes the reset refuse, nothing deleted.
const c1 = await openCase(A, "QA1077-A1");
ok("setup 1: the sign-up firm's Owner opens a case (201)", c1.status === 201, c1.body);
const B = await signUp("b");
const cB = B.id ? await openCase(B, "QA1077-B1") : { status: 0, body: "no firm" };
ok("setup 1: a second firm (made by sign-up) opens a case (201)", cB.status === 201, cB.body);
const hide = `set session_replication_role = replica; create table qa1077_hidden as select * from audit_event where firm_id = '${B.id}' and action = 'firm.created'; delete from audit_event where firm_id = '${B.id}' and action = 'firm.created'`;
rawSql(hide);
const s1 = sampleCases(), a1 = casesOf(A), b1 = casesOf(B);
const refused = await RESETS[0].go();
ok("1: with a case of a firm that is neither a Sample firm nor made by sign-up, Demo › Reset still refuses (409), naming it",
  refused.status === 409 && /not a Sample firm and was not made by the public sign-up/.test(JSON.stringify(refused.body)), refused);
ok("1: ... and deletes nothing (the Sample firms', the sign-up firm's and the other firm's cases all stay)", sampleCases() === s1 && casesOf(A) === a1 && casesOf(B) === b1 && a1 > 0 && b1 > 0, { s1, a1, b1, s: sampleCases(), a: casesOf(A), b: casesOf(B) });
rawSql(`set session_replication_role = replica; insert into audit_event select * from qa1077_hidden; drop table qa1077_hidden`);

// demo 2-4. each of the three resets with the sign-up firms' cases in the workspace
for (const [i, r] of RESETS.entries()) {
  if (i > 0) { const c = await openCase(A, `QA1077-A${i + 1}`); ok(`setup ${i + 2}: the sign-up firm's Owner opens a case again (201)`, c.status === 201, c.body); }
  const held = casesOf(A), lines = resetLines(A);
  let res = await r.go();
  if (res.status === 202) {   // the finished story runs in the background: its state says when it is done
    for (let t = 0; t < 600; t++) { await wait(1000); const st = (await api("GET", "/demo/status", AUTHOR)).body?.story; if (st?.state !== "running") { res = { status: st?.state === "done" ? 200 : 500, body: st }; break; } }
  }
  ok(`${i + 2}: ${r.name} with the sign-up firm's ${held} case(s) in the demo workspace answers 2xx`, held > 0 && res.status < 300, { held, status: res.status, body: JSON.stringify(res.body?.error ?? res.body?.detail ?? res.body).slice(0, 300) });
  ok(`${i + 2}: ... and removes the sign-up firms' cases (none left); the platform firm stays, so its people can open cases again`, casesOf(A) === 0 && casesOf(B) === 0 && firmLeft(A) === 1, { a: casesOf(A), b: casesOf(B), firm: firmLeft(A) });
  ok(`${i + 2}: ... with one platform.demo.reset line on the sign-up firm's own trail`, resetLines(A) === lines + 1, { before: lines, after: resetLines(A) });
  ok(`${i + 2}: ... and the Sample lines of the emptied workspace go with it (no Sample chain left without its workspace)`, strandedSample() === 0, strandedSample());
  ok(`${i + 2}: ... while each sign-up firm's own audit chain stays whole (kept, no gap, every link)`, chainWhole(A) && chainWhole(B), { a: chainWhole(A), b: chainWhole(B) });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
