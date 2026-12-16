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
//   c8 an agreement or a payment to-do: its door (CP1-PORTAL-SIGN, CP1-PORTAL-PAY) is not on main: recorded, not walked.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_gj10 4478 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj10 4478 stop' EXIT && tsx studio/tests/qa/check_qa_gj10_portal_screens.ts 4478 xr_studio_qa_gj10
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { recorder } from "../runtime/api.ts";
import { cp1Family, REP } from "../runtime/cp1-family.ts";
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

  // ------------------------------------------------------------------ c8 the doors not on main
  const kinds = ((await api(A.token, "GET", "/portal/todos")).body as { todos?: { kind: string }[] } | null)?.todos?.map((t) => t.kind) ?? [];
  console.log(`data  to-do kinds on the case (agreement and payment doors are CP1-PORTAL-SIGN #6838 and CP1-PORTAL-PAY, not on main): ${[...new Set(kinds)].join(", ") || "(session ended; read before the change above)"}`);

  ok("GJ10 c7: no page error in the walk", errs.length === 0, errs.slice(0, 5));
  ok("GJ10 c7: the portal's pages called only /api/portal/* and /api/public/*, never x-actor", offPlane.length === 0, [...new Set(offPlane)].slice(0, 8));
  void sql;
} catch (e) {
  ok("GJ10 walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser.close().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
