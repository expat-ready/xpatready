// qa after-merge #6409 (IJ-1, R1.3; QA-622), asked by Lead 98 (11 Dec 10:3x IST). On an isolated copy (never :4400),
// PLATFORM_IDENTITY=local, live AI off, US$0. Each rule with a pass and a fail:
//   a. an Owner's staff session reads a case as that staff member; adding x-actor: user-A changes nothing (same body,
//      and a write with another x-actor is still written as the Owner);
//   b. a Read only staff member reads case pages (list, case) and cannot write (403, nothing written), even with x-actor
//      naming the Owner;
//   c. another firm's case is 404, the same answer as a made-up id (both directions);
//   d. a deactivated staff member, walked like a person in a browser: signed in on the sign-in page, opens a case;
//      the Owner deactivates them; they reload the case and try to work it. Also the door with the off-local setting
//      (staging, production), where a session that is not valid is refused before any case is read.
//   zsh studio/tools/isolated.sh qa_ij1 4473 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && \
//     npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6409_ij1_after_merge.ts 4473 xr_studio_qa_ij1
import "reflect-metadata";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import { chromium } from "playwright";
import { staffSessionRequired, type DoorLookups } from "../../api/src/features/case-firm-door.ts";
import { client } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4473), DB = process.argv[3] ?? "xr_studio_qa_ij1";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 500)}`); } };
const note = (label: string, info: unknown) => console.log(`NOTE  ${label}  ${String(JSON.stringify(info ?? null)).slice(0, 500)}`);
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const signIn = async (firmKey: string, who: { actorId?: string; email?: string }) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, ...who, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
const totp = (secret: Buffer, at: number) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at)); const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0"); };
const unbase32 = (s: string) => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = []; for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const step = () => Math.floor(Date.now() / 30_000);
const run = Date.now().toString(36);

const tR = await signIn("sample-firm", { actorId: "user-R" }), tS = await signIn("sample-solo", { actorId: "user-S" });
const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
let vv = await openable();
if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
ok("setup: Visitor visa releasable on this copy", !!vv);
const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${firm}' and s.status <> 'ENDED' limit 1`).split("|");
if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 5} where id = '${plan[0]}'`);   // lent; given back below
const invited: string[] = [];
const join1 = async (email: string, role: string) => {   // invitation, known token, accept (the hand-off sets the Sample password)
  const inv = await api("POST", "/platform/staff/invitations", { authorization: `Bearer ${tR}` }, { email, roles: [role] });
  if (!inv.body?.id) throw new Error(`invitation refused: ${JSON.stringify(inv.body)}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  const acc = await api("POST", `/public/invitations/${known}/accept`, {});
  const id = sql(`select coalesce((select id::text from platform_staff where email = '${email}'), '')`);
  if (id) invited.push(id);
  return { acc: acc.status, id };
};

try {
  // ---------------------------------------------------------------- a. Owner session; x-actor user-A changes nothing
  const opened = await api("POST", "/runtime/cases", { "x-actor": "user-O", "x-staff-session": tR }, { combinationId: vv?.combination_id, reference: `QA6409-A-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client QA6409" } });
  const cA = opened.body?.id as string;
  ok("a pass: the Owner's session opens a case (201)", opened.status === 201 && !!cA, opened.status);
  const by = cA ? sql(`select string_agg(distinct actor, ',') from audit_event where case_id = '${cA}'`) : "";
  ok("a pass: the opening is written as the Owner (user-R), never as the header's user-O", by.split(",").includes("user-R") && !by.split(",").includes("user-O"), by);
  const plain = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": tR });
  const withA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-A", "x-staff-session": tR });
  ok("a pass: the Owner's session reads the case (200)", plain.status === 200 && JSON.stringify(plain.body).includes(`QA6409-A-${run}`), plain.status);
  ok("a pass: adding x-actor user-A changes nothing (200, the same body as without it)", withA.status === 200 && JSON.stringify(withA.body) === JSON.stringify(plain.body), withA.status);
  const me = await api("GET", "/runtime/firm", { "x-actor": "user-A", "x-staff-session": tR });
  ok("a pass: with x-actor user-A, the case side's 'you' is still the Owner", me.status === 200 && JSON.stringify(me.body?.you ?? {}).includes("user-R") , me.body?.you);
  const aloneA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-A" });
  ok("a fail: x-actor user-A alone (no session) is refused (403)", aloneA.status === 403, aloneA.status);

  // ---------------------------------------------------------------- b. Read only: reads, cannot write
  const ro = await join1(`qa6409-ro-${run}@sample-firm.example.com`, "READ_ONLY");
  ok("setup b: an invited Read only person joins the Sample firm", !!ro.id, ro);
  const tRO = await signIn("sample-firm", { email: `qa6409-ro-${run}@sample-firm.example.com` });
  const roList = await api("GET", "/runtime/cases", { "x-staff-session": tRO });
  ok("b pass: Read only lists the firm's cases (200, the new case in it)", roList.status === 200 && JSON.stringify(roList.body).includes(cA), roList.status);
  const roCase = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": tRO });
  ok("b pass: Read only reads the case page (200)", roCase.status === 200 && JSON.stringify(roCase.body).includes(cA), roCase.status);
  const roRef = `QA6409-RO-${run}`;
  const roOpen = await api("POST", "/runtime/cases", { "x-actor": "user-R", "x-staff-session": tRO }, { combinationId: vv?.combination_id, reference: roRef, clientActor: "user-P", principal: { displayName: "Sample Client RO" } });
  ok("b fail: Read only opening a case is refused (403), even with x-actor user-R, nothing written", roOpen.status === 403 && sql(`select count(*) from runtime_case where reference = '${roRef}'`) === "0", { s: roOpen.status, b: roOpen.body });
  const subject = String((plain.body?.people ?? plain.body?.case?.people ?? [])[0]?.subject ?? "principal");
  const before = sql(`select count(*) from audit_event where case_id = '${cA}'`);
  const roEdit = await api("PATCH", `/runtime/cases/${cA}/people/${subject}`, { "x-actor": "user-R", "x-staff-session": tRO }, { displayName: "Changed by Read only" });
  ok("b fail: Read only changing a person on the case is refused (403), with words, nothing written", roEdit.status === 403 && typeof roEdit.body?.detail === "string" && sql(`select count(*) from audit_event where case_id = '${cA}'`) === before, { s: roEdit.status, d: roEdit.body?.detail });
  const ownerEdit = await api("PATCH", `/runtime/cases/${cA}/people/${subject}`, { "x-staff-session": tR }, { displayName: "Sample Client QA6409" });
  note("b control: the same change by the Owner's session", { status: ownerEdit.status, detail: ownerEdit.body?.detail });

  // ---------------------------------------------------------------- c. another firm's case is 404
  const sCase = await api("POST", "/runtime/cases", { "x-actor": "user-S", "x-staff-session": tS }, { combinationId: vv?.combination_id, reference: `QA6409-S-${run}`, clientActor: "user-P", principal: { displayName: "Solo Client QA6409" } });
  const cS = sCase.body?.id as string;
  const made = await api("GET", `/runtime/cases/${crypto.randomUUID()}`, { "x-staff-session": tR });
  const rOnS = await api("GET", `/runtime/cases/${cS}`, { "x-staff-session": tR });
  const sOnA = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": tS });
  ok("c fail: the Sample firm's Owner on the solo firm's case is 404, the same body as a made-up id", !!cS && rOnS.status === 404 && JSON.stringify(rOnS.body) === JSON.stringify(made.body), { s: rOnS.status, cS: !!cS });
  ok("c fail: the solo firm's Owner on the Sample firm's case is 404", sOnA.status === 404, sOnA.status);
  const sOnAH = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-R", "x-staff-session": tS });
  ok("c fail: ... even with x-actor naming the Sample firm's Owner (404)", sOnAH.status === 404, sOnAH.status);
  const sList = await api("GET", "/runtime/cases", { "x-staff-session": tS });
  ok("c pass: the solo firm's list answers 200 with its own case and without the Sample firm's", sList.status === 200 && JSON.stringify(sList.body).includes(cS) && !JSON.stringify(sList.body).includes(cA), sList.status);

  // ---------------------------------------------------------------- d. deactivated, walked like a person
  const email = `qa6409-off-${run}@sample-firm.example.com`;
  const off = await join1(email, "CASE_OFFICER");
  ok("setup d: an invited Case officer joins", !!off.id, off);
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  const sent: { path: string; actor?: string; session: boolean; bearer?: boolean; status: number }[] = [];
  let token = "";
  p.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/runtime/")) { const h = r.request().headers(); if (h["x-staff-session"]) token = h["x-staff-session"]; sent.push({ path: `${r.request().method()} ${u.pathname}`, actor: h["x-actor"], session: !!h["x-staff-session"], bearer: /^Bearer /.test(h["authorization"] ?? ""), status: r.status() }); } });
  const calls = () => [...new Set(sent.map((s) => `${s.path.replace(/[0-9a-f-]{36}/g, ":id")} ${s.status} actor=${s.actor} session=${s.session}`))].slice(0, 14);
  const caseReads = () => sent.filter((s) => s.path.startsWith(`GET /api/runtime/cases/${cA}`));
  const caseRead = () => caseReads().find((s) => s.status === 200) ?? caseReads()[0];
  const shot = (n: string) => p.screenshot({ path: join(process.env.QA_SHOTS ?? "/tmp", n) }).catch(() => undefined);
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill("Sample-pass-01");
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  await p.locator("[data-code-field]").fill(totp(key, step())); await p.getByRole("button", { name: "Finish set-up" }).click();
  await p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 });
  // Like a person: the Cases link in the staff menu, then the case in the list.
  await p.getByRole("link", { name: /^Cases/ }).first().click();
  const ref = p.getByText(`QA6409-A-${run}`).first();
  await ref.waitFor({ timeout: 20_000 });
  await ref.click();
  await p.waitForURL(new RegExp(`/cases/${cA}`), { timeout: 20_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined);
  await shot("d1-officer-case.png");
  note("d: case calls after Cases → the case (clicks)", calls());
  const r1 = caseReads().find((s) => s.session && s.status === 200);
  ok("d pass: signed in on the sign-in page, then Cases → the case by clicks: the case is read with their session (200)", !!r1 && r1.session && r1.status === 200 && p.url().includes(cA), { r1, url: p.url() });
  const label1 = /as Configuration author/i.test((await p.locator("body").innerText().catch(() => "")));
  note("QA-1075 control: after clicks, the page names the simulated Configuration author (local copy)", label1);
  // QA-1075 (fix #6440): a reload, a typed case address and a new tab keep the staff session on case calls.
  for (const how of ["reload", "typed address", "new tab"] as const) {
    sent.length = 0;
    let q = p;
    if (how === "reload") await p.reload();
    else if (how === "typed address") await p.goto(`${BASE}/cases/${cA}`);
    else { q = await ctx.newPage(); q.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/runtime/")) { const h = r.request().headers(); sent.push({ path: `${r.request().method()} ${u.pathname}`, actor: h["x-actor"], session: !!h["x-staff-session"], bearer: /^Bearer /.test(h["authorization"] ?? ""), status: r.status() }); } }); await q.goto(`${BASE}/cases/${cA}`); }
    await q.waitForLoadState("networkidle").catch(() => undefined); await q.waitForTimeout(1500);
    await q.screenshot({ path: join(process.env.QA_SHOTS ?? "/tmp", `qa1075-${how.replace(/ /g, "-")}.png`) }).catch(() => undefined);
    const reads = caseReads(), words = (await q.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
    note(`QA-1075 ${how}: case calls`, calls());
    ok(`QA-1075 pass (${how}): every case call carries their staff session and the case reads 200`, reads.length > 0 && sent.every((s) => s.session || s.bearer) && reads.some((s) => s.status === 200), { reads, calls: calls() });
    ok(`QA-1075 fail (${how}): the page names the simulated person no more than after clicks`, /as Configuration author/i.test(words) === label1, words.slice(0, 200));
    if (q !== p) await q.close();
  }

  const deact = await api("POST", `/platform/staff/${off.id}/deactivate`, { authorization: `Bearer ${await signIn("sample-firm", { actorId: "user-R" })}` }, { reason: "qa #6409 (d)" });
  ok("d setup: the Owner deactivates the Case officer (2xx)", deact.status < 300, deact.status);
  // Their next move, no reload: Back to the list, then the case again.
  sent.length = 0;
  await p.goBack(); await p.waitForTimeout(800);
  const again = p.getByText(`QA6409-A-${run}`).first();
  const listShown = await again.isVisible().catch(() => false);
  if (listShown) await again.click().catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(1500);
  await shot("d2-after-deactivate-click.png");
  note("d: case calls after deactivation (Back, then the case again, no reload)", calls());
  const r2 = caseRead(), list2 = sent.find((s) => s.path === "GET /api/runtime/cases");
  const words2 = (await p.locator("main, [role=alert], [role=status]").allInnerTexts().catch(() => [] as string[])).join(" | ").replace(/\s+/g, " ").slice(0, 300);
  // GJ re-walk 13 Dec (after IJ-3 #6564): the refusal can come at the list, before any case read; what counts is that their
  // next runtime request is refused (401) in plain words and nothing they send answers 200.
  ok("d fail (QA-622, the person, no reload): after deactivation their next case requests are refused (401, none answers 200) with words on the page", sent.length > 0 && sent.every((x) => x.status !== 200) && sent.some((x) => x.status === 401) && /sign-in is no longer valid/i.test(words2), { r2, list2, n: caseReads().length, words2 });
  // And a reload of the case page.
  sent.length = 0;
  await p.reload(); await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(1500);
  await shot("d3-after-deactivate-reload.png");
  note("d: case calls after a reload", calls());
  const r3 = caseRead(), shown3 = await p.getByText(`QA6409-A-${run}`).first().isVisible().catch(() => false);
  // IJ-3 (#6564, merged): on a LOCAL copy a request with no staff session still meets the simulated person's door (Known
  // gap Q2, kept on Local only by the row); off local it is 401 ACTOR_HEADER_REFUSED (check_ij3_no_actor_header parts 2-3
  // and the door line below). So on this local copy the reload must never carry their ended session again, and nothing
  // read with a session answers 200; the page is then the Studio's simulated person, not them.
  ok("d fail (QA-622, the person, reload): after deactivation a reload never sends their ended session, and no read with a session answers 200", sent.length > 0 && sent.every((x) => !x.session && !x.bearer) && !sent.some((x) => x.session && x.status === 200), { shown3, r3, calls: calls() });
  note("d (reload, local only): the page falls back to the simulated person (Q2, Local only by IJ-3); case shown", shown3);
  // The same requests through the API.
  const deadRead = await api("GET", `/runtime/cases/${cA}`, { "x-actor": r1?.actor ?? "user-O", "x-staff-session": token || "none" });
  ok("d fail (QA-622, API): their old session beside the browser's simulated person reads no case (not 200)", deadRead.status !== 200, { s: deadRead.status, token: !!token, actor: r1?.actor });
  const deadAlone = await api("GET", `/runtime/cases/${cA}`, { "x-staff-session": token || "none" });
  ok("d fail (API): their old session alone is refused (401 or 403)", [401, 403].includes(deadAlone.status), deadAlone.status);
  const deadMe = await api("GET", "/platform/me", { authorization: `Bearer ${token || "none"}` });
  ok("d pass (PF-4): their session is refused on the platform side at the next request (401)", !!token && deadMe.status === 401, deadMe.status);
  await browser.close();

  // The off-local door (staging, production): a session that is not valid is refused before any case is read.
  const look = { offLocal: () => true, ofStaffSession: async () => null } as unknown as DoorLookups;
  const outcome = async (h: Record<string, string>) => { try { await staffSessionRequired({ method: "GET", path: `/api/runtime/cases/${cA}`, url: `/api/runtime/cases/${cA}`, headers: h } as never, look); return 0; } catch (e) { return e instanceof HttpException ? e.getStatus() : -1; } };
  ok("d fail (off local, by the door): a deactivated session plus x-actor user-O is refused 403 SIMULATED_PERSON_REFUSED", await outcome({ "x-actor": "user-O", "x-staff-session": token || "dead" }) === 403);
  const lookOn = { offLocal: () => false, ofStaffSession: async () => null } as unknown as DoorLookups;
  let localOutcome = 0; try { await staffSessionRequired({ method: "GET", path: `/api/runtime/cases/${cA}`, url: `/api/runtime/cases/${cA}`, headers: { "x-actor": "user-O", "x-staff-session": "dead" } } as never, lookOn); } catch (e) { localOutcome = e instanceof HttpException ? e.getStatus() : -1; }
  note("d (on local, by the door): the same request passes this door (Known gap Q2 until IJ-3)", localOutcome);
} finally {
  for (const id of invited) await api("POST", `/platform/staff/${id}/deactivate`, { authorization: `Bearer ${await signIn("sample-firm", { actorId: "user-R" })}` }, { reason: "qa #6409 clean-up" });
  if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
