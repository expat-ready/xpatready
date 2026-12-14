// qa after-merge #6643 (AG11-DEACT, R1.75; AG-11-45, AG-11-46) and #6662 (AG1-LICENCE, R1.92, C6.11; AG-1-32, AG-1-51,
// AG-1-58, AG-1-68, AG-7-104), asked by Lead 18 through the Founder desk (13 Dec 07:3x IST). Independent of the builders'
// suites: every state change goes through the product's own doors (the Deactivate dialog's route, Reactivate, a person's
// licence record, Change representative, a note's @mention), never a raw status update, except "suspended", which no
// door sets for staff (reported). On an isolated copy (never :4400), PLATFORM_IDENTITY=local, live AI off, US$0.
//   A. AG11-DEACT through a real sender (a client note's @mention, which checks only "same firm"): deactivated → nothing
//      written + `notification_skipped` (reason, kind, no id) in the copy's api.log; reactivated → written; suspended →
//      skipped; active colleague → written; a person choosing an inactive assignee → 422 (BR-19).
//   B. AG1-LICENCE: IMM 5476 licence = the licence record, changed through the record's own door; the representative
//      deactivated through the Deactivate route → block empty, CRITICAL line, review 409, cannot be chosen again (422 in
//      words), and the next step works (Change representative clears the line); the default lead representative setting
//      with invalid payloads (not an id, unknown id, another firm's person, a departed licensed person) and its audit line.
//   C. A person in a browser (headless; cloud has no screen): an invited Admin signs in, opens the case, sees the line on
//      Ready to file at 400, 1024 and 1440 px.
//   zsh studio/tools/isolated.sh qa_am66 4474 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && \
//     npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6643_6662_after_merge.ts 4474 xr_studio_qa_am66 qa_am66
import { createHash, createHmac, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4474), DB = process.argv[3] ?? "xr_studio_qa_am66", NAME = process.argv[4] ?? "qa_am66";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const LOG = join(STUDIO, "var", `isolated-${NAME}`, "api.log");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/lib/postgresql/16/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 600)}`); } };
const note = (label: string, info: unknown) => console.log(`NOTE  ${label}  ${String(JSON.stringify(info ?? null)).slice(0, 600)}`);
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const signIn = async (firmKey: string, actorId: string) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${actorId}: ${r.status}`); return r.body.token as string; };
const totp = (secret: Buffer, at: number) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at)); const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0"); };
const unbase32 = (s: string) => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = []; for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const run = Date.now().toString(36);
const REP_LEFT = "The representative of record has left the firm: choose a new one.";
const skipLines = () => (existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n") : []).filter((l) => l.includes("notification_skipped")).map((l) => { try { return JSON.parse(l.slice(l.indexOf("{"))) as Record<string, unknown>; } catch { return { raw: l }; } });

const tR = await signIn("sample-firm", "user-R");
const R = { authorization: `Bearer ${tR}` }, O = { "x-actor": "user-O" };
const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${firm}' and s.status <> 'ENDED' limit 1`).split("|");
if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 6} where id = '${plan[0]}'`);   // lent; given back below
const join1 = async (email: string, role: string) => {
  const inv = await api("POST", "/platform/staff/invitations", R, { email, roles: [role] });
  if (!inv.body?.id) throw new Error(`invitation refused: ${JSON.stringify(inv.body)}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  await api("POST", `/public/invitations/${known}/accept`, {});
  return sql(`select coalesce((select id::text from platform_staff where email = '${email}'), '')`);
};
const tId = sql(`select id from platform_staff where actor_id = 'user-T'`);
const number0 = sql(`select licence_number from platform_staff_credential where staff_id = '${tId}'`);
const cred0 = sql(`select representative_type || '|' || licensing_body from platform_staff_credential where staff_id = '${tId}'`).split("|");

try {
  // ------------------------------------------------------------------ setup: a releasable Visitor visa, one case
  const openable = async () => ((await api("GET", "/runtime/openable", O)).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
  ok("setup: Visitor visa releasable on this copy", !!vv);
  const open = (ref: string, extra: Record<string, unknown> = {}) => api("POST", "/runtime/cases", O, { combinationId: vv?.combination_id, reference: ref, clientActor: "user-Q", principal: { displayName: `Sample Client ${ref}` }, ...extra });
  const c1 = await open(`QA66-B-${run}`, { representative: "user-T" });
  const cId = c1.body?.id as string;
  ok("setup: a case opens with user-T as representative of record", c1.status === 201 && c1.body?.team?.representative?.id === "user-T", c1.body?.team ?? c1.body);
  const clientId = sql(`select client_id::text from runtime_case where id = '${cId}'`);

  // ================================================================== A. AG11-DEACT through a real sender
  const X = await join1(`qa66-x-${run}@sample-firm.example.com`, "CASE_OFFICER"), Y = await join1(`qa66-y-${run}@sample-firm.example.com`, "CASE_OFFICER");
  ok("setup A: two invited Case officers join (X to leave, Y stays)", !!X && !!Y, { X, Y });
  const rows = (s: string) => Number(sql(`select count(*) from msg_notification where staff_id = '${s}' and kind = 'note-mention'`));
  const mention = (ids: string[], text: string) => api("POST", `/runtime/clients/${clientId}/notes`, R, { text, mentions: ids });
  const m0 = await mention([X, Y], `Sample note ${run} 0`);
  ok("A0 pass (both active): a note mentioning X and Y is saved and tells both", m0.status === 201 && rows(X) === 1 && rows(Y) === 1, { status: m0.status, body: m0.body, x: rows(X), y: rows(Y) });
  const deact = await api("POST", `/platform/staff/${X}/deactivate`, R, { reason: "Sample: left the firm (qa)" });
  ok("setup A1: the Owner deactivates X through the Deactivate dialog's route (200)", deact.status === 200 && deact.body?.status === "DEACTIVATED", deact);
  sql(`update msg_notification set read_at = now() where staff_id in ('${X}', '${Y}')`);
  const skips0 = skipLines().length;
  const m1 = await mention([X, Y], `Sample note ${run} 1`);
  await new Promise((r) => setTimeout(r, 400));
  const s1 = skipLines().slice(skips0);
  ok("A1 pass (AG-11-45): a note mentioning the deactivated X and active Y is saved; Y is told, X gets nothing",
    m1.status === 201 && rows(X) === 1 && Number(sql(`select count(*) from msg_notification where staff_id = '${X}' and read_at is null`)) === 0 && Number(sql(`select count(*) from msg_notification where staff_id = '${Y}' and read_at is null`)) === 1, { status: m1.status, x: rows(X), y: rows(Y) });
  ok("A1 pass (AG-11-45): the skip is recorded in the copy's log: notification_skipped, reason deactivated, kind NOTE_MENTION, info level",
    s1.length === 1 && s1[0]?.reason === "deactivated" && s1[0]?.kind === "note-mention" && s1[0]?.level === "info", s1);
  ok("A1 fail (no person or item id): the skip line names neither X nor the client (the firm id and correlation id are every line's context, R1.13)", !JSON.stringify(s1).includes(X) && !JSON.stringify(s1).includes(clientId), s1);
  const yAt1 = sql(`select created_at from msg_notification where staff_id = '${Y}' and kind = 'note-mention'`);
  note("A1: X's row stays the one from A0 (not refreshed); Y's row was refreshed (one row per person, item and kind)", { yAt1 });
  const react = await api("POST", `/platform/staff/${X}/reactivate`, R, { reason: "Sample: back again (qa)" });
  ok("setup A2: the Owner reactivates X (200)", react.status === 200, react);
  sql(`update msg_notification set read_at = now() where staff_id = '${X}'`);
  const m2 = await mention([X], `Sample note ${run} 2`);
  ok("A2 fail (read when it runs): reactivated, X is told again (the row comes back unread)", m2.status === 201 && Number(sql(`select count(*) from msg_notification where staff_id = '${X}' and read_at is null`)) === 1, m2.status);
  sql(`update platform_staff set status = 'SUSPENDED' where id = '${X}'`);   // no product door suspends staff (finding)
  sql(`update msg_notification set read_at = now() where staff_id = '${X}'`);
  const skips3 = skipLines().length;
  const m3 = await mention([X], `Sample note ${run} 3`);
  await new Promise((r) => setTimeout(r, 400));
  const s3 = skipLines().slice(skips3);
  ok("A3 pass (AG-11-45): suspended, X gets nothing and the skip says suspended", m3.status === 201 && Number(sql(`select count(*) from msg_notification where staff_id = '${X}' and read_at is null`)) === 0 && s3.length === 1 && s3[0]?.reason === "suspended", { status: m3.status, s3 });
  const suspendDoor = (await api("GET", "/platform/staff", R)).body;
  note("A3: staff list sees X as", (suspendDoor?.items ?? suspendDoor ?? []).find?.((p: { id: string }) => p.id === X)?.status ?? null);
  sql(`update platform_staff set status = 'ACTIVE' where id = '${X}'`);
  await api("POST", `/platform/staff/${X}/deactivate`, R, { reason: "Sample: left the firm (qa)" });
  const t4 = await api("POST", "/platform/tasks", R, { host: { type: "firm" }, title: `Sample task ${run}`, assigneeStaffId: X });
  ok("A4 fail (BR-19 kept, AG-11-46's person path): a person giving a task to the deactivated X is refused 422 on the assignee, nothing written",
    t4.status === 422 && Number(sql(`select count(*) from plat_task where title = 'Sample task ${run}'`)) === 0, t4);
  const t4b = await api("POST", "/platform/tasks", R, { host: { type: "firm" }, title: `Sample task ${run} b`, assigneeStaffId: Y });
  ok("A4 pass: the same task for the active Y is created and Y is told (TASK_ASSIGNED)", t4b.status === 201 && Number(sql(`select count(*) from msg_notification where staff_id = '${Y}' and kind = 'task-assigned'`)) >= 1, t4b.status);
  const callers = execFileSync("grep", ["-rln", "automation: true", join(STUDIO, "api", "src")], { encoding: "utf8" }).trim().split("\n").filter((f) => !f.endsWith("service.ts"));
  note("A5: callers of the automation path (AG-11-46) in api/src besides tasks/service.ts", callers.filter(Boolean));

  // ================================================================== B. AG1-LICENCE through the product's doors
  const teamOf = async () => (await api("GET", `/runtime/cases/${cId}/team`, O)).body;
  ok("B1 pass (AG-1-32): IMM 5476's licence on the case team is the licence record's number", (await teamOf())?.imm5476?.facts?.["representative.membership_id"] === number0, (await teamOf())?.imm5476);
  const number1 = `R7${run.slice(-5)}`.toUpperCase();
  const credPut = await api("PUT", `/platform/staff/${tId}/credential`, R, { representativeType: cred0[0], licensingBody: cred0[1], licenceNumber: number1 });
  const t1 = await teamOf();
  ok("B1 pass (AG-1-32): the licence number changed through the licence record's own door shows on the next render, old number nowhere",
    credPut.status === 200 && t1?.imm5476?.facts?.["representative.membership_id"] === number1 && !JSON.stringify(t1).includes(number0), { credPut: credPut.status, body: credPut.body, facts: t1?.imm5476?.facts });
  note("B1: audit line for the licence change", sql(`select coalesce((select action || ' ' || coalesce(detail::text,'') from audit_event where entity_key = '${tId}' order by at desc limit 1), 'none')`));
  const prep = async () => ((await api("GET", `/runtime/cases/${cId}/prepare`, O)).body?.readiness ?? []) as { warns: { code: string; severity: string; words: string }[] }[];
  const leftLines = async () => (await prep()).flatMap((r) => r.warns).filter((w) => w.words.endsWith(REP_LEFT));
  ok("setup B2: no left line while user-T is active", (await leftLines()).length === 0);
  const filingId = sql(`select id from filing where case_id = '${cId}' and active order by created_at limit 1`);
  const dT = await api("POST", `/platform/staff/${tId}/deactivate`, R, { reason: "Sample: left the firm (qa)" });
  ok("setup B2: the Owner deactivates user-T through the Deactivate route (200)", dT.status === 200, dT);
  const t2 = await teamOf(), lines2 = await leftLines(), r2 = await api("POST", `/runtime/filings/${filingId}/review`, O, { facts_hash: "0".repeat(64) });
  ok("B2 pass (AG-1-51): IMM 5476's representative block is empty, the number nowhere", t2?.imm5476?.facts === null && !JSON.stringify(t2).includes(number1), t2?.imm5476);
  ok("B2 pass (AG-1-51): Ready to file shows the CRITICAL line in the row's words", lines2.length > 0 && lines2.every((w) => w.severity === "critical"), lines2);
  ok("B2 pass (AG-1-51): a filing review is refused 409 in those words; nothing recorded", r2.status === 409 && JSON.stringify(r2.body).includes(REP_LEFT) && sql(`select count(*) from filing_review where filing_id = '${filingId}'`) === "0", r2);
  ok("B2 fail (Problem Details): the 409 has the Problem Details shape (type, title, status, detail)", typeof r2.body?.type === "string" && typeof r2.body?.title === "string" && r2.body?.status === 409 && typeof r2.body?.detail === "string", r2.body);
  // B5 probe: the screen offers "Pass with a reason..." on the left line; what does a pass do?
  const leftWarn = (await prep()).flatMap((r) => r.warns as { code: string; severity: string; words: string; key?: string }[]).find((w) => w.words.endsWith(REP_LEFT));
  const ps = await api("POST", `/runtime/filings/${filingId}/warnings/representative_review/pass`, O, { reason: "Sample: passing the departed representative (qa probe)", key: leftWarn?.key });
  const afterPass = await leftLines(), r5 = await api("POST", `/runtime/filings/${filingId}/review`, O, { facts_hash: "0".repeat(64) });
  const t5 = await teamOf();
  note("B5: pass on the left line", { pass: ps.status, body: ps.body?.detail ?? ps.body?.code ?? null, leftStillShown: afterPass.length, review: r5.status });
  ok("B5 fail (AG-1-51 holds after a pass): whatever a pass does to the line, the review is still refused 409 and the block stays empty", r5.status === 409 && t5?.imm5476?.facts === null, { r5: r5.status, facts: t5?.imm5476?.facts });
  const c2 = await open(`QA66-B2-${run}`, { representative: "user-T" });
  ok("B2 fail (AG-1-58): the departed person cannot be named on a new case: refused in words about leaving", c2.status >= 400 && c2.status < 500 && /left the firm/.test(JSON.stringify(c2.body)), { status: c2.status, body: c2.body });
  // the next step is obvious and works: choose a new one (user-R, the firm's licensed head)
  const ch = await api("PUT", `/runtime/cases/${cId}/team/representative`, { "x-actor": "user-R" }, { userId: "user-R", reason: "Sample: the representative left (qa)" });
  const t3 = await teamOf(), lines3 = await leftLines();
  ok("B3 pass (next step): Change representative to user-R works; the left line is gone and the block carries user-R's licence",
    ch.status === 200 && lines3.length === 0 && !!t3?.imm5476?.facts?.["representative.membership_id"] && t3?.representative?.id === "user-R", { ch: ch.status, body: ch.body, lines3, rep: t3?.representative });
  const back = await api("PUT", `/runtime/cases/${cId}/team/representative`, { "x-actor": "user-R" }, { userId: "user-T", reason: "Sample: put them back (qa)" });
  ok("B3 fail: choosing the departed user-T back is refused 422 on userId in words about leaving", back.status === 422 && /left the firm/.test(JSON.stringify(back.body)), back);

  // default lead representative: invalid payloads and its audit
  const put = (h: Record<string, string>, body: unknown) => api("PUT", "/platform/settings/default-lead-representative", h, body);
  const stored = () => sql(`select coalesce((select value::text from platform_firm_setting where firm_id = '${firm}' and key = 'case_team.default_lead_representative'), 'none')`);
  const bad1 = await put(R, { staffId: "not-an-id" }), bad2 = await put(R, { staffId: "00000000-0000-4000-8000-000000000000" }), bad3 = await put(R, {}), bad4 = await put(R, { staffId: tId, extra: 1 });
  const otherFirm = sql(`select s.id from platform_staff s join platform_firm f on f.id = s.firm_id join platform_staff_credential c on c.staff_id = s.id where f.key = 'sample-solo' limit 1`);
  const bad5 = otherFirm ? await put(R, { staffId: otherFirm }) : { status: 0, body: "no licensed person in sample-solo" };
  const bad6 = await put(R, { staffId: tId });   // licensed, but deactivated now
  ok("B4 fail (AG-1-58, AG-1-68): not an id, an unknown id, no field, an extra field, another firm's licensed person and a departed licensed person are each refused 4xx; nothing saved",
    [bad1, bad2, bad3, bad4, bad5, bad6].every((b) => b.status >= 400 && b.status < 500) && ["none", "null"].includes(stored()), [bad1, bad2, bad3, bad4, bad5, bad6].map((b) => [b.status, b.body?.code ?? b.body?.detail ?? b.body]));
  ok("B4 fail (words): the departed person is refused 422 with a field message on staffId", bad6.status === 422 && !!bad6.body?.fields?.staffId, bad6.body);
  const rId = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const g0 = await put(R, { staffId: rId });
  const g1 = await put(R, { staffId: rId });
  ok("B4 pass (AG-1-68): a licensed active person is saved; saving the same again is fine (200 twice)", g0.status === 200 && g1.status === 200 && stored().includes(rId), [g0, g1].map((g) => g.status));
  note("B4: audit lines for the setting", sql(`select coalesce(string_agg(action, ','), 'none') from audit_event where firm_id = '${firm}' and (summary ilike '%lead representative%' or action ilike '%setting%') and at > now() - interval '2 minutes'`));
  const [p1, p2] = await Promise.all([put(R, { staffId: rId }), put(R, { staffId: null })]);
  note("B4: two saves at once (same firm)", { p1: p1.status, p2: p2.status, stored: stored() });
  await put(R, { staffId: null });
  ok("B4 cleanup: the default is none again", ["none", "null"].includes(stored()), stored());

  // ================================================================== C. a person in a browser (Ready to file)
  const AD = `qa66-admin-${run}@sample-firm.example.com`;
  const adminId = await join1(AD, "ADMIN");
  ok("setup C: an invited Admin joins", !!adminId);
  const c4 = await open(`QA66-C-${run}`, { representative: "user-R" });
  const cC = c4.body?.id as string;
  // user-T is still deactivated; reactivate to make them the representative of the new case, then leave again
  await api("POST", `/platform/staff/${tId}/reactivate`, R, { reason: "Sample: back for the walk (qa)" });
  const chC = await api("PUT", `/runtime/cases/${cC}/team/representative`, { "x-actor": "user-R" }, { userId: "user-T", reason: "Sample: walk case (qa)" });
  await api("GET", `/runtime/cases/${cC}/prepare`, O);
  await api("POST", `/platform/staff/${tId}/deactivate`, R, { reason: "Sample: left the firm (qa)" });
  ok("setup C: a second case whose representative user-T then leaves", c4.status === 201 && chC.status === 200, { c4: c4.status, chC: chC.status, b: chC.body });
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
    await p.getByLabel("Email", { exact: true }).fill(AD); await p.getByLabel("Password", { exact: true }).fill("Sample-pass-01");
    await p.getByRole("button", { name: "Next", exact: true }).click();
    await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
    const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
    await p.locator("[data-code-field]").fill(totp(key, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
    await p.locator("[data-account]", { hasText: AD }).waitFor({ timeout: 20_000 });
    await p.getByRole("link", { name: /^Cases/ }).first().click();
    const ref = p.getByText(`QA66-C-${run}`).first();
    await ref.waitFor({ timeout: 20_000 }); await ref.click();
    await p.waitForURL(new RegExp(`/cases/${cC}`), { timeout: 20_000 }).catch(() => undefined);
    const shots = process.env.QA_SHOTS ?? "/tmp";
    for (const w of [1440, 1024, 400]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.reload(); await p.waitForLoadState("networkidle").catch(() => undefined);
      const line = p.getByText(REP_LEFT).first();
      const seen = await line.waitFor({ timeout: 20_000 }).then(() => true, () => false);
      if (seen) await line.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.screenshot({ path: join(shots, `c-ready-to-file-${w}.png`), fullPage: false }).catch(() => undefined);
      const rep = await p.locator("[data-readiness]").innerText().catch(() => "");
      ok(`C pass (${w} px): the Admin sees "${REP_LEFT}" on the case page, marked \"Must fix\", with no licence number of user-T`, seen && !rep.includes(number1) && /Must fix/.test(await line.evaluate((e) => e.parentElement?.parentElement?.textContent ?? "").catch(() => "")), { seen, rep: rep.slice(0, 400) });
    }
  } finally { await browser.close(); }
} catch (e) {
  fail++; console.log("FAIL  unexpected error —", e);
} finally {
  // give back: user-T active with their number, seats as they were
  sql(`update platform_staff set status = 'ACTIVE', deactivation_reason = null where id = '${tId}'`);
  if (number0) sql(`update platform_staff_credential set licence_number = '${number0}' where staff_id = '${tId}'`);
  if (plan[0]) sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
}
console.log(`\nqa 6643+6662: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
