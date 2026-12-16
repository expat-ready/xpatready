// qa milestone golden journeys, GJ re-walk 14 Dec (b): GJ10 "Client portal" (P-1001 (1)), walked by SCREENS as a client of
// the Sample firm (and, where the journey needs it, the firm's staff) at 1440 px and 375 px, on an isolated copy (never
// :4400), live AI off, US$0. Its parts on main: CP1-UPLOAD-STATE, CP1-STILLNEEDED, CP1-PASSWORD, CP1-PORTAL-SWITCH,
// CP1-PORTAL-TODO (#6716), CP1-PORTAL-Q (#6805); not merged: CP1-PORTAL-SIGN (#6838), CP1-PORTAL-PAY (no PR). Setup is
// CP1-STILLNEEDED's Sample family (tests/runtime/cp1-family.ts: a case with three people and requested items, the client
// invited to the portal and their password set through the API: opening the case and the invitation are other journeys').
//   c1 the client signs in on /portal/sample-firm/sign-in: a wrong password is refused in words, the right one opens Home;
//   c2 the case's portal is off (the firm default, Sample): Home says nothing to do. The firm's Owner turns it on for the
//      case BY SCREENS: Details › "Client portal" switch on the case page (CP1-PORTAL-SWITCH-UI, #7146; QA-1265), and
//      Settings › Advanced offers "Client portal for new cases"; the stored value is read back;
//   c3 after a normal refresh Home lists the to-dos; a "To answer" to-do opens its part of the questionnaire; an answer
//      saved with "Save and continue" moves on, and the case's "Still needed" no longer asks that question;
//   c4 a document to-do opens the case's page, whose "Still needed" says where the document is sent (no dead link);
//   c5 Account: a wrong current password is refused on its field; the right one changes it ("signed out on your other
//      devices"); the old password no longer signs in and the new one does;
//   c6 "Forgot password": an unknown email gets the same answer as a known one;
//   c7 axe 0 violations (WCAG 2.2 A/AA) on Home, the part, the case page and Account at 375 and 1440 px, no sideways scroll,
//      no page error, and the portal's pages call only /api/portal/* and /api/public/* (never x-actor);
//   c8 the pay door (CP1-PORTAL-PAY, #7188; qa 16 Dec): an issued invoice on the case is a "Pay" to-do on Home; Pay opens the
//      no-login pay page (same number, amount); the emailed link still works; the client pays on the fake card rail; the
//      to-do goes. The draft route is asked to keep the case first (Question 1). The signing door (CP1-PORTAL-SIGN, #6838) is
//      not on main: its to-do kinds are recorded, not walked.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_gj10 4478 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj10 4478 stop' EXIT && tsx studio/tests/qa/check_qa_gj10_portal_screens.ts 4478 xr_studio_qa_gj10
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { recorder } from "../runtime/api.ts";
import { cp1Family, REP } from "../runtime/cp1-family.ts";
import { moneyVisible } from "../lib/money-visible.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4478), DBNAME = process.argv[3] ?? "xr_studio_qa_gj10";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const { ok, summary } = recorder();
const errs: string[] = [], offPlane: string[] = [];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const OLD = "a sample twelve", NEW = "another sample twelve";

try {
  const F = await cp1Family(PORT, DBNAME, "gj10");
  const { caseId, A, B, api, sql, run } = F;
  const email = `client.cp1sn.${run}@example.com`;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  ok("setup: the Sample family's case, Client A invited with a password set, Client B (CP1-STILLNEEDED's fixture, through the API)", !!caseId && !!A.token && !!B.token, [A.detail, B.detail]);
  const staffToken = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;

  const fresh = async (width = 1440) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && (!/^\/api\/(portal|public)\//.test(u.pathname) || r.headers()["x-actor"])) offPlane.push(`${r.method()} ${u.pathname}`); });
    return p;
  };
  const axe = async (p: Page, what: string, width: number) => {
    const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((x) => `${x.id}: ${x.nodes[0]?.target}`);
    const side = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(`GJ10 c7: ${what} at ${width} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
  };
  const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const signInBy = async (p: Page, mail: string, pass: string) => {
    await p.goto(`${home}/sign-in`);
    await p.getByLabel("Email", { exact: true }).fill(mail);
    await p.getByLabel("Password", { exact: true }).fill(pass);
    await p.locator("[data-portal-submit]").click();
  };

  // ------------------------------------------------------------------ c1 sign in by screens
  const a = await fresh();
  await signInBy(a, email, "not the password at all");
  const refusedWords = await a.locator("[role=alert], [data-portal-error]").first().innerText({ timeout: 20_000 }).catch(() => "");
  const keptEmail = await a.getByLabel("Email", { exact: true }).inputValue(), clearedPw = await a.getByLabel("Password", { exact: true }).inputValue();
  ok("GJ10 c1 fail: a wrong password is refused in words; the email is kept and the password cleared", refusedWords.length > 5 && keptEmail === email && clearedPw === "", { refusedWords, keptEmail });
  await signInBy(a, email, OLD);
  const atHome = await a.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).then(() => true, () => false) && await settled(a);
  ok("GJ10 c1: the right password opens Home", atHome, a.url());

  // ------------------------------------------------------------------ c2 the case's portal switch
  const emptyBefore = (await a.locator("[data-portal-todos]").getAttribute("data-portal-todos")) === "empty";
  ok("GJ10 c2: with the case's portal off (the firm default, Sample) Home lists no to-do", emptyBefore);
  // By screens (CP1-PORTAL-SWITCH-UI, #7146, QA-1265): the Owner opens the case page, opens Details and presses the
  // "Client portal" switch; Settings › Advanced offers "Client portal for new cases".
  const s = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await s.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", "user-R"); }, staffToken);
  const sp = await s.newPage();
  await sp.goto(`${BASE}/cases/${caseId}`); await sp.locator("[data-case-title]").waitFor({ timeout: 60_000 }).catch(() => undefined);
  await sp.locator("[data-case-details] summary").first().click().catch(() => undefined);
  const portalSwitch = sp.getByRole("switch", { name: "Client portal" });
  const switchSeen = await portalSwitch.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const offBefore = switchSeen && (await portalSwitch.getAttribute("aria-checked")) === "false";
  if (switchSeen) await portalSwitch.click();
  const onAfter = switchSeen && await sp.waitForFunction(() => document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch") === "on", undefined, { timeout: 15_000 }).then(() => true, () => false);
  const words = await sp.locator("[data-portal-switch-words]").innerText().catch(() => "");
  await sp.screenshot({ path: join(SHOTS, "gj10-c2-case-switch.png"), fullPage: true });
  await sp.goto(`${BASE}/platform/settings`); await sp.locator("main").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const hub = sp.locator('[data-settings-hub] [data-settings-section="/platform/advanced"]');
  if (await hub.count()) await hub.first().click(); else await sp.goto(`${BASE}/platform/advanced`);
  const defaultSeen = await sp.getByRole("switch", { name: "Client portal for new cases" }).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await sp.screenshot({ path: join(SHOTS, "gj10-c2-advanced.png"), fullPage: true });
  await s.close();
  ok("GJ10 c2 (by screens): the Owner opens the case's Details and turns its \"Client portal\" switch from Off to On; Settings › Advanced offers \"Client portal for new cases\" (QA-1265)",
    switchSeen && offBefore && onAfter && defaultSeen, { switchSeen, offBefore, onAfter, words, defaultSeen });
  const sw = await api(staffToken, "GET", `/platform/cases/${caseId}/portal-switch`);
  ok("GJ10 c2 data: the case's portal is stored on, set on the case", sw.status === 200 && /"portalOn":true/.test(sw.text) && /"setOnCase":true/.test(sw.text), [sw.status, sw.text.slice(0, 200)]);

  // ------------------------------------------------------------------ c3 a "To answer" to-do
  await a.reload(); await settled(a);
  const listed = await a.locator("[data-portal-todo]").count();
  if (await a.locator("[data-todo-fold]").count()) await a.locator("[data-todo-fold]").click();
  const doors = await a.locator("[data-portal-todo] [data-todo-title]").evaluateAll((els) => els.map((e) => ({ door: e.getAttribute("data-todo-door"), href: e.getAttribute("href"), text: (e.textContent ?? "").trim() })));
  await a.screenshot({ path: join(SHOTS, "gj10-c3-home.png"), fullPage: true });
  ok("GJ10 c3: after a normal refresh Home lists the case's to-dos", listed > 0 && doors.length > 0, { listed, doors: doors.slice(0, 6) });
  for (const w of [375, 1440]) { const p = await fresh(w); await p.context().addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token); await p.goto(home); await settled(p); await axe(p, "Home with to-dos", w); await p.context().close(); }
  // A to-do whose part asks one question (as the builder's B3 picks it): the wizard moves on once it is saved.
  const items = ((await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).body as { items?: { id: string; questions: string[] }[] } | null)?.items ?? [];
  const oneQ = items.filter((i) => i.questions.length === 1 && !/^Entries in /.test(i.questions[0]));
  const target = doors.find((d) => d.door === "questions" && oneQ.some((i) => decodeURIComponent(d.href ?? "").includes(i.id))) ?? doors.find((d) => d.door === "questions");
  const targetItem = oneQ.find((i) => decodeURIComponent(target?.href ?? "").includes(i.id));
  if (target) await a.locator(`[data-todo-title][href="${target.href}"]`).first().click();
  const onPart = !!target && await a.waitForURL(/\/questions\?part=\d+$/, { timeout: 20_000 }).then(() => true, () => false);
  const part = new URL(a.url()).searchParams.get("part");
  const heading = (await a.locator("h1").first().textContent({ timeout: 10_000 }).catch(() => "")) ?? "";
  ok("GJ10 c3: a \"To answer\" to-do opens its part of the questionnaire, headed with the part's title", onPart && heading.trim().length > 0 && (target?.text ?? "").startsWith(heading.trim()), { target, heading, url: a.url() });
  if (onPart) for (const w of [375, 1440]) { const p = await fresh(w); await p.context().addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token); await p.goto(a.url()); await p.locator("h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await axe(p, "the questionnaire part", w); await p.context().close(); }
  const no = a.getByRole("radio", { name: "No", exact: true }).first();
  if (await no.count()) await no.check(); else await a.locator("main input[type=text], main textarea").first().fill("Sample answer from the portal");
  await a.getByRole("button", { name: "Save and continue" }).click();
  const moved = await a.waitForURL((u) => u.searchParams.get("part") !== part, { timeout: 20_000 }).then(() => true, () => false);
  await a.goto(`${home}/cases/${caseId}`);
  await a.locator("[data-still-needed]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const neededText = await a.locator("[data-still-needed]").first().innerText().catch(() => "");
  const stillAsks = !!targetItem && neededText.includes(targetItem.questions[0]);
  await a.screenshot({ path: join(SHOTS, "gj10-c3-case.png"), fullPage: true });
  ok("GJ10 c3: \"Save and continue\" moves on, and the case's Still needed no longer asks that question", moved && !!targetItem && !stillAsks, { moved, question: targetItem?.questions[0], stillAsks });

  // ------------------------------------------------------------------ c4 a document to-do
  const docDoor = doors.find((d) => d.door !== "questions");
  ok("GJ10 c4: a document to-do opens the case's page (no dead link), where Still needed says how the document is sent",
    !!docDoor && docDoor.href === `/portal/sample-firm/cases/${caseId}` && neededText.length > 20, { docDoor, neededText: neededText.slice(0, 400) });
  for (const w of [375, 1440]) { const p = await fresh(w); await p.context().addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token); await p.goto(`${home}/cases/${caseId}`); await p.locator("[data-still-needed]").first().waitFor({ timeout: 30_000 }).catch(() => undefined); await axe(p, "the case page", w); await p.context().close(); }

  // ------------------------------------------------------------------ c5 change the password on Account
  await a.goto(`${home}/account`);
  await a.locator("[data-portal-change-form]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  for (const w of [375, 1440]) { const p = await fresh(w); await p.context().addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token); await p.goto(`${home}/account`); await p.locator("[data-portal-change-form]").waitFor({ timeout: 30_000 }).catch(() => undefined); await axe(p, "Account", w); await p.context().close(); }
  await a.getByLabel("Current password", { exact: true }).fill("wrong current password");
  await a.getByLabel("New password", { exact: true }).fill(NEW);
  await a.locator("[data-portal-change]").click();
  const fieldErr = await a.locator("[data-field-error]").first().innerText({ timeout: 15_000 }).catch(() => "");
  ok("GJ10 c5 fail: a wrong current password is refused on its field; nothing changed", fieldErr.length > 3 && (await a.locator("[data-portal-changed]").count()) === 0, fieldErr);
  await a.getByLabel("Current password", { exact: true }).fill(OLD);
  await a.getByLabel("New password", { exact: true }).fill(NEW);
  await a.locator("[data-portal-change]").click();
  const changed = await a.locator("[data-portal-changed]").innerText({ timeout: 20_000 }).catch(() => "");
  ok("GJ10 c5: the right current password changes it: \"…signed out on your other devices\"", /signed out on your other devices/.test(changed), changed);
  const oldTokenNow = (await api(A.token, "GET", "/portal/todos")).status;
  const o = await fresh(); await signInBy(o, email, OLD);
  const oldRefused = await o.locator("[role=alert], [data-portal-error]").first().innerText({ timeout: 20_000 }).then((t) => t.length > 5, () => false);
  await signInBy(o, email, NEW);
  const newIn = await o.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).then(() => true, () => false);
  ok("GJ10 c5: the old password no longer signs in, the new one does; the session from before the change is ended", oldRefused && newIn && oldTokenNow === 401, { oldRefused, newIn, oldTokenNow });
  await o.context().close();

  // ------------------------------------------------------------------ c6 forgot password: the same answer either way
  const forgot = async (mail: string) => {
    const p = await fresh(); await p.goto(`${home}/forgot-password`);
    await p.getByLabel("Email", { exact: true }).fill(mail); await p.locator("[data-portal-submit]").click();
    const t = await p.locator("[data-portal-forgot-sent]").innerText({ timeout: 20_000 }).catch(() => ""); await p.context().close(); return t.trim();
  };
  const known = await forgot(email), unknown = await forgot(`nobody.${run}@example.com`);
  ok("GJ10 c6: Forgot password gives the same answer for an unknown email as for a known one", known.length > 10 && known === unknown, { known, unknown });

  // ------------------------------------------------------------------ c8 the pay door (CP1-PORTAL-PAY, #7188) and the signing door (#6838)
  // The firm issues one Sample invoice to Client A through FO-7b's routes (staff money screens are GJ4/GJ6's). No route puts a
  // case on an invoice (CP1-PORTAL-PAY's Question 1), so first ASK the API for one (caseId on the draft) and read back what is
  // stored; only then give the draft its case by SQL, as the builder's own check does, so the rest of the door can be walked.
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:qa-gj10', now()) on conflict (firm_id) do nothing`);
  const person = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  moneyVisible((q) => sql(q), firm, "person", person);
  const probe = await api(staffToken, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD", caseId });
  const probeId = String(probe.body?.id ?? ""), probeCase = probeId ? sql(`select coalesce(case_id::text, '') from money_invoice where id = '${probeId}'`) : "";
  ok("GJ10 c8 (API): the firm's draft route takes the case (caseId) and keeps it, so a real invoice can reach the client's portal (CP1-PORTAL-PAY Question 1)",
    probe.status < 300 && probeCase === caseId, { status: probe.status, answer: probe.text.slice(0, 160), stored: probeCase || "(none)" });
  const d = await api(staffToken, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD" }), inv = String(d.body?.id ?? "");
  const caseByRoute = inv ? sql(`select coalesce(case_id::text, '') from money_invoice where id = '${inv}'`) : "";
  ok("GJ10 c8 setup: the firm's draft invoice for Client A is made through FO-7b's route (without a case: the route takes none)", d.status < 300 && !!inv, [d.status, d.text.slice(0, 200)]);
  if (inv && caseByRoute !== caseId) sql(`update money_invoice set case_id = '${caseId}' where id = '${inv}'`);   // the builder's own workaround, to walk on
  await api(staffToken, "POST", `/front-office/money/invoices/${inv}/lines`, { kind: "FEE", description: "Professional fee: application review (Sample)", unitMinor: 138500 });
  const iss = await api(staffToken, "POST", `/front-office/money/invoices/${inv}/issue`), number = String((iss.body?.invoice as { number?: string } | undefined)?.number ?? "");
  const emailed = await api(staffToken, "POST", `/front-office/money/invoices/${inv}/pay-link`), emailPath = new URL(String(emailed.body?.url ?? "http://x/")).pathname;
  ok("GJ10 c8 setup: the invoice is issued (INV-…, CAD 1,385.00) and its emailed pay link made", /^INV-/.test(number) && emailPath.startsWith("/money/pay/"), [iss.status, emailed.status, number]);
  // The client signs in BY SCREENS with the new password (c5) and finds the payment on Home.
  const c = await fresh(); await signInBy(c, email, NEW);
  await c.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).catch(() => undefined); await settled(c);
  const payRow = c.locator(`[data-portal-todo="${caseId}~pay:${inv}"]`);
  const rowText = (await payRow.innerText().catch(() => "")).replace(/\s+/g, " ");
  await c.screenshot({ path: join(SHOTS, "gj10-c8-home-pay.png"), fullPage: true });
  ok("GJ10 c8 (by screens): Home's To do shows \"Pay Invoice <number>\", \"To pay\" and \"Amount due CAD 1,385.00\"",
    (await payRow.count()) === 1 && rowText.includes(`Pay Invoice ${number}`) && rowText.includes("To pay") && rowText.includes("Amount due CAD 1,385.00"), rowText);
  for (const w of [375, 1440]) { const p = await fresh(w); await signInBy(p, email, NEW); await p.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).catch(() => undefined); await settled(p); await axe(p, "Home with a payment to-do", w);
    if (w === 375) { const h = (await p.locator(`[data-portal-todo="${caseId}~pay:${inv}"] [data-todo-door=pay]`).boundingBox())?.height ?? 0; ok("GJ10 c8: at 375 px the Pay button is at least 44 px tall", h >= 44, h); }
    await p.context().close(); }
  await payRow.locator("[data-todo-door=pay]").focus(); await c.keyboard.press("Enter");   // keyboard, as a person might
  await c.waitForURL(/\/money\/pay\//, { timeout: 30_000 }).catch(() => undefined);
  await c.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const portalPayPath = new URL(c.url()).pathname, shownN = await c.locator("[data-pay-number]").textContent().catch(() => null), shownDue = await c.locator("[data-pay-due]").textContent().catch(() => null);
  const payState = await c.locator("[data-pay-state]").first().getAttribute("data-pay-state").catch(() => null);
  await c.screenshot({ path: join(SHOTS, "gj10-c8-pay-page.png"), fullPage: true });
  ok("GJ10 c8 (by screens): Pay opens the no-login pay page for that invoice: the same number and \"CAD 1,385.00\" due, no password asked",
    portalPayPath.startsWith("/money/pay/") && shownN === number && shownDue === "CAD 1,385.00" && (await c.locator("input[type=password]").count()) === 0, { portalPayPath, shownN, shownDue, payState });
  for (const w of [375, 1440]) { const p = await fresh(w); await p.goto(`${BASE}${portalPayPath}`); await p.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined); await axe(p, "the pay page from the portal", w); await p.context().close(); }
  const e = await fresh(); await e.goto(`${BASE}${emailPath}`); await e.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok("GJ10 c8: the emailed link still opens the same invoice after the portal's Pay (number and amount due)",
    (await e.locator("[data-pay-number]").textContent().catch(() => null)) === number && (await e.locator("[data-pay-due]").textContent().catch(() => null)) === shownDue);
  // With no card account connected the page offers the firm's offline details (AG-6-49), never a dead button.
  const offlineWords = (await c.locator("[data-pay-offline]").innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("GJ10 c8: with no card account connected, the pay page says how to pay offline (no card button)", payState === "offline" && offlineWords.length > 10 && (await c.locator("[data-pay-card]").count()) === 0, offlineWords.slice(0, 200));
  // Stand-in (said, as j_61 does): an ACTIVE connected account with charges on, by SQL; onboarding needs the processor's key
  // and answers 503 on a local copy by design (card/account.ts). A fake account id, never a real one.
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${firm}', 'acct_qagj10${run.replace(/[^a-z0-9]/gi, "")}', 'ACTIVE', true, true, now())
    on conflict (firm_id) do update set status = 'ACTIVE', charges_enabled = true, payouts_enabled = true, updated_at = now()`);
  await c.reload(); await c.locator("[data-pay-card]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  // Pay by card on the copy's fake rail (no key, no network), like the client: the card button, then the test card's Pay.
  const cardBtn = c.locator("[data-pay-card]"), cardOffered = (await cardBtn.count()) > 0;
  let paidByCard = false, hosted = "";
  if (cardOffered) {
    await cardBtn.click();
    await c.waitForURL((u) => !u.pathname.startsWith("/money/pay/") || /fake-rail/.test(u.pathname), { timeout: 20_000 }).catch(() => undefined);
    hosted = new URL(c.url()).pathname.replace(/[0-9a-f]{20,}/g, "…");
    await c.screenshot({ path: join(SHOTS, "gj10-c8-card-page.png"), fullPage: true });
    await c.getByRole("button", { name: /^pay/i }).first().click({ timeout: 15_000 }).catch(() => undefined);
    for (let i = 0; i < 30 && !paidByCard; i++) { paidByCard = sql(`select count(*) from money_payment where invoice_id = '${inv}' and method = 'CARD' and amount_minor = 138500`) === "1"; if (!paidByCard) await c.waitForTimeout(1_000); }
    await c.waitForTimeout(1_500); await c.screenshot({ path: join(SHOTS, "gj10-c8-after-card.png"), fullPage: true });
  }
  const afterWords = (await c.locator("h1").first().textContent().catch(() => "")) ?? "";
  ok("GJ10 c8 (by screens): the client pays by card on the copy's fake rail; one CARD payment of 1,385.00 is recorded and the page says it was received",
    cardOffered && paidByCard, { cardOffered, hosted, paidByCard, afterWords, payState });
  if (!paidByCard) await api(staffToken, "POST", `/front-office/money/invoices/${inv}/payments`, { method: "E_TRANSFER", amountMinor: 138500, idempotencyKey: `qa-gj10-${run}` });
  await c.goto(home); await settled(c);
  ok("GJ10 c8: once paid, the payment to-do is gone from Home", (await payRow.count()) === 0);
  await e.reload(); await e.locator("[data-pay-state]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok("GJ10 c8: once paid, the emailed link no longer offers payment", (await e.locator("[data-pay-card]").count()) === 0 && (await e.locator("[data-pay-number]").count()) === 0, await e.locator("h1").first().textContent().catch(() => null));
  await e.context().close();
  // The signing door: CP1-PORTAL-SIGN (#6838) is not on main; record the to-do kinds the case offers (no verdict).
  const cTok = await c.evaluate(() => JSON.parse(sessionStorage.getItem("xr-portal-session") ?? "{}").token as string | undefined).catch(() => undefined);
  const kinds = ((await api(cTok ?? null, "GET", "/portal/todos")).body as { todos?: { kind: string; door?: string }[] } | null)?.todos?.map((t) => `${t.kind}/${t.door ?? "-"}`) ?? [];
  console.log(`data  to-do kinds/doors on the case now: ${[...new Set(kinds)].join(", ") || "(none)"}; agreement door = CP1-PORTAL-SIGN #6838, not on main`);
  await c.context().close();

  ok("GJ10 c7: no page error in the walk", errs.length === 0, errs.slice(0, 5));
  ok("GJ10 c7: the portal's pages called only /api/portal/* and /api/public/*, never x-actor", offPlane.length === 0, [...new Set(offPlane)].slice(0, 8));
} catch (e) {
  ok("GJ10 walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser.close().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
