// FO-12s (R1.36; concept screens/fo-12s-automation r2 BR-3..BR-10; AG-2-31, AG-2-90, AG-2-91, AG-2-13b): the follow-ups,
// Message many and lead assignment screens, walked in a browser on an isolated copy (its own database and port, never
// :4400), keyboard only where a person would type, with the API and the database read underneath. A pass and a fail each:
//   BR-3 Add to follow-up: reached by Tab, chosen by Space, added by Enter on an open lead; fail: a closed lead offers no
//        Add to follow-up and says why; the server refuses it too (409 NOT_OPEN).
//   BR-4 Enrolled in: a consenting person's message 1 reads Sent, the others Queued with a due time; fail: no consent →
//        "Skipped: no consent".
//   BR-5 Message many on Leads for the Case Manager; fail: with the search box in use it is off and says why; the Case
//        Officer has no button and the server refuses (403).
//   BR-6 the preview counts and names before any send; fail: an empty subject is refused on its field and nothing sends.
//   BR-7 WhatsApp is not offered and the dialog says why.
//   BR-8 the results page counts; the Sales menu lists the send; fail: another firm's or a made-up send reads not found.
//   BR-9 assignment: the Owner adds a round-robin web-form rule with two people (saved underneath) and switches it off;
//        fail: round robin with nobody ticked is refused on the form and nothing is saved; the Case Officer sees no menu
//        entry and the page says who sets it; the firm's catch-all shows read-only.
//   BR-10 axe-core (WCAG 2.2 A/AA) at 375, 1024 and 1440 px on each new screen with no sideways scroll; no page error.
//   FO-12s-f1 (R1.36 clause 2; concept screens/R1.36-c2-preview-people r2 BR-2..BR-4, BR-6): the promise line; a lead
//        joining after the preview → the list-changed words, focus on Preview; Preview again, Send → only those named;
//        fails: changed words keep today's line; a lost answer then a 409 keeps the doubt words.
// Sample rows only; US$0, no model call; live AI and live sending off. Screenshots (deviceScaleFactor 1) in
// product/screens/fo-12s-automation/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo12s 4673 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo12s_automation_browser.ts 4673 xr_studio_fo12s
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { MARKETING_FREQUENCY } from "../api/src/front-office/automation/recipes/library.ts";
import { auditEvent, platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { writeSetting } from "../api/src/platform/settings.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { systemClock } from "../ports/clock.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4673), process.argv[3] ?? "xr_studio_fo12s"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "fo-12s-automation", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36).slice(-6), SOURCE = `FO-12s check ${run}`, RECIPE = "fo.going_cold";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
async function api(method: string, path: string, token?: string, body?: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
}
const seen = (l: Locator, ms = 15_000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);
async function until<T>(read: () => Promise<T>, want: (v: T) => boolean, ms = 30_000): Promise<T> {
  const t = Date.now(); let v = await read();
  while (!want(v) && Date.now() - t < ms) { await pause(1_000); v = await read(); }
  return v;
}

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const firm = (await db.platformFirm.findFirst({ where: { key: "sample-firm" }, select: { id: true } }))!;
await db.msgFirm.upsert({ where: { firmId: firm.id }, create: { firmId: firm.id }, update: {} });
const tokenOf = async (actorId: string) => {
  const t = (await api("POST", "/platform/session/local", undefined, { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string | undefined;
  if (!t) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local)`); process.exit(2); }
  return t;
};
const OWNER = await tokenOf("user-R"), CM = await tokenOf("user-T"), CO = await tokenOf("user-O");
const addLead = async (given: string) => (await api("POST", "/front-office/leads", CM, { requestId: crypto.randomUUID(), givenNames: given, familyName: "Check", email: `${given.toLowerCase()}.${run}@fo12s.example`, source: SOURCE })).body as { id: string; number: string; person: { id: string; email: string } };
const [yes, no, shut] = [await addLead("Yara"), await addLead("Noel"), await addLead("Shea")];
const consent = new ConsentStore(auditEvent, systemClock);
const wording = await db.$transaction((t) => consent.publishWording(t as never, { firmId: firm.id, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:fo12s" }));
await db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: yes.person.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
// The close reason a person picks in the Close panel (the firm's seeded LEAD_CLOSE reasons).
const reason = await db.foReason.findFirst({ where: { firmId: firm.id, kind: "LEAD_CLOSE", active: true, isSystem: false }, select: { id: true } });
const closed = await api("POST", `/front-office/leads/${shut.id}/close`, CM, { reasonId: reason?.id });
await api("POST", `/front-office/automation/recipes/${RECIPE}/on`, OWNER, {});
ok("FO-12s setup: three Sample leads of the Case Manager (Yara with marketing consent, Noel without, Shea closed); Going-cold follow-up on",
  !!yes?.id && !!no?.id && (closed.status < 300 || (await db.foLead.count({ where: { id: shut.id, state: "CLOSED" } })) === 1), { closed: closed.status });
const shutClosed = (await db.foLead.count({ where: { id: shut.id, state: "CLOSED" } })) === 1;

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const errs: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", locale: "en-CA" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`FO-12s BR-10 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const fits = async (p: Page, what: string, shot: string) => {
  const r: boolean[] = [];
  for (const width of [375, 1024, 1440]) { await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(250); r.push(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await axe(p, `${what} at ${width} px`); await p.screenshot({ path: join(SHOTS, `fo12s-${shot}-${width}.png`), fullPage: true }); }
  await p.setViewportSize({ width: 1440, height: 900 });
  ok(`FO-12s BR-10: ${what}: no sideways page scroll at 375, 1024 and 1440 px`, r.every(Boolean), r);
};
const reach = async (p: Page, target: Locator, max = 250) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return true; await p.keyboard.press("Tab"); }
  return false;
};
const followUps = (p: Page) => p.locator("[data-follow-ups]");
const openLead = async (p: Page, id: string) => { await p.goto(`${BASE}/front-office/leads/${id}`); return seen(followUps(p).locator("[data-follow-ups-ready]"), 30_000); };
const stepState = (p: Page, n: number) => followUps(p).locator(`[data-run="${RECIPE}"]`).first().locator(`[data-step="${n}"] [data-step-state]`).innerText().then((t) => t.trim(), () => "");

try {
  // ---------------------------------------------------------------------------------------------- BR-3, BR-4
  const cm = await tab(CM);
  await openLead(cm, yes.id);
  const opener = followUps(cm).getByRole("button", { name: "Add to follow-up" });
  const byTab = await reach(cm, opener);
  await cm.keyboard.press("Enter");
  const dlg = cm.getByRole("dialog", { name: "Add to follow-up" });
  await seen(dlg);
  const focusedRadio = await cm.evaluate(() => (document.activeElement as HTMLInputElement | null)?.type === "radio");
  await cm.keyboard.press("Space");   // the first follow-up (Going-cold) is chosen
  await fits(cm, "the Add to follow-up dialog", "add-dialog");
  const addBtn = dlg.getByRole("button", { name: "Add" });
  await reach(cm, addBtn, 20); await cm.keyboard.press("Enter");
  const said = await seen(followUps(cm).locator("[data-follow-up-said]"));
  const focusBack = await cm.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
  ok("FO-12s BR-3 pass: keyboard only, Tab reaches Add to follow-up, Space chooses Going-cold, Enter adds; the lead says so and focus returns to the button",
    byTab && focusedRadio && said && focusBack === "Add to follow-up", { byTab, focusedRadio, said, focusBack });
  if (shutClosed) {
    await openLead(cm, shut.id);
    const why = await followUps(cm).locator("[data-follow-up-why-not]").innerText().catch(() => "");
    const server = await api("POST", `/front-office/automation/leads/${shut.id}/follow-up`, CM, { recipeKey: RECIPE });
    ok("FO-12s BR-3 fail: a closed lead offers no Add to follow-up and says why; the server refuses it (409 NOT_OPEN)",
      (await followUps(cm).getByRole("button", { name: "Add to follow-up" }).count()) === 0 && /not open/.test(why) && server.status === 409 && server.body?.code === "NOT_OPEN", { why, status: server.status });
  } else ok("FO-12s BR-3 fail: the closed lead could not be set up", false);
  await openLead(cm, no.id);
  await followUps(cm).getByRole("button", { name: "Add to follow-up" }).click();
  await cm.getByRole("dialog", { name: "Add to follow-up" }).getByLabel("Going-cold follow-up").check();
  await cm.getByRole("dialog", { name: "Add to follow-up" }).getByRole("button", { name: "Add" }).click();
  await seen(followUps(cm).locator("[data-follow-up-said]"));
  const sent = await until(async () => { await openLead(cm, yes.id); return stepState(cm, 1); }, (t) => t === "Sent");
  const queued = await stepState(cm, 2), due = await followUps(cm).locator(`[data-run="${RECIPE}"] [data-step="2"]`).innerText().catch(() => "");
  ok("FO-12s BR-4 pass: Enrolled in shows Yara's message 1 Sent and message 2 Queued with its due time", sent === "Sent" && queued === "Queued" && /due /.test(due), { sent, queued, due });
  await fits(cm, "the lead's Follow-ups section", "lead-follow-ups");
  const skipped = await until(async () => { await openLead(cm, no.id); return stepState(cm, 1); }, (t) => t.startsWith("Skipped"));
  ok('FO-12s BR-4 fail: Noel (no consent) reads "Skipped: no consent"', skipped === "Skipped: no consent", skipped);

  // ---------------------------------------------------------------------------------------------- BR-5..BR-8
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  const mmButton = cm.getByRole("button", { name: "Message many" });
  await cm.getByPlaceholder("Search by name or number").fill("Yara");
  const blocked = await cm.locator("[data-mm-blocked]").innerText().catch(() => "");
  ok("FO-12s BR-5 fail: with the search box in use, Message many is off and says why", (await mmButton.isDisabled()) && /Clear the search and custom-field filters/.test(blocked), blocked);
  await cm.getByPlaceholder("Search by name or number").fill("");
  ok("FO-12s BR-5 pass: the Case Manager has Message many on Leads, on once the search is cleared", (await mmButton.count()) === 1 && !(await mmButton.isDisabled()));
  // Break r2 m2: while the leads list has failed to load, no list is shown, so Message many is off and says why.
  await cm.route("**/api/front-office/leads?view=*", (route) => route.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Sample failure" }) }));
  await cm.reload();
  const failWords = await until(async () => cm.locator("[data-mm-blocked]").innerText().catch(() => ""), (t) => /no list is shown/.test(t), 30_000);   // the list query retries before it fails
  ok("FO-12s BR-5 fail (break r2 m2): with the leads list failed, Message many is off and says no list is shown", (await mmButton.isDisabled()) && /no list is shown/.test(failWords), failWords);
  await cm.unroute("**/api/front-office/leads?view=*");
  await cm.reload(); await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  // Review r1 I2: a preview never outlives a Cancel: reopened, the dialog is fresh and Send is off.
  await mmButton.click();
  const mm = cm.getByRole("dialog", { name: "Message many" });
  await mm.getByLabel("Subject").fill(`Old ${run} (Sample)`); await mm.getByLabel("Message").fill("Old words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.getByRole("button", { name: "Cancel" }).click(); await mm.waitFor({ state: "hidden" });
  await mmButton.click();
  ok("FO-12s BR-6 fail (review r1 I2): after Cancel and reopen there is no preview, the words are empty and Send is off",
    (await mm.locator("[data-mm-line]").count()) === 0 && (await mm.getByLabel("Subject").inputValue()) === "" && (await mm.locator("[data-mm-send]").isDisabled()));
  ok("FO-12s BR-7: WhatsApp is not offered and the dialog says why", /WhatsApp is not connected for your firm, so only email is offered\./.test(await mm.locator("[data-mm-whatsapp]").innerText().catch(() => "")));
  await mm.getByLabel("Message").fill("Hello {{ first_name }}, news from {{ firm_name }}. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click();
  const subjectErr = await seen(mm.getByText("This is required."));   // the server's words for the field (PF-28)
  ok("FO-12s BR-6 fail: an empty subject is refused on its field (the server's words) and no send exists",
    subjectErr && (await mm.locator("[data-mm-send]").isDisabled()) && (await db.autoBulkSend.count({ where: { firmId: firm.id, body: { contains: "news from" } } })) === 0);
  await mm.getByLabel("Subject").fill(`Check ${run} (Sample)`);
  await mm.getByRole("button", { name: "Preview" }).click();
  await seen(mm.locator("[data-mm-line]"));
  const line = (await mm.locator("[data-mm-line]").innerText()).trim();
  const names = await mm.locator("[data-mm-person]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-mm-person")}: ${(e.querySelector("[data-mm-reason]")?.textContent ?? "").trim()}`));
  await fits(cm, "the Message many dialog with its preview", "mm-preview");
  ok('FO-12s BR-6 pass: the preview counts and names before any send ("Will send to 0, skipped 3" with each reason; Yara over the limit after the follow-up, Noel no consent, Shea\'s closed lead off the open list)',
    /^Will send to \d+, skipped \d+/.test(line) && names.some((n) => n.startsWith("Noel Check: No consent")) && (await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { contains: run } } })) === 0, { line, names });
  const willSend = Number(/^Will send to (\d+)/.exec(line)?.[1] ?? "0");
  if (willSend > 0) {
    await mm.locator("[data-mm-send]").click();
    await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  } else {
    // Everyone skipped: Send stays off (nothing to send). A fresh consenting lead makes the send real.
    ok("FO-12s BR-6: with everyone skipped, Send stays off and the dialog says nobody will get it", (await mm.locator("[data-mm-send]").isDisabled()) && (await seen(mm.locator("[data-mm-nobody]"))));
    await cm.keyboard.press("Escape");
    const zed = await addLead("Zed");
    await db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: zed.person.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
    await cm.reload(); await seen(cm.locator(`[data-lead-row="${zed.number}"]`), 30_000);
    await mmButton.click();
    await mm.getByLabel("Subject").fill(`Check ${run} (Sample)`); await mm.getByLabel("Message").fill("Hello {{ first_name }}. (Sample)");
    await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
    await mm.locator("[data-mm-send]").click();
    await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  }
  const count = (k: string) => cm.locator(`[data-mm-total="${k}"] [data-mm-count]`).innerText().then((t) => Number(t.trim()), () => -1);
  const sentN = await until(() => count("sent"), (n) => n >= 1, 45_000);
  await fits(cm, "the Message many results page", "mm-results");
  ok("FO-12s BR-8 pass: the results page counts sent and skipped and lists each person", sentN === 1 && (await count("skipped")) >= 2 && (await cm.locator("[data-mm-recipient]").count()) >= 3, { sentN, skipped: await count("skipped") });
  await cm.getByRole("navigation", { name: "Sales" }).getByRole("link", { name: "Message many" }).click();
  ok("FO-12s BR-8: Sales › Message many lists the send", await seen(cm.locator("[data-mm-send-row]", { hasText: run })));
  await cm.goto(`${BASE}/front-office/message-many/00000000-0000-4000-8000-000000000000`);
  ok("FO-12s BR-8 fail: a send that is not the reader's reads not found", await seen(cm.getByRole("heading", { name: "Send not found" })));
  // Break r1 M2 and r2 M1: the first Send's answer is lost (the server sent it). The dialog says "could not confirm", never
  // "Not sent", and locks the words and Preview, so the click cannot be forgotten: Send again repeats the same request id
  // and makes no second send. A later, deliberate send with new words (a fresh dialog) is a second send with a new id.
  // The firm's frequency limit is widened first (a firm setting, Sample) so a second send could reach the same people.
  await writeSetting(db, { firmId: firm.id, key: MARKETING_FREQUENCY.key, value: { messages: 50, days: 1 }, by: "seed:fo12s", workspaceId: await platformAuditWorkspaceId(db), reason: "FO-12s check: two sends to the same people" });
  const ids: string[] = [];
  let dropped = false;
  await cm.route("**/api/front-office/message-many", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    ids.push(String((route.request().postDataJSON() as { requestId?: string }).requestId));
    if (!dropped) { dropped = true; await route.fetch(); return route.abort("connectionreset"); }
    return route.continue();
  });
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Lost ${run} (Sample)`); await mm.getByLabel("Message").fill("First words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.locator("[data-mm-send]").click();
  const lostWords = await mm.getByText("We could not confirm the send").innerText({ timeout: 15_000 }).catch(() => "");
  const locked = { preview: await mm.locator("[data-mm-preview]").isDisabled(), subject: !(await mm.getByLabel("Subject").isEditable()), send: await mm.locator("[data-mm-send]").isEnabled(), close: await mm.locator("[data-mm-close]").innerText() };
  ok('FO-12s BR-6 fail (break r2 M1): after a lost answer the words and Preview are locked; only Send again or "Close and check" remain',
    !!lostWords && !/Not sent/.test(lostWords) && locked.preview && locked.subject && locked.send && locked.close === "Close and check", { lostWords, locked });
  // Review r3 N1: Escape on the locked dialog opens Sales › Message many, which says the send was not confirmed and lists it
  // (the server made it). The same words sent again from a new opening are FO-12s-f1's (the server's word on a repeat).
  await cm.keyboard.press("Escape");
  await cm.waitForURL(/\/front-office\/message-many$/, { timeout: 15_000 }).catch(() => undefined);
  const listed = await seen(cm.locator("[data-mm-send-row]", { hasText: `Lost ${run}` }), 15_000), note = await seen(cm.locator("[data-mm-unconfirmed]"));
  const atHeading = await cm.evaluate(() => document.activeElement?.tagName === "H1");
  const lost = await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { startsWith: `Lost ${run}` } } });
  ok("FO-12s BR-6 fail (review r3 N1): Escape on the locked dialog opens Sales › Message many, focus on its heading, saying the send was not confirmed and listing it (one send)",
    /\/front-office\/message-many$/.test(cm.url()) && listed && note && atHeading && lost === 1 && ids.length === 1, { url: cm.url(), listed, note, atHeading, lost, ids });
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Second ${run} (Sample)`); await mm.getByLabel("Message").fill("Second words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await until(async () => mm.locator("[data-mm-send]").isEnabled(), (v) => v, 15_000);
  await mm.locator("[data-mm-send]").click();
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  await cm.unroute("**/api/front-office/message-many");
  const both = await db.autoBulkSend.findMany({ where: { firmId: firm.id, OR: [{ subject: { startsWith: `Lost ${run}` } }, { subject: { startsWith: `Second ${run}` } }] }, select: { subject: true } });
  ok("FO-12s BR-6 pass: a later send with new words is a second send with a new request id",
    ids.length === 2 && ids[1] !== ids[0] && both.length === 2, { ids, both: both.map((b) => b.subject) });
  // Break r3 M1: while a slow Send is in flight the dialog does not close (Escape, Cancel); it says it is sending, then
  // opens the results once the server answers: one send.
  await cm.route("**/api/front-office/message-many", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await new Promise((r) => setTimeout(r, 4_000)); return route.continue();
  });
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Slow ${run} (Sample)`); await mm.getByLabel("Message").fill("Slow words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.locator("[data-mm-send]").click();
  await seen(mm.locator("[data-mm-sending]"), 3_000);
  await cm.keyboard.press("Escape");
  await mm.locator("[data-mm-close]").click({ timeout: 2_000 }).catch(() => undefined);
  const heldOpen = await mm.isVisible() && await mm.locator("[data-mm-sending]").isVisible();
  const focusOn = await cm.evaluate(() => document.activeElement?.hasAttribute("data-mm-sending") ?? false);
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  await cm.unroute("**/api/front-office/message-many");
  const slow = await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { startsWith: `Slow ${run}` } } });
  ok("FO-12s BR-6 fail (break r3 M1): a Send in flight keeps the dialog open through Escape and Cancel, focus on its Sending line; then one send and its results",
    heldOpen && focusOn && slow === 1 && /\/message-many\/[0-9a-f-]{36}$/.test(cm.url()), { heldOpen, focusOn, slow, url: cm.url() });
  // Review r3 N1, break r3 m2: a 503 with a problem body is not a confirmed answer: the words and Preview stay locked and the
  // server's detail is not shown; a later 4xx (a gateway's) does not unlock them; Send again then makes one send.
  let gate = 0; const gateIds: string[] = [];
  await cm.route("**/api/front-office/message-many", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    gate++; gateIds.push(String((route.request().postDataJSON() as { requestId?: string }).requestId));
    if (gate === 1) return route.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Internal detail 503", detail: "Internal detail 503" }) });
    if (gate === 2) return route.fulfill({ status: 429, contentType: "application/problem+json", body: JSON.stringify({ title: "Slow down", detail: "Slow down" }) });
    return route.continue();
  });
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Gate ${run} (Sample)`); await mm.getByLabel("Message").fill("Gate words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.locator("[data-mm-send]").click();
  const gateWords = await mm.getByText("We could not confirm the send").innerText({ timeout: 15_000 }).catch(() => "");
  const lock503 = await mm.locator("[data-mm-preview]").isDisabled() && !(await mm.getByLabel("Subject").isEditable());
  const leak503 = /Internal detail/.test((await mm.textContent()) ?? "");
  await mm.locator("[data-mm-send]").click();
  await until(async () => gate, (g) => g >= 2, 10_000);
  await cm.waitForTimeout(500);
  const lock429 = await mm.locator("[data-mm-preview]").isDisabled() && !(await mm.getByLabel("Subject").isEditable());
  await mm.locator("[data-mm-send]").click();
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  await cm.unroute("**/api/front-office/message-many");
  const gated = await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { startsWith: `Gate ${run}` } } });
  ok("FO-12s BR-6 fail (review r3 N1, break r3 m2): a 503 with a body and then a 429 keep the words and Preview locked, no detail shown; Send again repeats the same request id: one send",
    !!gateWords && !leak503 && lock503 && lock429 && gated === 1 && gateIds.length === 3 && new Set(gateIds).size === 1, { gateWords, leak503, lock503, lock429, gated, gateIds });
  // ---------------------------------------------------------------------------------------------- FO-12s-f1 (R1.36 clause 2)
  // Concept screens/R1.36-c2-preview-people r2: Send goes only to the people the preview named. BR-4 the promise line;
  // BR-3 a lead joining after the preview → the list-changed words, focus on Preview, Send off, nothing written; Preview
  // again by keyboard → the new counts; Send → only those named; BR-6 Close and check lists it. Fails: changed words keep
  // today's line; a lost answer then a 409 keeps the doubt words (Preview locked), focus on Close and check.
  const consentFor = (personId: string) => db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
  const focused = (attr: string) => cm.evaluate((a) => document.activeElement?.hasAttribute(a) ?? false, attr);
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Joined ${run} (Sample)`); await mm.getByLabel("Message").fill("Joined words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  const promise = await mm.locator("[data-mm-reread]").innerText().catch(() => "");
  ok("FO-12s-f1 BR-4 pass: the promise line says Send goes only to the people named here, and a join or leave asks for a new preview",
    /^Send goes only to the people named here as getting it\. If anyone joins or leaves the list first, you will be asked to preview again\. Anyone who stops being reachable before sending \(consent, quiet, frequency limit\) is skipped and counted on the results page\.$/.test(promise.trim()), promise);
  ok('FO-12s-f1 BR-4 fail: the old promise "The list is read again when you press Send" is gone', !/read again when you press Send|anyone who joined it since/.test((await mm.textContent()) ?? ""));
  const before1 = Number(/^Will send to (\d+)/.exec((await mm.locator("[data-mm-line]").innerText()).trim())?.[1] ?? "-1");
  const jo = await addLead("Jo"); await consentFor(jo.person.id);   // joins the list after the preview
  await until(async () => mm.locator("[data-mm-send]").isEnabled(), (v) => v, 15_000);
  await cm.setViewportSize({ width: 375, height: 900 });   // break r1 minor 2: the reason must be in view on a phone
  await mm.locator("[data-mm-send]").focus(); await cm.keyboard.press("Enter");
  const changedLine = await mm.locator("[data-mm-list-changed]").innerText({ timeout: 15_000 }).catch(() => "");
  await until(() => focused("data-mm-preview"), (v) => v, 5_000);
  const inView = await until(() => mm.locator("[data-mm-list-changed]").evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), (v) => v, 3_000);
  await cm.setViewportSize({ width: 1440, height: 900 });
  ok("FO-12s-f1 BR-3 (break r1 minor 2): at 375 px the list-changed line is scrolled into view when focus moves to Preview", inView);
  const joinedState = { focusPreview: await focused("data-mm-preview"), sendOff: await mm.locator("[data-mm-send]").isDisabled(), sends: await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { startsWith: `Joined ${run}` } } }) };
  ok("FO-12s-f1 BR-3 pass (QA-895): a lead joins after the preview → Send says the list changed, focus on Preview, Send off, nothing sent",
    changedLine.trim() === "The list changed since your preview. Preview again to see who gets it now." && joinedState.focusPreview && joinedState.sendOff && joinedState.sends === 0, { changedLine, joinedState });
  await fits(cm, "the Message many dialog, list changed (FO-12s-f1 state B)", "mm-list-changed");
  await mm.locator("[data-mm-preview]").focus(); await cm.keyboard.press("Enter");   // keyboard only: Preview again
  const after1 = await until(async () => Number(/^Will send to (\d+)/.exec((await mm.locator("[data-mm-line]").innerText().catch(() => "")).trim())?.[1] ?? "-1"), (n) => n === before1 + 1, 15_000);
  ok("FO-12s-f1 BR-3 pass: Preview again (keyboard) names the joiner and counts one more; the list-changed line is gone",
    after1 === before1 + 1 && await seen(mm.locator(`[data-mm-person="Jo Check"]`)) && (await mm.locator("[data-mm-list-changed]").count()) === 0, { before1, after1 });
  await mm.locator("[data-mm-send]").focus(); await cm.keyboard.press("Enter");
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  const joinedSend = await db.autoBulkSend.findFirst({ where: { firmId: firm.id, subject: { startsWith: `Joined ${run}` } }, select: { id: true, recipientCount: true, recipients: { select: { partyId: true, sendState: true, eligibility: true } } } });
  ok("FO-12s-f1 BR-2 pass: Send after the new preview goes to exactly the people it named as getting it (the joiner included)",
    joinedSend?.recipientCount === after1 && joinedSend.recipients.filter((r) => r.eligibility === "ELIGIBLE").length === after1 && joinedSend.recipients.some((r) => r.partyId === jo.person.id && r.eligibility === "ELIGIBLE"), joinedSend);
  await cm.getByRole("navigation", { name: "Sales" }).getByRole("link", { name: "Message many" }).click();
  ok("FO-12s-f1 BR-6: Sales › Message many lists the send at once", await seen(cm.locator("[data-mm-send-row]", { hasText: `Joined ${run}` })));
  // Fail: words changed after the preview keep today's line, never the list one.
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  await seen(cm.locator(`[data-lead-row="${yes.number}"]`), 30_000);
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Words ${run} (Sample)`); await mm.getByLabel("Message").fill("Words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.getByLabel("Subject").fill(`Words ${run} edited (Sample)`);
  const wordsLine = await mm.locator("[data-mm-again]").innerText({ timeout: 5_000 }).catch(() => "");
  ok("FO-12s-f1 BR-3 fail: words changed after the preview keep today's line, not the list-changed one",
    wordsLine.trim() === "The message or the list changed since the preview. Preview again before you send." && (await mm.locator("[data-mm-list-changed]").count()) === 0, wordsLine);
  await mm.getByRole("button", { name: "Cancel" }).click(); await mm.waitFor({ state: "hidden" });
  // Fail: the first Send's answer is lost before the server got it, a lead joins, Send again → the server's 409: the doubt
  // words stay (Preview is locked: the first click's fate is not known), never the list line; focus on Close and check.
  let lostOnce = false;
  await cm.route("**/api/front-office/message-many", async (route) => {
    if (route.request().method() !== "POST" || lostOnce) return route.continue();
    lostOnce = true; return route.abort("connectionreset");
  });
  await mmButton.click();
  await mm.getByLabel("Subject").fill(`Doubt ${run} (Sample)`); await mm.getByLabel("Message").fill("Doubt words. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await seen(mm.locator("[data-mm-line]"));
  await mm.locator("[data-mm-send]").click();
  await seen(mm.getByText("We could not confirm the send"), 15_000);
  const ed = await addLead("Ed"); await consentFor(ed.person.id);
  await mm.locator("[data-mm-send]").click();
  await until(() => focused("data-mm-close"), (v) => v, 10_000);
  const doubtState = { doubt: await mm.getByText("We could not confirm the send").count(), listLine: await mm.locator("[data-mm-list-changed]").count(), again: await mm.locator("[data-mm-again]").count(),
    focusClose: await focused("data-mm-close"), close: await mm.locator("[data-mm-close]").innerText(), previewLocked: await mm.locator("[data-mm-preview]").isDisabled(), sends: await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { startsWith: `Doubt ${run}` } } }) };
  await cm.unroute("**/api/front-office/message-many");
  ok("FO-12s-f1 BR-3 fail (challenge m1): after a lost answer a 409 keeps the doubt words and Close and check (focused), never the list line; nothing sent",
    doubtState.doubt === 1 && doubtState.listLine === 0 && doubtState.again === 0 && doubtState.focusClose && doubtState.close === "Close and check" && doubtState.previewLocked && doubtState.sends === 0, doubtState);
  await cm.keyboard.press("Escape");
  await cm.waitForURL(/\/front-office\/message-many$/, { timeout: 15_000 }).catch(() => undefined);
  await writeSetting(db, { firmId: firm.id, key: MARKETING_FREQUENCY.key, value: { messages: 1, days: 7 }, by: "seed:fo12s", workspaceId: await platformAuditWorkspaceId(db), reason: "FO-12s check: the Sample limit back" });

  // Review r1 I1: a saved view the page cannot apply shows no leads, so Message many is off and says why.
  const colleague = ((await api("GET", "/front-office/leads/assignees", CM)).body?.assignees ?? []).find((a: { staffId: string; displayName: string }) => a.displayName)?.staffId as string | undefined;
  const view = await api("POST", "/platform/saved-views", CM, { requestId: crypto.randomUUID(), list: "fo.sales.leads", name: `Owner view ${run}`, filter: { view: "mine", owner: colleague } });
  await cm.goto(`${BASE}/front-office/leads?saved=${view.body?.id}&view=mine&owner=${colleague}`);
  const nothing = await seen(cm.locator("[data-view-nothing]"), 20_000);
  const offWords = await cm.locator("[data-mm-blocked]").innerText().catch(() => "");
  ok("FO-12s BR-5 fail (review r1 I1): with a saved view that shows no leads, Message many is off and says no list is shown",
    view.status < 300 && nothing && (await cm.getByRole("button", { name: "Message many" }).isDisabled()) && /no list is shown/.test(offWords), { view: view.status, nothing, offWords });
  const co = await tab(CO);
  await co.goto(`${BASE}/front-office/message-many`);
  ok("FO-12s BR-8 fail (review r1 N1): the Case Officer opening Message many directly reads who may send it, with no Try again",
    await seen(co.getByText("Message many is for the people your firm lets send it")) && (await co.getByRole("button", { name: "Try again" }).count()) === 0);
  await co.goto(`${BASE}/front-office/leads?view=all`);
  await seen(co.getByRole("heading", { name: "Leads" }), 30_000); await co.waitForTimeout(500);
  const coPreview = await api("POST", "/front-office/message-many/preview", CO, { listKind: "fo.sales.leads", filter: {}, channel: "EMAIL", templateKey: "fo.message_many", subject: "x", body: "y" });
  ok("FO-12s BR-5 fail: the Case Officer has no Message many button or menu entry and the server refuses (403)",
    (await co.getByRole("button", { name: "Message many" }).count()) === 0 && (await co.getByRole("link", { name: "Message many" }).count()) === 0 && coPreview.status === 403, coPreview.status);

  // Review r1 N2: the prospect page has the same section; Engage Yara's lead and read it there.
  const engaged = await api("POST", `/front-office/leads/${yes.id}/engage`, CM);
  if (engaged.body?.id) {
    await cm.goto(`${BASE}/front-office/prospects/${engaged.body.id}`);
    ok("FO-12s BR-4: a prospect page has the Follow-ups section with Add to follow-up", await seen(followUps(cm).locator("[data-follow-ups-ready]"), 30_000) && (await followUps(cm).getByRole("button", { name: "Add to follow-up" }).count()) === 1);
  } else ok("FO-12s BR-4: Yara's lead could be engaged for the prospect page", false, engaged.status);

  // ---------------------------------------------------------------------------------------------- BR-9 assignment
  const owner = await tab(OWNER);
  await owner.goto(`${BASE}/front-office/leads`);
  await owner.getByRole("navigation", { name: "Sales" }).getByRole("link", { name: "Lead assignment" }).click();
  ok("FO-12s BR-9: the Owner finds Settings › Lead assignment; the firm's catch-all shows read-only as its own first row",
    await seen(owner.getByRole("heading", { name: "Lead assignment" }), 30_000) && await seen(owner.locator("[data-rule-sharing]")) && (await owner.locator("[data-rule-sharing] button").count()) === 0);
  const rulesBefore = await db.foAssignmentRule.count({ where: { firmId: firm.id } });
  await owner.getByRole("button", { name: "Add a rule" }).click();
  const add = owner.getByRole("dialog", { name: "Add a rule" });
  await add.getByLabel("Door").selectOption("WEB_FORM");
  await add.locator('[data-rule-strategy="ROUND_ROBIN"]').check();
  await add.getByRole("button", { name: "Save rule" }).click();
  ok("FO-12s BR-9 fail: round robin with nobody ticked is refused on the form and nothing is saved",
    await seen(add.getByText("Tick at least one person.")) && (await db.foAssignmentRule.count({ where: { firmId: firm.id } })) === rulesBefore);
  const people = add.locator("[data-rule-among]");
  const n = await people.count();
  for (let i = 0; i < Math.min(2, n); i++) await people.nth(i).check();
  await fits(owner, "the Add a rule dialog", "rule-dialog");
  await add.getByRole("button", { name: "Save rule" }).click();
  const saved = await seen(owner.locator('[data-rule="WEB_FORM:ANY"] [data-rule-state]', { hasText: "On" }));
  const row = await db.foAssignmentRule.findFirst({ where: { firmId: firm.id, criteriaKey: "WEB_FORM:ANY" }, select: { strategy: true, eligibleStaffIds: true, active: true } });
  ok("FO-12s BR-9 pass: a round-robin web-form rule with two people is saved (On); underneath ROUND_ROBIN with both", n >= 2 && saved && row?.strategy === "ROUND_ROBIN" && row.eligibleStaffIds.length === 2 && row.active, { n, row });
  await fits(owner, "the Lead assignment page", "assignment");
  await owner.locator('[data-rule="WEB_FORM:ANY"]').getByRole("button", { name: /Switch off/ }).click();
  ok("FO-12s BR-9: Switch off says where new leads go and the rule is off underneath",
    await seen(owner.locator('[data-rule="WEB_FORM:ANY"] [data-rule-state]', { hasText: "Off" })) && (await db.foAssignmentRule.findFirst({ where: { firmId: firm.id, criteriaKey: "WEB_FORM:ANY" }, select: { active: true } }))?.active === false);
  await co.goto(`${BASE}/front-office/settings/assignment`);
  ok("FO-12s BR-9 fail: the Case Officer has no Lead assignment entry and the page says who sets it",
    await seen(co.getByText("Lead assignment is set by your firm's Owner or Admin.")) && (await co.getByRole("navigation", { name: "Sales" }).getByRole("link", { name: "Lead assignment" }).count()) === 0 && (await api("GET", "/front-office/assignment-rules", CO)).status === 403);

  ok("FO-12s BR-10: no page error on any screen", errs.length === 0, errs.slice(0, 5));
} finally {
  await api("POST", `/front-office/automation/recipes/${RECIPE}/off`, OWNER, {});
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
