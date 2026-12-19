// qa after-merge #6464 (IJ-2, R1.3; P-841), asked by Lead 3 (11 Dec 23:3x IST). On an isolated copy (never :4400),
// PLATFORM_IDENTITY=local, live AI off, US$0. What #6464's own check does not walk, each with a pass and a fail:
//   p1. a firm made by sign-up invites a Case officer through the invitation (not an SQL row): on "Open a case" they are
//       offered as an officer, not as a representative; with their own session they open a case and are on its team;
//   p2. an invited Read only person of that firm is offered for nothing and cannot open a case (403);
//   p3. another firm's person (the Sample firm's user-R) named as the new firm's representative is refused (400), nothing written;
//   p4. the new firm's first case number starts its own counter (numbers are unique per firm: cases.prisma @@unique);
//   p5. (QA-1077) on a demo workspace, a case opened by a firm made by sign-up does not stop Demo › Reset: before #6521 the
//       reset refused 409 "a firm that is not a Sample firm"; now it clears that firm's cases and keeps the firm (Lead 4, #6521).
//   zsh studio/tools/isolated.sh qa_ij2 4475 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && \
//     npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6464_ij2_after_merge.ts 4475 xr_studio_qa_ij2
import { createHash, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { client } from "../runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4475), DB = process.argv[3] ?? "xr_studio_qa_ij2";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 500)}`); } };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const signIn = async (firmKey: string, who: { actorId?: string; email?: string }) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, ...who, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
const run = Date.now().toString(36);

// setup: Visitor visa releasable; a firm made by sign-up (the public door, code from the demo inbox); the Owner's licence
const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
let vv = await openable();
if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
ok("setup: Visitor visa releasable on this copy", !!vv);
const email = `owner.qa6464.${run}@example.com`;
const pub = await api("GET", "/public/plans", {}); await wait(3300);
await api("POST", "/public/signup", {}, { email, password: "Correct-horse-9!", firmName: `Sample QA6464 Firm ${run}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
let mail: { subject: string; body: string } | undefined;
for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await api("GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`, {})).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your Expat Ready verification code"); }
const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
const made = m ? await api("POST", "/public/signup/verify", {}, { token: m[1], code: m[2] }) : { status: 0, body: {} };
const key: string = made.body?.firmKey ?? "";
ok("setup: a firm is made by sign-up", !!key, made);
if (!key) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }
const tN = await signIn(key, { email });
const ownerId = String((await api("GET", "/platform/me", { authorization: `Bearer ${tN}` })).body?.staffId ?? "").toLowerCase();
const lic = await api("PUT", `/platform/staff/${ownerId}/credential`, { authorization: `Bearer ${tN}` }, { representativeType: "College member (CICC)", licensingBody: "CICC", licenceNumber: "R710001" });
ok("setup: the Owner saves their licence record (Sample)", lic.status < 300, lic);
const firmId = sql(`select id from platform_firm where key = '${key}'`);
const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${firmId}' and s.status <> 'ENDED' limit 1`).split("|");
if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 5} where id = '${plan[0]}'`);   // lent; given back below
const invite = async (who: string, role: string) => {
  const inv = await api("POST", "/platform/staff/invitations", { authorization: `Bearer ${tN}` }, { email: who, roles: [role] });
  if (!inv.body?.id) return { status: inv.status, id: "", body: inv.body };
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  const acc = await api("POST", `/public/invitations/${known}/accept`, {});
  return { status: acc.status, id: sql(`select coalesce((select lower(id::text) from platform_staff where email = '${who}'), '')`), body: acc.body };
};
const open = (h: Record<string, string>, ref: string, extra: Record<string, unknown> = {}) => api("POST", "/runtime/cases", h, { combinationId: vv?.combination_id, reference: ref, clientActor: "user-Q", principal: { displayName: `Sample Client ${ref}` }, ...extra });

try {
  // p4 first: the new firm's first case number
  const first = await open({ "x-staff-session": tN }, `QA6464-N1-${run}`);
  ok("p4 pass: the Owner of a firm made by sign-up opens its first case (201)", first.status === 201, first.body);
  const num = sql(`select coalesce((select case_number from runtime_case where reference = 'QA6464-N1-${run}'), '')`);
  ok("p4 pass: its first case number starts the firm's own counter (ends in 00001)", /-0*1$/.test(num), num);

  // p1. an invited Case officer
  const off = await invite(`officer.qa6464.${run}@example.com`, "CASE_OFFICER");
  ok("setup p1: an invited Case officer accepts (2xx) and has a staff row", off.status < 300 && !!off.id, off);
  const firm = await api("GET", "/runtime/firm", { "x-staff-session": tN });
  const offRow = (firm.body?.users ?? []).find((u: { id: string }) => u.id === off.id);
  ok("p1 pass: on \"Open a case\" the invited Case officer is offered as an officer", !!offRow && offRow.may_be_officer === true, offRow ?? firm.body);
  ok("p1 fail: ... and not as a representative (no licence, no represent duty)", !!offRow && offRow.may_represent === false, offRow);
  const tO = await signIn(key, { email: `officer.qa6464.${run}@example.com` });
  const byOff = await open({ "x-staff-session": tO }, `QA6464-O1-${run}`, { representative: ownerId, caseOfficers: [off.id] });
  ok("p1 pass: with their own session the invited Case officer opens a case (201); they are its officer and the Owner its representative",
    byOff.status === 201 && byOff.body?.team?.representative?.id === ownerId && (byOff.body?.team?.officers ?? []).some((o: { id: string }) => o.id === off.id), byOff.body?.team ?? byOff.body);
  const asRepOff = await open({ "x-staff-session": tN }, `QA6464-O2-${run}`, { representative: off.id });
  ok("p1 fail: the Case officer named as representative of record is refused (400), nothing written",
    asRepOff.status === 400 && sql(`select count(*) from runtime_case where reference = 'QA6464-O2-${run}'`) === "0", asRepOff);

  // p2. an invited Read only person
  const ro = await invite(`readonly.qa6464.${run}@example.com`, "READ_ONLY");
  ok("setup p2: an invited Read only person accepts", ro.status < 300 && !!ro.id, ro);
  const firm2 = await api("GET", "/runtime/firm", { "x-staff-session": tN });
  const roRow = (firm2.body?.users ?? []).find((u: { id: string }) => u.id === ro.id);
  ok("p2 fail: Read only is offered for nothing on \"Open a case\" (neither officer nor representative)", !roRow || (roRow.may_be_officer === false && roRow.may_represent === false), roRow);
  const tRo = await signIn(key, { email: `readonly.qa6464.${run}@example.com` });
  const byRo = await open({ "x-staff-session": tRo }, `QA6464-R1-${run}`);
  ok("p2 fail: Read only opening a case is refused (403), nothing written", byRo.status === 403 && sql(`select count(*) from runtime_case where reference = 'QA6464-R1-${run}'`) === "0", byRo);
  const asOffRo = await open({ "x-staff-session": tN }, `QA6464-R2-${run}`, { caseOfficers: [ro.id] });
  ok("p2 fail: Read only named as a case officer is refused (400), nothing written", asOffRo.status === 400 && sql(`select count(*) from runtime_case where reference = 'QA6464-R2-${run}'`) === "0", asOffRo);

  // p3. another firm's person
  const cross = await open({ "x-staff-session": tN }, `QA6464-X1-${run}`, { representative: "user-R" });
  ok("p3 fail: the Sample firm's user-R named as the new firm's representative is refused (400), nothing written",
    cross.status === 400 && sql(`select count(*) from runtime_case where reference = 'QA6464-X1-${run}'`) === "0", cross);
  const crossOff = await open({ "x-staff-session": tN }, `QA6464-X2-${run}`, { caseOfficers: ["user-O"] });
  ok("p3 fail: the Sample firm's user-O named as the new firm's case officer is refused (400), nothing written",
    crossOff.status === 400 && sql(`select count(*) from runtime_case where reference = 'QA6464-X2-${run}'`) === "0", crossOff);
} finally { if (plan[0]) sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`); }

// p5 (QA-1077). Demo › Reset on this demo copy, with the sign-up firm's cases in it. Last: it empties the copy when it passes.
const ws = sql(`select coalesce((select key from workspace limit 1), '')`);
const held = sql(`select count(*) from runtime_case where firm_key = '${key}'`);
ok("setup p5: the sign-up firm holds at least one case before the reset (so p5 tests the bug)", Number(held) > 0, held);
const reset = await api("POST", "/demo/reset", { "x-actor": "user-A" }, { confirm: "RESET" });
const left = sql(`select count(*) from runtime_case where firm_key = '${key}'`);
const firmLeft = sql(`select count(*) from platform_firm where key = '${key}'`);
console.log(`NOTE  p5: workspace ${ws || "(none read)"}; Demo › Reset answered ${reset.status}: ${JSON.stringify(reset.body?.detail ?? reset.body).slice(0, 300)}; the sign-up firm's cases left: ${left}; the firm left: ${firmLeft}`);
// Lead 4 on #6521 (12 Dec 08:3x IST) superseded Lead 3's "remove the firm too": the reset clears the sign-up firm's cases
// and keeps its platform firm (insert-only terms and audit rows point at it), so its people can open cases again.
ok("p5 pass (QA-1077): a case opened by a firm made by sign-up does not stop Demo › Reset on a demo workspace (2xx); the reset removes that firm's cases and keeps the firm (Lead 4 on #6521)",
  reset.status < 300 && left === "0" && firmLeft === "1", { status: reset.status, left, firmLeft, detail: reset.body?.detail ?? reset.body });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
