// R1.72 SELF-SERVE-CASE-DOOR (QA-1547 Blocker, QA-1548 Major; Lead 21's brief night/briefs/2026-12-19-19.md): staff of a
// firm that signed up by itself open a case for a won client, and work on it. Each rule has a pass and a fail.
//   S1 (browser, 1440, the browser answered as staging answers: the server is still a local copy; /api/demo/status 404 and simulated-person calls refused in the browser): a firm signs up (PF-5's public door); its Owner saves their licence record and invites a Case
//      Manager, who accepts (no actor id: they are known by their staff id). The Case Manager adds a lead BY HAND on Leads
//      (Add a lead, which names no program); it is won (conflict check, Convert: FO-13c, through the API). On the client's
//      page the offer card asks for the program (QA-1548): "Open the case" with none chosen says "Choose a program.";
//      with one chosen, the case opens (QA-1547: no NO_CASE_USER) and its page shows; the Case Manager uploads a PDF on a
//      checklist line (the staff door), which is Received.
//   S2 (API): the doors keep their checks: a Read only person of the firm and another firm's staff are refused at the
//      offer door, New case, the staff upload door and the LMIA door; a person's offer with no program is refused
//      PROGRAM_REQUIRED (422) and with an employer's program CLIENT_KIND_MISMATCH (409), nothing written.
//   S3 (pure): off a local copy the Cases page's "Open a case" goes to Clients (open-case-door.ts); a local copy keeps
//      its panel. (No isolated copy runs with a configuration that is not local, so rule 4 is proved by the function.)
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_r172 4611 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_r172_self_serve_case_door_browser.ts 4611 xr_studio_rt_r172
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { OPEN_FROM_CLIENT, openCaseDoorOf } from "../web/src/runtime/open-case-door.ts";

const [PORT, DB] = process.argv.slice(2);
if (!PORT || PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "SELF-SERVE-CASE-DOOR", "build");
const BASE = `http://localhost:${PORT}`;
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/lib/postgresql/16/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (token: string | null, method: string, path: string, body?: unknown, h: Record<string, string> = {}): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inbox = async (address: string, re: RegExp) => {
  for (let i = 0; i < 100; i++) {
    const r = await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(address)}`);
    const m = re.exec(((r.body?.messages ?? []) as { body: string }[]).map((x) => x.body).join("\n"));
    if (m) return m;
    await wait(200);
  }
  return null;
};
const signIn = async (firmKey: string, who: { actorId?: string; email?: string }) => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, ...who, secondStep: true });
  if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.token as string;
};
const run = Date.now().toString(36);
const PDF = textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", "Sample synthetic document (R1.72)"]);

// ------------------------------------------------------------------------------------------- S3 (pure)
ok("R1.72 S3 pass: off a local copy the Cases page's button goes to Clients, with its line", openCaseDoorOf(false) === "clients" && OPEN_FROM_CLIENT === "Open a case from the client's page.");
ok("R1.72 S3 fail: a local copy keeps its panel; nothing is offered while the copy is not known yet", openCaseDoorOf(true) === "panel" && openCaseDoorOf(undefined) === null);

// ------------------------------------------------------------------------------------------- setup
const tsx = join(STUDIO, "node_modules", ".bin", "tsx");
const openable = async () => ((await api(null, "GET", "/runtime/openable", undefined, { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable) as { combination_id: string; combination: string } | undefined;
let vv = await openable();
if (!vv) { execFileSync(tsx, ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
ok("setup: the Visitor visa is released and startable on this copy", !!vv);

const email = `owner.r172.${run}@example.com`, firmName = `Sample R172 Firm ${run}`;
const pub = await api(null, "GET", "/public/plans"); await wait(3300);   // the form's own pace (PF-5's form stamp)
await api(null, "POST", "/public/signup", { email, password: "Correct-horse-9!", firmName, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
const code = await inbox(email, /sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
const made = code ? await api(null, "POST", "/public/signup/verify", { token: code[1], code: code[2] }) : { status: 0, body: {} };
const key: string = made.body?.firmKey ?? "";
ok("setup: a firm is made by sign-up", !!key, made);
if (!key) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }
const TO = await signIn(key, { email });
const ownerId = String((await api(TO, "GET", "/platform/me")).body?.staffId ?? "").toLowerCase();
const lic = await api(TO, "PUT", `/platform/staff/${ownerId}/credential`, { representativeType: "College member (CICC)", licensingBody: "CICC", licenceNumber: "R700172" });
ok("setup: the Owner saves their own licence record (Sample)", lic.status < 300, lic);
const join1 = async (address: string, role: string) => {
  const inv = await api(TO, "POST", "/platform/staff/invitations", { email: address, roles: [role] });
  const t = inv.status < 300 ? await inbox(address, /\/invitation#t=([A-Za-z0-9_-]{43})/) : null;
  const acc = t ? await api(null, "POST", `/public/invitations/${t[1]}/accept`) : { status: 0, body: null };
  const row = sql(`select coalesce((select id::text || '|' || coalesce(actor_id, '') from platform_staff where email = '${address}'), '')`).split("|");
  return { inv: inv.status, acc: acc.status, id: row[0] ?? "", actorId: row[1] ?? "", token: row[0] ? await signIn(key, { email: address }) : "" };
};
const cm = await join1(`cm.r172.${run}@example.com`, "CASE_MANAGER");
ok("setup: the Owner invites a Case Manager, who accepts; they have no actor id (known by their staff id)", cm.inv < 300 && cm.acc < 300 && !!cm.id && cm.actorId === "", cm);
const ro = await join1(`ro.r172.${run}@example.com`, "READ_ONLY");
ok("setup: a Read only person joins the firm too", !!ro.id && !!ro.token, ro);
const TB = await signIn("sample-firm", { actorId: "user-O" });   // another firm's Owner

// ------------------------------------------------------------------------------------------- S1 (browser)
mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch(launchLib.launchOptions());
const errs: string[] = [];
let clientId = "", caseId = "";
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), cm.token);
  // Lead 21 (19 Dec, the filmed step): the browser runs as staging does. /api/demo/status answers 404 (not a local copy, as
  // check_stray_signin_gate_browser's G8), and a call that carries only a simulated person (x-actor, no staff session) is
  // refused as staging's server refuses it (core.ts refuseActorHeader). Each refused call is kept and must stay none.
  const stagingRefused: string[] = [];
  await ctx.route("**/api/**", (r) => {
    const h = r.request().headers();
    if (!h["x-actor"] || h["x-staff-session"]) return r.fallback();
    stagingRefused.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`);
    return r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ title: "Sign in first", status: 401, code: "ACTOR_HEADER_REFUSED" }) });
  });
  // Registered last, so it answers first (Playwright tries the newest route first): every /api/demo path is a bare 404.
  await ctx.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  const given = `Rowan${run}`, family = "Sample";
  await p.goto(`${BASE}/front-office/leads`);
  await p.getByRole("button", { name: "Add a lead" }).click();
  await p.getByLabel("First name").fill(given); await p.getByLabel("Last name (optional)").fill(family);
  await p.getByLabel("Email").fill(`rowan.${run}@example.com`); await p.getByLabel("Source").fill("Phone call");
  await p.getByRole("dialog").getByRole("button", { name: "Save lead" }).click();
  await p.waitForURL(/\/front-office\/leads\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const leadId = /leads\/([0-9a-f-]{36})/.exec(p.url())?.[1] ?? "";
  const leadRow = leadId ? sql(`select coalesce((select coalesce(interested_in_service_id::text, 'none') from fo_lead where id = '${leadId}'), '')`) : "";
  ok("R1.72 S1 setup: the Case Manager adds a lead by hand on Leads; it names no program", !!leadId && leadRow === "none", { leadId, leadRow });
  // The win (FO-13c: a recorded conflict check, then Convert), through the API as the firm's Owner.
  const engaged = await api(TO, "POST", `/front-office/leads/${leadId}/engage`);
  const prospectId = engaged.body?.id as string;
  const check = await api(TO, "POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  const won = await api(TO, "POST", `/front-office/prospects/${prospectId}/convert`, {});
  for (let i = 0; i < 100 && !clientId; i++) {
    const r = await api(cm.token, "GET", `/runtime/clients?query=${encodeURIComponent(given)}`);
    clientId = ((r.body?.clients ?? []) as { id: string; display_name: string }[]).find((c) => c.display_name.startsWith(given))?.id ?? "";
    if (!clientId) await wait(200);
  }
  ok("R1.72 S1 setup: the lead is won (engaged, conflict check recorded, converted); the client appears", engaged.status < 300 && check.status === 201 && won.status === 200 && !!clientId, { e: engaged.status, c: check.status, w: won.status });

  // The filmed way there, by clicks, in staging mode: Cases › Open a case → Clients › the client → its offer card.
  await p.goto(`${BASE}/cases`);
  const door = p.locator('[data-open-case-door="clients"]').getByRole("link", { name: "Open a case", exact: true });
  const doorShown = await door.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("R1.72 S1 pass (staging): on Cases, \"Open a case\" is a link to Clients with \"Open a case from the client's page.\", and no panel button", doorShown && (await p.getByText("Open a case from the client's page.").count()) === 1 && (await p.getByRole("button", { name: "Open a case", exact: true }).count()) === 0);
  await door.click();
  await p.waitForURL((u) => u.pathname === "/clients", { timeout: 30_000 });
  const clientLink = p.locator("[data-client-row]").getByRole("link", { name: new RegExp(`^${given}`) }).first();
  await clientLink.waitFor({ timeout: 30_000 });
  await clientLink.click();
  await p.waitForURL((u) => u.pathname === `/clients/${clientId}`, { timeout: 30_000 });
  ok("R1.72 S1 pass (staging): Clients › the won client opens the client's page by a click", new URL(p.url()).pathname === `/clients/${clientId}`, p.url());
  const card = p.locator("[data-offer-card]");
  await card.waitFor({ timeout: 30_000 });
  const select = card.locator("[data-offer-program-select]");
  ok("R1.72 S1 pass (QA-1548): the offer card of a person client whose prospect named no program asks for the program", (await select.count()) === 1 && (await card.locator("[data-offer-blocked]").count()) === 0);
  const options = (await select.locator("option").allTextContents()).map((s) => s.trim());
  ok("R1.72 S1 pass: the choice lists the startable programs (the Visitor visa among them)", options[0] === "Choose a program" && options.some((o) => /Visitor visa/.test(o)), options);
  await card.locator("[data-open-case]").click();
  const err = card.locator("[data-offer-program-error]");
  await err.waitFor({ timeout: 10_000 });
  ok("R1.72 S1 fail: \"Open the case\" with no program chosen says \"Choose a program.\" and opens nothing", (await err.textContent())?.trim() === "Choose a program." && sql(`select count(*) from runtime_case where client_id = '${clientId}'`) === "0");
  await p.screenshot({ path: join(SHOTS, "offer-card-program@1440.png") });
  await select.selectOption({ value: vv!.combination_id });
  await card.locator("[data-open-case]").click();
  await p.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 }).catch(() => undefined);
  caseId = /\/cases\/([0-9a-f-]{36})/.exec(p.url())?.[1] ?? "";
  const refusal = (await card.locator("[data-offer-refusal]").count()) ? await card.locator("[data-offer-refusal]").getAttribute("data-offer-refusal") : null;
  ok("R1.72 S1 pass (QA-1547): the Case Manager (no actor id) opens the case on the chosen program; no NO_CASE_USER", !!caseId && !refusal, { url: p.url(), refusal });
  const row = caseId ? sql(`select c.combination_id || '|' || f.key || '|' || coalesce((select string_agg(distinct a.actor, ',') from audit_event a where a.case_id = c.id and a.action = 'case.opened'), '') from runtime_case c join platform_firm f on f.id = c.firm_id where c.id = '${caseId}'`).split("|") : [];
  ok("R1.72 S1 pass: the case is the new firm's, on the chosen program, its opening written as the Case Manager (staff:<id>)", row[0] === vv!.combination_id && row[1] === key && (row[2] ?? "").split(",").includes(`staff:${cm.id}`), row);
  await p.locator("h1").first().waitFor({ timeout: 30_000 });
  await p.screenshot({ path: join(SHOTS, "case-opened@1440.png") });

  // The staff upload on a checklist line (CS-D1's door, STAFF): the same lookup refused it.
  // UI-9 (#7732): the case opens on Overview; the checklist lines are on the Documents tab.
  if (caseId) { await p.locator('[data-case-tabs] [data-case-tab="documents"]').first().click(); await p.locator('[data-case-tabs] [aria-current=page][data-case-tab="documents"]').waitFor({ timeout: 30_000 }); }
  const line = p.locator("[data-line]:has([data-upload-input])").first();
  await line.waitFor({ timeout: 30_000 }).catch(() => undefined);
  const lineId = await line.getAttribute("data-line").catch(() => null);
  if (lineId) {
    await line.locator("[data-upload-input]").setInputFiles({ name: "passport-page.pdf", mimeType: "application/pdf", buffer: PDF });
    await p.locator(`[data-line="${lineId}"][data-state="received"]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
  }
  const stored = lineId ? sql(`select count(*) from case_document d where d.checklist_line_id::text = '${lineId}' and d.uploaded_by = '${cm.id}'`) : "0";
  const refused = (await p.locator("[data-upload-refused], [data-line-refusal]").count()) ? await p.locator("[data-upload-refused], [data-line-refusal]").first().textContent() : null;
  ok("R1.72 S1 pass: the Case Manager uploads a PDF on a checklist line; it is Received and stored, uploaded by the Case Manager (their staff id)", !!lineId && (await p.locator(`[data-line="${lineId}"][data-state="received"]`).count()) === 1 && Number(stored) >= 1, { lineId, stored, refused });
  await p.screenshot({ path: join(SHOTS, "upload-received@1440.png") });
  ok("R1.72 S1: no page error", errs.length === 0, errs);
  ok("R1.72 S1 (staging): no call of the journey was a simulated person's (none refused as staging refuses them)", stagingRefused.length === 0, stagingRefused);
  await ctx.close();
} catch (e) { ok("R1.72 S1: the browser journey runs to its end", false, (e as Error).message.split("\n")[0]); } finally { await browser.close(); }

// ------------------------------------------------------------------------------------------- S2 (API)
const none = (q: string) => sql(q) === "0";
if (clientId) {
  // A second won client (by hand, no program) for the refusals.
  const lead2 = await api(TO, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Skye${run}`, familyName: "Sample", email: `skye.${run}@example.com`, confirmedNew: true });
  const pr2 = await api(TO, "POST", `/front-office/leads/${lead2.body?.id}/engage`);
  await api(TO, "POST", "/front-office/conflict-checks", { prospectId: pr2.body?.id, requestId: randomUUID(), result: "NO_CONFLICT" });
  await api(TO, "POST", `/front-office/prospects/${pr2.body?.id}/convert`, {});
  let c2 = "";
  for (let i = 0; i < 100 && !c2; i++) { c2 = sql(`select coalesce((select id::text from case_client where prospect_id = '${pr2.body?.id}'), '')`); if (!c2) await wait(200); }
  ok("R1.72 S2 setup: a second client won from a lead added by hand", !!c2, { lead: lead2.status, pr: pr2.status });
  const body = { combinationId: vv!.combination_id, clientActor: "user-Q" };
  const roOffer = await api(ro.token, "POST", `/runtime/clients/${c2}/open-case`, body);
  const bOffer = await api(TB, "POST", `/runtime/clients/${c2}/open-case`, body);
  ok("R1.72 S2 fail (offer door): a Read only person is refused (403), another firm's staff find no such client (404); nothing opened",
    roOffer.status === 403 && bOffer.status === 404 && none(`select count(*) from runtime_case where client_id = '${c2}'`), { ro: roOffer.status, b: bOffer.status });
  const noProgram = await api(cm.token, "POST", `/runtime/clients/${c2}/open-case`, { clientActor: "user-Q" });
  ok("R1.72 S2 fail (QA-1548): a person's offer with no program chosen is refused PROGRAM_REQUIRED (422); nothing opened", noProgram.status === 422 && noProgram.body?.code === "PROGRAM_REQUIRED" && none(`select count(*) from runtime_case where client_id = '${c2}'`), noProgram);
  // An employer's program (a Corporate pathway's), found as FO-98c finds it; its absence is a FAIL, never a skip (review I1).
  const lmiaCombo = sql(`select coalesce((select id::text from combination where label = 'High-wage position' and retired_at is null limit 1), '')`);
  const corp = lmiaCombo ? await api(cm.token, "POST", `/runtime/clients/${c2}/open-case`, { combinationId: lmiaCombo, clientActor: "user-Q" }) : { status: 0, body: null };
  ok("R1.72 S2 fail: a person's offer with an employer's program is refused CLIENT_KIND_MISMATCH (409); nothing opened", !!lmiaCombo && corp.status === 409 && corp.body?.code === "CLIENT_KIND_MISMATCH" && none(`select count(*) from runtime_case where client_id = '${c2}'`), { lmiaCombo, corp });
  const roNew = await api(ro.token, "POST", `/runtime/clients/${clientId}/cases`, { ...body, idempotencyKey: randomUUID() });
  const bNew = await api(TB, "POST", `/runtime/clients/${clientId}/cases`, { ...body, idempotencyKey: randomUUID() });
  ok("R1.72 S2 fail (New case): a Read only person is refused (403), another firm's staff find no such client (404)", roNew.status === 403 && bNew.status === 404, { ro: roNew.status, b: bNew.status });
  const cmNew = await api(cm.token, "POST", `/runtime/clients/${clientId}/cases`, { ...body, idempotencyKey: randomUUID() });
  ok("R1.72 S2 pass (New case, QA-1547): the Case Manager opens a second case for the client (201), as themselves", cmNew.status === 201 && sql(`select count(*) from audit_event where case_id = '${cmNew.body?.id}' and action = 'case.opened' and actor = 'staff:${cm.id}'`) !== "0", cmNew);
  // The LMIA door checks its body before the client (OpenLmiaFileBody), so another firm's empty request is a 400 that
  // proves nothing about the wall; its firm scope (company(): 404) is CS-98's own suites'. Here: the permission key.
  const roLmia = await api(ro.token, "POST", `/runtime/clients/${clientId}/corporate/lmia-files`, {});
  ok("R1.72 S2 fail (LMIA door): a Read only person is refused (403) before anything is read", roLmia.status === 403, roLmia.status);
}
if (caseId) {
  // Rule 5: follow the opened case as the invited Case Manager (IJ-1's session person): a family member, the questionnaire send.
  const fam = await api(null, "POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, { "x-staff-session": cm.token });
  ok("R1.72 S1 pass (rule 5): the Case Manager adds a family member to the opened case", fam.status < 300 && !!fam.body?.subject_id, fam);
  const person = sql(`select coalesce((select c.fo_person_id::text from runtime_case k join case_client c on c.id = k.client_id where k.id = '${caseId}'), '')`);
  const sent = person ? await api(cm.token, "POST", `/platform/clients/${person}/portal/invite`, {}) : { status: 0, body: null };
  ok("R1.72 S1 pass (rule 5): the Case Manager sends the client their questionnaire link (portal invitation, 200)", sent.status === 200, { person, sent });
  const roSent = person ? await api(ro.token, "POST", `/platform/clients/${person}/portal/invite`, {}) : { status: 0 };
  ok("R1.72 S1 fail (rule 5): a Read only person cannot send it (403)", roSent.status === 403, roSent.status);
  const create = (token: string) => fetch(`${BASE}/api/platform/files/uploads`, { method: "POST", headers: { authorization: `Bearer ${token}`, "tus-resumable": "1.0.0", "upload-length": String(PDF.length),
    "upload-metadata": [["door", "STAFF"], ["caseId", caseId], ["documentType", "other"], ["filename", "x.pdf"], ["filetype", "application/pdf"]].map(([k, v]) => `${k} ${Buffer.from(v).toString("base64")}`).join(",") } }).then((r) => r.status);
  const [roUp, bUp] = [await create(ro.token), await create(TB)];
  ok("R1.72 S2 fail (staff upload door): a Read only person is refused (403), another firm's staff find no such case (404); nothing staged", roUp === 403 && bUp === 404, { ro: roUp, b: bUp });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
