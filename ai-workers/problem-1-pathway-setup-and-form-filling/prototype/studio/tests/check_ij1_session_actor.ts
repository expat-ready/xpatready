// IJ-1 (P-841; design/front-door-concept-2026-11-25.md §5, the identity join, part 1; R1.3; QA-622 GJ9 and GJ13): case
// work takes the person from the signed-in staff session, with duties from permission keys, so the case routes that
// read `x-actor` keep their shape. The session travels on /api/runtime/* as x-staff-session (QA-896); the case door
// (features/case-firm-door.ts sessionPerson) reads it once and core.ts actorOf gives that staff member to every case
// route. Each rule has a pass and a fail.
//   1. without a server: duties from keys; actorOf in a request with a signed-in person, and without; the door's decisions.
//   2. the isolated copy, through the API (local sign-in stand-in):
//      a. an Owner token reads the case as that staff member (200), and a case it opens is written as them, not as the
//         x-actor header's person;
//      b. a token plus `x-actor: user-A` (a configuration person, no case duty) is still that staff member (200), while
//         `x-actor: user-A` alone is refused (403) as before;
//      c. an invited user with no `actor_id` (Case officer) gets the case pages their keys allow: the list and the case
//         (200), as their staff id; an invited Billing and finance person (agent/case:show, no agent/case:edit) reads
//         the case (200) and is refused a write (403, nothing written);
//      d. another firm's session on the case: 404; a session that is not valid reads as none (the simulated person's
//         door, Known gap Q2 until IJ-3).
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_ij1 4591 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ij1_session_actor.ts 4591 xr_studio_rt_ij1
// By hand: start with --ttl 60, run tsx with --tsconfig studio/api/tsconfig.json, then isolated.sh rt_ij1 4591 stop.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import { actorOf, markSignedIn, forgetSignedIn } from "../api/src/core.ts";
import { passDoor, type DoorLookups } from "../api/src/features/case-firm-door.ts";
import { currentFirm, inRequest, setRequestPerson } from "../api/src/platform/firm-scope.ts";
import { forRequest, staffActorOf } from "../api/src/platform/identity/session/case-person.ts";

const [PORT, DB] = process.argv.slice(2);
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const statusOf = (f: () => unknown) => { try { f(); return 0; } catch (e) { return e instanceof HttpException ? e.getStatus() : -1; } };

// ------------------------------------------------------------------------------- 1. without a server
async function decisions() {
  const [A, B] = [u(101), u(102)];
  const ownerKeys = ["agent/case:edit", "agent/case:view.all", "agent/case:form-approve", "agent/case:review-approve", "agent/retainer:countersign", "agent/staff:manage"];
  const owner = staffActorOf({ staffId: u(1), firmId: A, firmKey: "sample-firm", roles: ["OWNER"], keys: ownerKeys }, { displayName: "Sample Owner", actorId: "user-R" });
  const invited = staffActorOf({ staffId: u(2).toUpperCase(), firmId: A, firmKey: "sample-firm", roles: ["CASE_OFFICER"], keys: ["agent/case:edit", "agent/case:view.all"] }, { displayName: "Invited officer", actorId: null });
  const billing = staffActorOf({ staffId: u(3), firmId: A, firmKey: "sample-firm", roles: ["BILLING_FINANCE"], keys: ["agent/case:view.all"] }, { displayName: "Billing person", actorId: null });
  ok("IJ-1 pass (keys): the Owner's duties come from their keys: case, represent and firm_admin; id is their actor id", owner.id === "user-R" && ["case", "represent", "firm_admin"].every((d) => owner.duties.includes(d)) && owner.area === "runtime", owner);
  ok("IJ-1 pass (keys): an invited Case officer with no actor id is their staff id (lower case), with the case duty only", invited.id === u(2) && invited.duties.join() === "case", invited);
  ok("IJ-1 fail (keys): a person without agent/case:edit holds no case duty (no header can add one)", billing.duties.length === 0, billing.duties);
  const shower = staffActorOf({ staffId: u(4), firmId: A, firmKey: "sample-firm", roles: ["READ_ONLY"], keys: ["agent/case:show", "agent/case:view.all"] }, { displayName: "Read only person", actorId: null });
  ok("IJ-1 pass (read, CI #6409 parts 4 and 8): with agent/case:show, a read (GET, HEAD) carries the case duty", forRequest(shower, "GET").duties.includes("case") && forRequest(shower, "head").duties.includes("case"));
  ok("IJ-1 fail (read): a write (POST, PUT, PATCH, DELETE) keeps the key duties (none); without agent/case:show a read adds none", ["POST", "PUT", "PATCH", "DELETE"].every((m) => !forRequest(shower, m).duties.includes("case")) && !forRequest(billing, "GET").duties.includes("case") && shower.duties.length === 0);

  const req = (path: string, headers: Record<string, string>, method = "GET") => ({ method, path, url: path, headers });
  const signed = req("/api/runtime/cases", { "x-actor": "signed-in:m1" });
  setRequestPerson(signed, { actor: owner, marker: "signed-in:m1" });
  const inside = inRequest(signed, () => { try { return actorOf("signed-in:m1"); } catch { return null; } });
  ok("IJ-1 pass (actorOf): in a request with a signed-in person, the request's own header gives that staff member", inside?.id === "user-R" && inside?.persona === "staff", inside?.id);
  ok("IJ-1 fail (actorOf): in that request, another person named by id (a client login) is still that person, never the staff member", inRequest(signed, () => actorOf("user-P")).id === "user-P");
  ok("IJ-1 fail (actorOf): in that request, no header is still 401 (only the door's marker names the staff member)", inRequest(signed, () => statusOf(() => actorOf(undefined))) === 401);
  ok("IJ-1 fail (actorOf): with no signed-in person, the header decides as before (user-A is the configuration author)", inRequest(req("/api/runtime/cases", {}), () => actorOf("user-A")).id === "user-A");
  ok("IJ-1 fail (actorOf): with no signed-in person, no header is still 401", inRequest(req("/api/runtime/cases", {}), () => statusOf(() => actorOf(undefined))) === 401);

  // Breaker B1 / review I1: a route guard runs before the handler's scope, so the door's marker is also kept by the server.
  const mk = markSignedIn(owner);
  ok("IJ-1 pass (B1): outside any request scope (a route guard), the door's marker still gives that staff member", statusOf(() => actorOf(mk)) === 0 && actorOf(mk).id === "user-R");
  forgetSignedIn(mk);
  ok("IJ-1 fail (B1): a forgotten marker (its response closed) is an unknown name, 401", statusOf(() => actorOf(mk)) === 401);
  ok("IJ-1 fail (B1): a made-up marker is an unknown name, 401", statusOf(() => actorOf("signed-in:00000000-0000-4000-8000-000000000000")) === 401);

  const look = (o: Partial<DoorLookups> = {}): DoorLookups => ({
    ofActor: async (a) => (a.id === "user-O" ? A : a.id === "user-S" ? B : null),
    ofCase: async (id) => (id === u(11) ? A : id === u(12) ? B : null),
    ofClient: async () => null, ofLink: async () => null, ofLinkSession: async () => null,
    ofStaffSession: async (t) => (t === "session-A" ? A : null),
    personOfStaffSession: async (t) => (t === "session-A" ? owner : t === "session-I" ? invited : null),
    ...o,
  });
  const outcome = async (r: ReturnType<typeof req>, l = look()) => { try { await passDoor(r, l); return 0; } catch (e) { return e instanceof HttpException ? e.getStatus() : -1; } };
  const seen = (r: object) => inRequest(r, () => { let who: string; try { who = actorOf((r as { headers: Record<string, string> }).headers["x-actor"]).id; } catch { who = "refused"; } return { firm: currentFirm(), who }; });
  const aCase = `/api/runtime/cases/${u(11)}`, bCase = `/api/runtime/cases/${u(12)}`;
  const withA = req(aCase, { "x-actor": "user-A", "x-staff-session": "session-A" });
  const r1 = await outcome(withA), s1 = seen(withA);
  ok("IJ-1 pass (door): A's Owner session plus x-actor user-A on A's case runs as the Owner, in firm A", r1 === 0 && s1.firm === A && s1.who === "user-R", { r1, s1 });
  const onB = await outcome(req(bCase, { "x-actor": "user-S", "x-staff-session": "session-A" }));
  ok("IJ-1 fail (door): A's session on B's case is 404, whoever x-actor names", onB === 404, onB);
  const inv = req("/api/runtime/cases", { "x-staff-session": "session-I" });
  const r3 = await outcome(inv), s3 = seen(inv);
  ok("IJ-1 pass (door): an invited person with no actor id and no x-actor runs as their staff id in their firm", r3 === 0 && s3.firm === A && s3.who === u(2), { r3, s3 });
  const madeUp = req(aCase, { "x-staff-session": "made-up" });
  ok("IJ-1 fail (door): a session that is not valid and no known person: a read is 401 (ConfigReadGuard's check, asked here)", (await outcome(madeUp)) === 401);
  const madeUpPerson = req(aCase, { "x-actor": "user-O", "x-staff-session": "made-up" });
  const r5 = await outcome(madeUpPerson);
  ok("IJ-1 pass (door): a session that is not valid with a simulated person reads as none (Q2 until IJ-3)", r5 === 0 && seen(madeUpPerson).who === "user-O" && seen(madeUpPerson).firm === A, r5);
  const link = req("/api/link/session", { "x-staff-session": "session-A" });
  ok("IJ-1 pass (door): a link route never takes the staff session as its person", (await outcome(link)) === 0 && inRequest(link, () => statusOf(() => actorOf(undefined))) === 401);
}

// ------------------------------------------------------------------------------- 2. the isolated copy, through the API
async function throughApi() {
  const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
  const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
  const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
  type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
  const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const signIn = async (firmKey: string, who: { actorId?: string; email?: string }) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, ...who, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const tR = await signIn("sample-firm", { actorId: "user-R" }), tS = await signIn("sample-solo", { actorId: "user-S" });
  ok("setup: the Sample firm's Owner and the solo firm's Owner sign in (local stand-in)", !!tR && !!tS);
  const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
  ok("setup: Visitor visa releasable on this copy", !!vv);
  const run = Date.now().toString(36);

  // a. an Owner token: opens and reads a case as that staff member, not as the header's person
  const opened = await api("POST", "/runtime/cases", { "x-actor": "user-O", "x-staff-session": tR }, { combinationId: vv?.combination_id, reference: `IJ1-A-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client IJ1" } });
  const cA = opened.body?.id as string;
  ok("IJ-1 pass (a): the Owner's session opens a case in the Sample firm (201)", opened.status === 201 && !!cA, opened);
  const by = cA ? sql(`select string_agg(distinct actor, ',') from audit_event where case_id = '${cA}'`) : "";
  ok("IJ-1 pass (a): the opening is written as the Owner (user-R), never as the header's user-O", by.split(",").includes("user-R") && !by.split(",").includes("user-O"), by);
  const read = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": tR });
  ok("IJ-1 pass (a): an Owner token reads the case (200)", read.status === 200 && JSON.stringify(read.body).includes(`IJ1-A-${run}`), read.status);

  // b. a token plus x-actor user-A is still that staff member
  const withA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-A", "x-staff-session": tR });
  ok("IJ-1 pass (b): the Owner's token plus x-actor user-A reads the case as the Owner (200)", withA.status === 200 && JSON.stringify(withA.body).includes(`IJ1-A-${run}`), withA.status);
  const listA = await api("GET", "/runtime/cases", { "x-actor": "user-A", "x-staff-session": tR });
  ok("IJ-1 pass (b): the Owner's token plus x-actor user-A lists the firm's cases (200, the new case in it)", listA.status === 200 && JSON.stringify(listA.body).includes(cA), listA.status);
  const aloneA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-A" });
  ok("IJ-1 fail (b): x-actor user-A alone is refused (403: a configuration person, no case duty), as before", aloneA.status === 403, aloneA.status);

  // c. invited users with no actor id: a Case officer (the pages their keys allow) and Billing and finance (no case:edit)
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${firm}' and s.status <> 'ENDED' limit 1`).split("|");
  if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 2} where id = '${plan[0]}'`);   // lent; given back below
  const invited: string[] = [];
  try {
    const join1 = async (email: string, role: string) => {
      const inv = await api("POST", "/platform/staff/invitations", { authorization: `Bearer ${tR}` }, { email, roles: [role] });
      let token = "";
      for (let i = 0; i < 100 && !token && inv.status < 300; i++) {
        const r = await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(email)}`);
        const mails = r.status === 200 ? ((await r.json()) as { messages: { body: string }[] }).messages : [];
        token = /\/invitation#t=([A-Za-z0-9_-]{43})/.exec(mails.map((m) => m.body).join("\n"))?.[1] ?? "";
        if (!token) await new Promise((r) => setTimeout(r, 200));
      }
      const acc = token ? await api("POST", `/public/invitations/${token}/accept`, {}) : { status: 0, body: null };
      const id = sql(`select coalesce((select id::text || '|' || coalesce(actor_id, '') from platform_staff where email = '${email}'), '')`);
      if (id) invited.push(id.split("|")[0]);
      return { inv: inv.status, acc: acc.status, id: id.split("|")[0], actorId: id.split("|")[1] ?? "" };
    };
    const off = await join1(`ij1-officer-${run}@sample-firm.example.com`, "CASE_OFFICER");
    ok("setup (c): an invited Case officer joins the Sample firm, with no actor id", !!off.id && off.actorId === "", off);
    const tO = await signIn("sample-firm", { email: `ij1-officer-${run}@sample-firm.example.com` });
    const oList = await api("GET", "/runtime/cases", { "x-staff-session": tO });
    ok("IJ-1 pass (c): the invited Case officer's token lists the firm's cases (200, the new case in it), with no x-actor", oList.status === 200 && JSON.stringify(oList.body).includes(cA), oList.status);
    const oCase = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": tO });
    ok("IJ-1 pass (c): the invited Case officer reads the case (200)", oCase.status === 200, oCase.status);
    const oOpen = await api("POST", "/runtime/cases", { "x-staff-session": tO }, { combinationId: vv?.combination_id, reference: `IJ1-O-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client IJ1 O" } });
    const oBy = oOpen.body?.id ? sql(`select string_agg(distinct actor, ',') from audit_event where case_id = '${oOpen.body.id}'`) : "";
    ok("IJ-1 pass (c): a case the invited Case officer opens is written as their staff id (staff:<id> on the trail)", oOpen.status === 201 && oBy.split(",").includes(`staff:${off.id}`), { s: oOpen.status, oBy, b: oOpen.body });
    const oFirm = await api("GET", "/runtime/firm", { "x-staff-session": tO });
    ok("IJ-1 pass (c, breaker M1): the invited Case officer's \"Open a case\" firm read answers 200 as themselves (no 500)", oFirm.status === 200 && oFirm.body?.you?.id === off.id, { s: oFirm.status, you: oFirm.body?.you });
    // Breaker B1 / review I1: an upload route's own guard (CaseActorGuard) takes the session's person: no file is a 4xx
    // in words about the file, never 401 "Who is this?".
    const up = await fetch(`${BASE}/api/runtime/cases/${cA}/documents`, { method: "POST", headers: { "x-actor": "user-O", "x-staff-session": tO } });
    ok("IJ-1 pass (B1): an upload route with the session passes its guard (not 401)", up.status !== 401 && up.status < 500, up.status);
    const upNone = await fetch(`${BASE}/api/runtime/cases/${cA}/documents`, { method: "POST", headers: { "x-actor": "signed-in:00000000-0000-4000-8000-000000000000" } });
    ok("IJ-1 fail (B1): a made-up marker as x-actor on an upload route is 401", upNone.status === 401, upNone.status);
    // Breaker M2 / review nit: with view.all taken from Case officer, the invited officer sees only their own cases.
    sql(`delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/case:view.all'`);
    try {
      const own = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": tO });
      ok("IJ-1 fail (view.own): a Case officer without view.all cannot read a case they are not on (404)", own.status === 404, own.status);
      const ref = `IJ1-OWN-${run}`;
      const opened2 = await api("POST", "/runtime/cases", { "x-staff-session": tO }, { combinationId: vv?.combination_id, reference: ref, clientActor: "user-P", principal: { displayName: "Sample Client IJ1 own" } });
      ok("IJ-1 fail (breaker M2): opening a case they would not see is refused (403) and writes nothing", opened2.status === 403 && sql(`select count(*) from runtime_case where reference = '${ref}'`) === "0", { s: opened2.status, b: opened2.body });
      const listOwn = await api("GET", "/runtime/cases", { "x-staff-session": tO });
      ok("IJ-1 pass (view.own): their case list answers 200 without the case they are not on", listOwn.status === 200 && !JSON.stringify(listOwn.body).includes(cA), listOwn.status);
    } finally { sql(`insert into platform_role_permission (role, permission_key) values ('CASE_OFFICER', 'agent/case:view.all') on conflict do nothing`); }
    const bill = await join1(`ij1-billing-${run}@sample-firm.example.com`, "BILLING_FINANCE");
    ok("setup (c): an invited Billing and finance person joins, with no actor id", !!bill.id && bill.actorId === "", bill);
    const tB = await signIn("sample-firm", { email: `ij1-billing-${run}@sample-firm.example.com` });
    // CI #6409 parts 4 and 8: Billing and finance holds agent/case:show and view.all (the seed), not agent/case:edit, so it
    // reads the case pages (as Read only does) and writes nothing; the header's person adds no duty either way.
    const bCase = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-A", "x-staff-session": tB });
    ok("IJ-1 pass (c, read): Billing and finance (agent/case:show, no edit) reads the case (200), even with x-actor user-A", bCase.status === 200 && JSON.stringify(bCase.body).includes(cA), bCase.status);
    const bRef = `IJ1-B-${run}`;
    const bOpen = await api("POST", "/runtime/cases", { "x-actor": "user-R", "x-staff-session": tB }, { combinationId: vv?.combination_id, reference: bRef, clientActor: "user-P", principal: { displayName: "Sample Client IJ1 B" } });
    ok("IJ-1 fail (c, write): Billing and finance opening a case is refused (403), even with x-actor user-R, and writes nothing", bOpen.status === 403 && sql(`select count(*) from runtime_case where reference = '${bRef}'`) === "0", { s: bOpen.status, b: bOpen.body });
  } finally {
    for (const id of invited) await api("POST", `/platform/staff/${id}/deactivate`, { authorization: `Bearer ${await signIn("sample-firm", { actorId: "user-R" })}` }, { reason: "IJ-1 check clean-up" });
    if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
  }

  // d. another firm's session; a session that is not valid
  const cross = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": tS });
  const none = await api("GET", `/runtime/cases/${crypto.randomUUID()}`, { "x-actor": "user-O", "x-staff-session": tS });
  ok("IJ-1 fail (d): the solo firm's session on the Sample firm's case is 404, the same answer as a made-up id", cross.status === 404 && JSON.stringify(cross.body) === JSON.stringify(none.body), { cross: cross.body, none: none.body });
  const madeUp = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": "not-a-session" });
  ok("IJ-1 fail (d): a session that is not valid and no person is 401", madeUp.status === 401, madeUp.status);
  const madeUpO = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": "not-a-session" });
  ok("IJ-1 pass (d): a session that is not valid with a simulated person reads as none (Q2 on a local copy, until IJ-3)", madeUpO.status === 200, madeUpO.status);
}

await decisions();
// CI #6409 parts (3): the case rule module (case-access.ts) never loads core.ts, so a module that imports it (the money
// reads) leaves core.ts's DATABASE_URL to be read when core.ts itself loads (check_fo7q_parties.ts sets its own after).
{
  const SRC = join(import.meta.dirname, "..", "api", "src"), LATER = "postgresql://ij1-probe@127.0.0.1:1/later";
  const dir = mkdtempSync(join(tmpdir(), "ij1-probe-")), file = join(dir, "probe.mts");
  writeFileSync(file, `delete process.env.DATABASE_URL; await import(process.argv[2]); process.env.DATABASE_URL = ${JSON.stringify(LATER)}; console.log((await import(process.argv[3])).DATABASE_URL);\n`);
  const probe = (first: string) => execFileSync(join(import.meta.dirname, "..", "node_modules", ".bin", "tsx"), ["--tsconfig", join(SRC, "..", "tsconfig.json"), file, join(SRC, first), join(SRC, "core.ts")], { encoding: "utf8" }).trim().split("\n").pop();
  try {
    ok("CI-6409 pass: importing case-access.ts first, core.ts still reads the database address set after it", probe("case-access.ts") === LATER);
    ok("CI-6409 fail: importing core.ts first fixes its address then (so the line above would catch a value import of core.ts)", probe("core.ts") !== LATER);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
