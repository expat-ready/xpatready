// qa (R1.36 "Simple automation, message many with consent", capability walk 6 Dec, Lead 38's ask): a person's walk of the
// FO-12s screens on main, independent of j_36 (other people, other words, other edges). An isolated copy only (never :4400),
// live AI off, live sending off (the local email adapter: the fake mail port), US$0. Run with HEADED=1 under a display for
// the headed walk, then headless twice. The server has no clock a walk can move (ClockPort is wired to systemClock), so
// "at its time" for later messages is proved by check_pf20_engine's FakeClock (DW1); here a lead's or prospect's age for
// the going-cold mark is set underneath (a lead's arrived_at moved back; a prospect's stage moves are write-once), said in the log.
//   R1.36-W1 going-cold mark on a lead (aged: "Going cold"; fresh: "Not going cold ... from <date>")
//   R1.36-W2 the going-cold mark (not cold: engaged today) and Add to follow-up on a prospect page; Enrolled in shows the run
//   R1.36-W3 roles: the Case Officer sees Add to follow-up (BR-3) and Cancel enrols nothing; no Message many; no recipe off by API for Case Officer or Case Manager
//   R1.36-W4 Add to follow-up: double click makes one run; reload with the dialog open adds nothing
//   R1.36-W5 Message many: preview names who gets it and who is skipped and why (a non-Latin name among them); Send twice
//            quickly makes one send; results count sent and skipped; underneath only consenting people got mail
//   R1.36-W6 switching the recipe off cancels the queued messages of the lead and the prospect (screens and database)
//   R1.36-W7 400 and 1024 px: no sideways scroll on the lead's Follow-ups and the Message many dialog; axe at 400 px
// Usage, from prototype/:
//   zsh studio/tools/isolated.sh qa36 4472 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa36 4472 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r1_36_walk.ts qa36 4472
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { auditEvent } from "../../api/src/platform/audit/audit-event.ts";
import { ConsentStore } from "../../api/src/platform/messages/consent/consent-store.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { systemClock } from "../../ports/clock.ts";
import { recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "qa36", Number(process.argv[3] ?? 4472)];
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = repoPath("product", "qa", "reports", "2026-12-06-capability-R1.36"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36).slice(-6), RECIPE = "fo.going_cold";
const SRC_FU = `qa36 follow ${run}`, SRC_MM = `qa36 many ${run}`;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely
async function call(method: string, path: string, token?: string, body?: unknown): Promise<Ans> {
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
const tokenOf = async (actorId: string) => (await call("POST", "/platform/session/local", undefined, { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string;
const OWNER = await tokenOf("user-R"), CM = await tokenOf("user-T"), CO = await tokenOf("user-O");
ok("R1.36 setup: Owner (user-R), Case Manager (user-T), Case Officer (user-O) signed in on the Sample firm", !!OWNER && !!CM && !!CO);
await call("POST", `/front-office/automation/recipes/${RECIPE}/on`, OWNER, {});
const addLead = async (given: string, family: string, source: string) => (await call("POST", "/front-office/leads", CM, { requestId: crypto.randomUUID(), givenNames: given, familyName: family, email: `${given.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase() || "x"}.${run}@qa36-client.example`, source })).body as { id: string; number: string; person: { id: string; email: string } };
const consent = new ConsentStore(auditEvent, systemClock);
const wording = await db.$transaction((t) => consent.publishWording(t as never, { firmId: firm.id, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:qa36" }));
const agree = (personId: string) => db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
// Follow-up people: Gita (old, consent), Hugo (fresh), Ivo (consent; becomes a prospect, aged).
const [gita, hugo, ivo] = [await addLead("Gita", "Sample", SRC_FU), await addLead("Hugo", "Sample", SRC_FU), await addLead("Ivo", "Sample", SRC_FU)];
for (const p of [gita, ivo]) await agree(p.person.id);
await db.$executeRawUnsafe(`UPDATE fo_lead SET arrived_at = now() - interval '40 days' WHERE id = $1::uuid`, gita.id);
// Message many people: Dev (consent), Émile 李 (consent, non-Latin), Fay (no consent).
const [dev, emile, fay] = [await addLead("Dev", "Sample", SRC_MM), await addLead("Émile", "李 Sample", SRC_MM), await addLead("Fay", "Sample", SRC_MM)];
for (const p of [dev, emile]) await agree(p.person.id);
const engaged = await call("POST", `/front-office/leads/${ivo.id}/engage`, CM);
const prospectId = engaged.body?.id as string | undefined;
ok("R1.36 setup: six Sample leads by the API as the Case Manager; consent as given on a form; Ivo engaged to a prospect (today); Gita aged 40 days underneath (no movable server clock)", !!gita?.id && !!hugo?.id && !!dev?.id && !!emile?.id && !!fay?.id && !!prospectId, engaged.status);
const outboxTo = (address: string) => db.msgOutbox.count({ where: { firmId: firm.id, address, state: { in: ["QUEUED", "SENT", "DELIVERED"] } } });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 120 : 0 }));
const errors: string[] = [];
async function pageAs(token: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", locale: "en-CA" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `qa36-${name}.png`), fullPage: true }).catch(() => undefined);
const axeV = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`);
const noSideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const fu = (p: Page) => p.locator("[data-follow-ups]");
async function open(p: Page, kind: "leads" | "prospects", id: string) { await p.goto(`${BASE}/front-office/${kind}/${id}`); return seen(fu(p).locator("[data-follow-ups-ready]"), 30_000); }
const cold = async (p: Page) => (await fu(p).locator("[data-going-cold]").innerText().catch(() => "")).trim();
const runsOf = (personId: string) => db.autoRun.count({ where: { firmId: firm.id, subjectId: personId, recipe: { key: RECIPE } } });
const stepState = async (p: Page, n: number) => (await fu(p).locator(`[data-run="${RECIPE}"]`).first().locator(`[data-step="${n}"] [data-step-state]`).innerText().catch(() => "")).trim();

try {
  const cm = await pageAs(CM);
  // ---------------------------------------------------------------------------------------------- W1 going cold, lead
  await open(cm, "leads", gita.id); const gCold = await cold(cm); await shot(cm, "W1-lead-going-cold");
  ok('R1.36-W1 pass: a lead with no activity for 40 days shows "Going cold" with its open days and last activity', /^Going cold\s*No activity for \d+ open days/.test(gCold), gCold);
  await open(cm, "leads", hugo.id); const hCold = await cold(cm);
  ok('R1.36-W1 fail: a lead that arrived today reads "Not going cold" and says from when it would show', /^Not going cold\. It shows Going cold from /.test(hCold), hCold);

  // ---------------------------------------------------------------------------------------------- W2 prospect page
  await open(cm, "prospects", prospectId!); const pCold = await cold(cm);
  ok('R1.36-W2: the prospect page shows the going-cold mark (engaged today: "Not going cold ... from <date>"; stage moves are written once, so a prospect cannot be aged underneath)', /^Not going cold\. It shows Going cold from /.test(pCold), pCold);
  await fu(cm).getByRole("button", { name: "Add to follow-up" }).click();
  const dlgP = cm.getByRole("dialog", { name: "Add to follow-up" });
  await dlgP.getByLabel("Going-cold follow-up").check(); await dlgP.getByRole("button", { name: "Add" }).click();
  const pSaid = await seen(fu(cm).locator("[data-follow-up-said]"));
  const pStep1 = await until(async () => { await open(cm, "prospects", prospectId!); return stepState(cm, 1); }, (s) => /^Sent/.test(s));
  await shot(cm, "W2-prospect-enrolled");
  ok("R1.36-W2: Add to follow-up on the prospect page enrols Ivo; Enrolled in shows message 1 Sent (consent) and message 2 Queued", pSaid && /^Sent/.test(pStep1) && /^Queued/.test(await stepState(cm, 2)), { pSaid, pStep1 });

  // ---------------------------------------------------------------------------------------------- W3 roles
  const co = await pageAs(CO);
  await open(co, "leads", hugo.id);
  const coAdd = await fu(co).getByRole("button", { name: "Add to follow-up" }).count();
  if (coAdd) { await fu(co).getByRole("button", { name: "Add to follow-up" }).click(); await co.getByRole("dialog", { name: "Add to follow-up" }).getByLabel("Going-cold follow-up").check(); await co.getByRole("dialog", { name: "Add to follow-up" }).getByRole("button", { name: "Cancel" }).click(); }
  await shot(co, "W3-case-officer-lead");
  ok("R1.36-W3: the Case Officer sees Follow-ups with Add to follow-up (concept BR-3 personas: Case Officer adds to follow-ups); choosing and then Cancel enrols nothing", coAdd === 1 && (await runsOf(hugo.person.id)) === 0, { coAdd });
  await co.goto(`${BASE}/front-office/leads?view=all`); await seen(co.getByRole("heading", { name: "Leads" }), 30_000); await co.waitForTimeout(500);
  ok("R1.36-W3 fail: the Case Officer has no Message many button", (await co.getByRole("button", { name: "Message many" }).count()) === 0);
  const coOff = await call("POST", `/front-office/automation/recipes/${RECIPE}/off`, CO, {});
  const cmOff = await call("POST", `/front-office/automation/recipes/${RECIPE}/off`, CM, {});
  ok("R1.36-W3 fail: neither the Case Officer nor the Case Manager can switch a recipe off by the API (refused, recipe still on)", coOff.status === 403 && cmOff.status === 403 && (await call("GET", "/front-office/automation/recipes", OWNER)).body?.find?.((r: { key: string }) => r.key === RECIPE)?.on === true, { co: coOff.status, cm: cmOff.status });

  // ---------------------------------------------------------------------------------------------- W4 double click, reload
  await open(cm, "leads", gita.id);
  await fu(cm).getByRole("button", { name: "Add to follow-up" }).click();
  const dlg = cm.getByRole("dialog", { name: "Add to follow-up" });
  await dlg.getByLabel("Going-cold follow-up").check();
  await cm.reload(); await seen(fu(cm).locator("[data-follow-ups-ready]"), 30_000);
  ok("R1.36-W4 fail: reloading with the dialog open (choice made, Add not pressed) enrols nothing", (await runsOf(gita.person.id)) === 0);
  await fu(cm).getByRole("button", { name: "Add to follow-up" }).click();
  await dlg.getByLabel("Going-cold follow-up").check();
  await dlg.getByRole("button", { name: "Add" }).dblclick();
  await seen(fu(cm).locator("[data-follow-up-said]"));
  await pause(1500);
  ok("R1.36-W4 pass: a double-clicked Add makes exactly one run", (await runsOf(gita.person.id)) === 1, await runsOf(gita.person.id));
  await fu(cm).getByRole("button", { name: "Add to follow-up" }).click();
  await dlg.getByLabel("Going-cold follow-up").check(); await dlg.getByRole("button", { name: "Add" }).click();
  await seen(dlg.locator("[data-follow-up-problem]"));
  const dup = (await dlg.locator("[data-follow-up-problem]").innerText().catch(() => "")).trim();
  ok("R1.36-W4 fail: adding Gita again is refused in the server's words and makes no second run", dup.length > 0 && !/try again/i.test(dup) && (await runsOf(gita.person.id)) === 1, dup);
  await cm.keyboard.press("Escape");

  // ---------------------------------------------------------------------------------------------- W5 Message many
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SRC_MM)}`);
  ok("R1.36-W5: Leads (Mine, the run's Message many source) lists Dev, Émile 李 and Fay with Message many", await seen(cm.locator(`[data-lead-row="${fay.number}"]`), 30_000) && (await cm.locator("[data-lead-row]").count()) === 3);
  await cm.getByRole("button", { name: "Message many" }).click();
  const mm = cm.getByRole("dialog", { name: "Message many" });
  await mm.getByLabel("Subject").fill(""); await mm.getByLabel("Message").fill("Bonjour {{ first_name }} (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click(); await pause(800);
  ok("R1.36-W5 fail: Preview with an empty subject sends nothing and no preview line appears", (await mm.locator("[data-mm-line]").count()) === 0 && (await db.autoBulkSend.count({ where: { firmId: firm.id, body: { contains: "Bonjour" } } })) === 0);
  await mm.getByLabel("Subject").fill(`Nouvelles ${run} — 新闻 (Sample)`);
  await mm.getByRole("button", { name: "Preview" }).click();
  await seen(mm.locator("[data-mm-line]"));
  const line = (await mm.locator("[data-mm-line]").innerText().catch(() => "")).trim();
  const reasons = Object.fromEntries(await mm.locator("[data-mm-person]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-mm-person") ?? "", (e.querySelector("[data-mm-reason]")?.textContent ?? "").trim()])));
  await shot(cm, "W5-preview");
  ok('R1.36-W5: the preview says "Will send to 2, skipped 1: no consent 1." before anything sends', line === "Will send to 2, skipped 1: no consent 1.", line);
  ok("R1.36-W5: and names each person with a reason (Dev and Émile 李 will get it; Fay no consent)", reasons["Dev Sample"] === "Will get it" && reasons["Émile 李 Sample"] === "Will get it" && reasons["Fay Sample"] === "No consent", reasons);
  const send = mm.locator("[data-mm-send]");
  await send.dblclick();
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  const total = (k: string) => cm.locator(`[data-mm-total="${k}"] [data-mm-count]`).innerText().then((t) => t.trim(), () => "");
  const sent = await until(() => total("sent"), (t) => t === "2", 45_000), skipped = await total("skipped");
  await shot(cm, "W5-results");
  ok("R1.36-W5: the results page counts sent 2 and skipped 1", sent === "2" && skipped === "1", { sent, skipped });
  const sends = await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { contains: run } } });
  const out = [await outboxTo(dev.person.email), await outboxTo(emile.person.email), await outboxTo(fay.person.email)];
  ok("R1.36-W5: underneath a double-clicked Send made one send; Dev and Émile one message each, Fay none", sends === 1 && out[0] === 1 && out[1] === 1 && out[2] === 0, { sends, out });

  // ---------------------------------------------------------------------------------------------- W6 switch off
  const owner = await pageAs(OWNER);
  const queuedBefore = await db.autoStepRun.count({ where: { firmId: firm.id, state: "QUEUED", run: { subjectId: { in: [gita.person.id, ivo.person.id] } } } });
  const outBefore = [await outboxTo(gita.person.email), await outboxTo(ivo.person.email)];
  await owner.goto(`${BASE}/platform/automatic-messages`); await seen(owner.locator(`[data-auto-row="${RECIPE}"]`), 30_000);
  await owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-choice="OFF"]`).click();
  const offWords = (await owner.locator("[data-auto-off-words]").innerText().catch(() => "")).trim();
  await shot(owner, "W6-off-confirm");
  await owner.locator("[data-auto-off-confirm]").click();
  await seen(owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-said]`));
  const offSaid = (await owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-said]`).innerText().catch(() => "")).trim();
  ok(`R1.36-W6: switching off names the 2 people first and says the ${queuedBefore} queued messages were cancelled`, /^2 people are in it now/.test(offWords) && new RegExp(`${queuedBefore} queued messages cancelled`).test(offSaid) && queuedBefore === 4, { offWords, offSaid, queuedBefore });
  const g2 = await until(async () => { await open(cm, "leads", gita.id); return stepState(cm, 2); }, (s) => /^Cancelled/.test(s));
  await open(cm, "prospects", prospectId!); const i2 = await stepState(cm, 2); await shot(cm, "W6-prospect-cancelled");
  const queuedAfter = await db.autoStepRun.count({ where: { firmId: firm.id, state: "QUEUED", run: { subjectId: { in: [gita.person.id, ivo.person.id] } } } });
  const outAfter = [await outboxTo(gita.person.email), await outboxTo(ivo.person.email)];
  ok('R1.36-W6: the lead and the prospect read message 2 "Cancelled: recipe switched off"; nothing queued and no new mail underneath',
    g2 === "Cancelled: recipe switched off" && i2 === "Cancelled: recipe switched off" && queuedAfter === 0 && outAfter.join() === outBefore.join(), { g2, i2, queuedAfter, outBefore, outAfter });
  await open(cm, "leads", hugo.id);
  await fu(cm).getByRole("button", { name: "Add to follow-up" }).click();
  const dlgH = cm.getByRole("dialog", { name: "Add to follow-up" });
  await dlgH.getByLabel("Going-cold follow-up").check(); await dlgH.getByRole("button", { name: "Add" }).click();
  await seen(dlgH.locator("[data-follow-up-problem]"));
  ok("R1.36-W6 fail: with the recipe off, Add to follow-up is refused in words (switched off) and enrols nothing", /switched off/.test(await dlgH.locator("[data-follow-up-problem]").innerText().catch(() => "")) && (await runsOf(hugo.person.id)) === 0);
  await cm.keyboard.press("Escape");

  // ---------------------------------------------------------------------------------------------- W7 widths
  for (const w of [400, 1024]) {
    const p = await pageAs(CM, w);
    await open(p, "leads", gita.id);
    const leadOk = await noSideways(p); const leadAxe = w === 400 ? await axeV(p) : [];
    await shot(p, `W7-lead-${w}`);
    await p.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SRC_MM)}`);
    await seen(p.locator(`[data-lead-row="${fay.number}"]`), 30_000);
    await p.getByRole("button", { name: "Message many" }).click();
    await seen(p.getByRole("dialog", { name: "Message many" }));
    const dlgOk = await noSideways(p); const dlgAxe = w === 400 ? await axeV(p) : [];
    await shot(p, `W7-message-many-${w}`);
    ok(`R1.36-W7 ${w} px: no sideways scroll on the lead's Follow-ups or the Message many dialog${w === 400 ? "; axe clean on both" : ""}`, leadOk && dlgOk && leadAxe.length === 0 && dlgAxe.length === 0, { leadOk, dlgOk, leadAxe, dlgAxe });
    await p.context().close();
  }
  ok("R1.36: no page error on any screen walked", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
