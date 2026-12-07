// J-36 (map row 36, R1.36 "Simple automation, message many with consent"): the acceptance journey for the item, written
// first for FO-12s (Lead 32 brief, 6 Dec) from R1.36's three clauses. It walks the firm's Owner and a Case Manager on an
// isolated copy of the running app (its own database and port, never :4400), by screens, with the API and the database
// read underneath. Live sending off (the local email adapter), US$0, no model call.
//   C1 "a recipe sends at its time only with consent" (AG-2-31 rules 1, 5, 9; AG-2-33):
//      fail first: with Going-cold follow-up off, the Case Manager's Add to follow-up is refused in the server's words and
//      nothing is enrolled; the Owner switches it on (My account › Automatic messages, Send automatically); the Case
//      Manager adds Ana (marketing email consent) and Ben (none) from each lead's Follow-ups section. Its first message is
//      due at once: Enrolled in shows Ana's "Sent" and Ben's "Skipped: no consent"; underneath one outbox row, Ana's;
//      messages 2 and 3 show Queued with their later due times and nothing is sent for them before then.
//   C2 "message-many skips and counts" (AG-2-90 rules 1, 4-7; AG-2-91 rules 5-7): on Leads (Mine, the run's own source)
//      the Case Manager opens Message many, writes the words, previews: "Will send to 1, skipped 2: no consent 1, over
//      the frequency limit 1." with every name and reason (Cleo will get it; Ben no consent; Ana over the frequency
//      limit because C1's message counts); a change to the words after the preview asks to preview again (Send off);
//      FO-12s-f1 (QA-895): Dee (consenting) joins after the preview → Send is refused "The list changed since your
//      preview…", nothing sent; preview again → "Will send to 2…" naming Dee;
//      Send → the results page counts sent 2, skipped 2; underneath only Cleo and Dee have an outbox row from the send. Fail
//      lines: the Case Officer (no bulk-send key) sees no Message many button and the API refuses (403).
//   C3 "switching a recipe off stops queued sends" (AG-2-31 rule 1; PF-20 DW4): the Owner switches Going-cold follow-up
//      off; the dialog names the 2 people first; the page says the queued messages cancelled; Ana's Enrolled in shows
//      messages 2 and 3 "Cancelled: recipe switched off" and the run ended; underneath no step is still QUEUED and no
//      outbox row was written for them. Pass after: switched on again, Ben added again runs (a new run starts).
//   A  axe (WCAG 2.2 A/AA) on each new screen at 1440 px; no page error.
// Setup a person cannot do by screens yet (consent is given by the person, on a form; Sample leads with the run's own
// source) is written through the API and ConsentStore, said in the log. Re-runnable on one copy (the run's id in every
// email and the source). Screenshots: product/screens/J-36/screenshots/. Run from prototype/ (HEADED=1: a visible browser):
//   zsh studio/tools/isolated.sh j36 4436 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j36 4436 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_36.ts j36 4436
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

const [NAME, PORT] = [process.argv[2] ?? "j36", Number(process.argv[3] ?? 4436)];
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = repoPath("product", "screens", "J-36", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36).slice(-6), RECIPE = "fo.going_cold", SOURCE = `J-36 walk ${run}`;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
async function call(method: string, path: string, token?: string, body?: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
}
const seen = (l: Locator, ms = 15_000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);
/** Polls `read` until `want` holds or `ms` pass; the last value either way (a wait that fails says so in its own line). */
async function until<T>(read: () => Promise<T>, want: (v: T) => boolean, ms = 30_000): Promise<T> {
  const t = Date.now(); let v = await read();
  while (!want(v) && Date.now() - t < ms) { await pause(1_000); v = await read(); }
  return v;
}

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const firm = (await db.platformFirm.findFirst({ where: { key: "sample-firm" }, select: { id: true, status: true } }))!;
await db.msgFirm.upsert({ where: { firmId: firm.id }, create: { firmId: firm.id }, update: {} });
const tokenOf = async (actorId: string) => (await call("POST", "/platform/session/local", undefined, { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string;
const OWNER = await tokenOf("user-R"), CM = await tokenOf("user-T"), CO = await tokenOf("user-O");
ok("J-36 setup: the Sample firm (active) with its Owner (user-R), a Case Manager (user-T) and a Case Officer (user-O) signed in", firm.status === "ACTIVE" && !!OWNER && !!CM && !!CO);
// Leave the recipe as a firm starts it (off), whatever an earlier run on this copy left.
await call("POST", `/front-office/automation/recipes/${RECIPE}/off`, OWNER, {});
const addLead = async (given: string) => (await call("POST", "/front-office/leads", CM, { requestId: crypto.randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}.${run}@j36-client.example`, source: SOURCE })).body as { id: string; number: string; person: { id: string; email: string } };
const [ana, ben, cleo] = [await addLead("Ana"), await addLead("Ben"), await addLead("Cleo")];
const consent = new ConsentStore(auditEvent, systemClock);
const wording = await db.$transaction((t) => consent.publishWording(t as never, { firmId: firm.id, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:j36" }));
for (const p of [ana, cleo]) await db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: p.person.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
ok("J-36 setup: three Sample leads owned by the Case Manager, source of this run; Ana and Cleo agreed to marketing email, Ben did not",
  !!ana?.id && !!ben?.id && !!cleo?.id && (await db.msgConsent.count({ where: { firmId: firm.id, subjectId: { in: [ana.person.id, cleo.person.id] }, withdrawnAt: null } })) === 2);
console.log(`setup (not through the product: leads by the API as the Case Manager, consent as the person gave it on a form): source "${SOURCE}"`);
/** Messages that go out (queued, sent or delivered); a message the gate refused at send time is kept SUPPRESSED, never sent. */
const outboxTo = (address: string) => db.msgOutbox.count({ where: { firmId: firm.id, address, state: { in: ["QUEUED", "SENT", "DELIVERED"] } } });
const refusedTo = (address: string) => db.msgOutbox.count({ where: { firmId: firm.id, address, state: "SUPPRESSED" } });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 150 : 0 }));
const errors: string[] = [];
async function pageAs(token: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", locale: "en-CA" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `j36-${name}-1440.png`), fullPage: true }).catch(() => undefined);
const axe = async (p: Page, where: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-36 A ${where}: axe finds no WCAG 2.2 A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.length}`)); };

const followUps = (p: Page) => p.locator("[data-follow-ups]");
async function openLead(p: Page, id: string) {
  await p.goto(`${BASE}/front-office/leads/${id}`);
  return seen(followUps(p).locator("[data-follow-ups-ready]"), 30_000);
}
/** The Case Manager adds the open lead to Going-cold follow-up from its Follow-ups section; the answer's words. */
async function addToFollowUp(p: Page): Promise<{ problem: string; added: string }> {
  await followUps(p).getByRole("button", { name: "Add to follow-up" }).click();
  const dlg = p.getByRole("dialog", { name: "Add to follow-up" });
  await dlg.getByLabel("Going-cold follow-up").check();
  await dlg.getByRole("button", { name: "Add" }).click();
  const problem = dlg.locator("[data-follow-up-problem]"), added = followUps(p).locator("[data-follow-up-said]");
  await Promise.race([problem.waitFor({ timeout: 15_000 }), added.waitFor({ timeout: 15_000 })]).catch(() => undefined);
  return { problem: (await problem.count()) ? await problem.innerText() : "", added: (await added.count()) ? await added.innerText() : "" };
}
const stepWords = async (p: Page, n: number) => (await followUps(p).locator(`[data-run="${RECIPE}"]`).first().locator(`[data-step="${n}"] [data-step-state]`).innerText().catch(() => "")).trim();
/** Reloads the lead until message `n` reads `want` (the step runs in the background, a moment after the click). */
async function stepBecomes(p: Page, id: string, n: number, want: RegExp): Promise<string> {
  return until(async () => { await openLead(p, id); return stepWords(p, n); }, (w) => want.test(w), 30_000);
}
async function automaticMessages(p: Page) {
  await p.goto(`${BASE}/platform/automatic-messages`);
  return seen(p.locator(`[data-auto-row="${RECIPE}"]`), 30_000);
}

try {
  // ---------------------------------------------------------------------------------------------- C1: consent at send time
  const cm = await pageAs(CM);
  ok("J-36 C1: the Case Manager opens Ana's lead and finds its Follow-ups section with Add to follow-up", await openLead(cm, ana.id) && (await followUps(cm).getByRole("button", { name: "Add to follow-up" }).count()) === 1);
  const refused = await addToFollowUp(cm);
  await shot(cm, "C1-refused-off");
  ok('J-36 C1 fail: with the follow-up off, Add to follow-up is refused in the server\'s words ("switched off") and nothing is enrolled',
    /switched off/.test(refused.problem) && !refused.added && (await db.autoRun.count({ where: { firmId: firm.id, subjectId: { in: [ana.person.id, ben.person.id, cleo.person.id] } } })) === 0, refused);
  await cm.keyboard.press("Escape");

  const owner = await pageAs(OWNER);
  ok("J-36 C1: the Owner opens My account › Automatic messages and finds Going-cold follow-up", await automaticMessages(owner));
  await owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-choice="AUTO"]`).click();
  ok("J-36 C1: the Owner switches it on (Send automatically): the row says Saved and the recipe is on underneath",
    await seen(owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-said]`)) && (await call("GET", "/front-office/automation/recipes", OWNER)).body?.find?.((r: { key: string }) => r.key === RECIPE)?.on === true);

  await openLead(cm, ana.id);
  const addAna = await addToFollowUp(cm);
  await openLead(cm, ben.id);
  const addBen = await addToFollowUp(cm);
  ok("J-36 C1: the Case Manager adds Ana and Ben to Going-cold follow-up; each lead says it was added", /Added to Going-cold follow-up/.test(addAna.added) && /Added to Going-cold follow-up/.test(addBen.added), { addAna, addBen });
  const anaStep1 = await stepBecomes(cm, ana.id, 1, /^Sent/);
  await shot(cm, "C1-ana-enrolled"); await axe(cm, "C1 the lead's Follow-ups (Enrolled in)");
  const anaStep2 = await stepWords(cm, 2), anaStep3 = await stepWords(cm, 3);
  ok(`J-36 C1 pass: message 1 is due at once and Ana (consent) reads "Sent"; messages 2 and 3 read Queued with their later due time`, /^Sent/.test(anaStep1) && /^Queued/.test(anaStep2) && /^Queued/.test(anaStep3), { anaStep1, anaStep2, anaStep3 });
  const benStep1 = await stepBecomes(cm, ben.id, 1, /^Skipped/);
  await shot(cm, "C1-ben-skipped");
  ok('J-36 C1 fail: Ben (no consent) reads "Skipped: no consent" for message 1', /^Skipped: no consent/.test(benStep1), benStep1);
  const [anaOut, benOut, benRefused] = [await outboxTo(ana.person.email), await outboxTo(ben.person.email), await refusedTo(ben.person.email)];
  ok("J-36 C1: underneath, one message out for Ana (message 1 only, none before messages 2 and 3 are due); none for Ben, whose one row the gate kept SUPPRESSED at send time",
    anaOut === 1 && benOut === 0 && benRefused === 1, { anaOut, benOut, benRefused });

  // ---------------------------------------------------------------------------------------------- C2: Message many
  await cm.goto(`${BASE}/front-office/leads?view=mine&source=${encodeURIComponent(SOURCE)}`);
  ok("J-36 C2: on Leads (Mine, this run's source) the Case Manager sees the three leads and a Message many button",
    await seen(cm.locator(`[data-lead-row="${cleo.number}"]`), 30_000) && (await cm.locator("[data-lead-row]").count()) === 3 && (await cm.getByRole("button", { name: "Message many" }).count()) === 1);
  await cm.getByRole("button", { name: "Message many" }).click();
  const mm = cm.getByRole("dialog", { name: "Message many" });
  await mm.getByLabel("Subject").fill(`News from us ${run} (Sample)`);
  await mm.getByLabel("Message").fill("Hello {{ first_name }}, news from {{ firm_name }}. (Sample)");
  await mm.getByRole("button", { name: "Preview" }).click();
  const line = mm.locator("[data-mm-line]");
  await seen(line);
  const lineText = (await line.innerText().catch(() => "")).trim();
  const reasons = Object.fromEntries(await mm.locator("[data-mm-person]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-mm-person") ?? "", (e.querySelector("[data-mm-reason]")?.textContent ?? "").trim()])));
  await shot(cm, "C2-preview"); await axe(cm, "C2 the Message many preview");
  ok('J-36 C2: the preview counts before anything sends: "Will send to 1, skipped 2: no consent 1, over the frequency limit 1."', lineText === "Will send to 1, skipped 2: no consent 1, over the frequency limit 1.", lineText);
  ok("J-36 C2: and names each person with their reason (Cleo will get it; Ben no consent; Ana over the frequency limit)",
    reasons["Cleo Sample"] === "Will get it" && reasons["Ben Sample"] === "No consent" && reasons["Ana Sample"] === "Over the frequency limit", reasons);
  ok("J-36 C2: nothing is sent at the preview (no Message many send exists yet)", (await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { contains: run } } })) === 0);
  await mm.getByLabel("Message").fill("Hello {{ first_name }}, changed news from {{ firm_name }}. (Sample)");
  const send = mm.locator("[data-mm-send]");
  ok("J-36 C2 fail: changing the words after the preview asks for a new preview and Send is off", await seen(mm.locator("[data-mm-again]")) && (await send.isDisabled()), await mm.locator("[data-mm-again]").innerText().catch(() => ""));
  await mm.getByRole("button", { name: "Preview" }).click();
  await until(async () => (await line.innerText().catch(() => "")).trim(), (t) => t.startsWith("Will send to 1"), 15_000);
  // FO-12s-f1 (QA-895; concept screens/R1.36-c2-preview-people r2 BR-1..BR-4): Dee (consenting) joins the list after the
  // preview; Send is refused in the list's words and nothing is sent; a new preview names Dee; Send goes to those named.
  ok("J-36 C2: the preview promises Send goes only to the people named here as getting it", /^Send goes only to the people named here as getting it\./.test((await mm.locator("[data-mm-reread]").innerText().catch(() => "")).trim()));
  const dee = await addLead("Dee");
  await db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: dee.person.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
  console.log("setup: Dee (Sample, consenting) joins this run's list after the preview, through the API and ConsentStore");
  await send.click();
  const changed = (await mm.locator("[data-mm-list-changed]").innerText({ timeout: 15_000 }).catch(() => "")).trim();
  await shot(cm, "C2-list-changed"); await axe(cm, "C2 the Message many dialog, list changed");
  ok("J-36 C2 fail (QA-895): a lead joined after the preview → Send is refused: \"The list changed since your preview. Preview again to see who gets it now.\"; Send off; nothing sent",
    changed === "The list changed since your preview. Preview again to see who gets it now." && (await send.isDisabled()) && (await db.autoBulkSend.count({ where: { firmId: firm.id, subject: { contains: run } } })) === 0, changed);
  await mm.getByRole("button", { name: "Preview" }).click();
  const again2 = await until(async () => (await line.innerText().catch(() => "")).trim(), (t) => t.startsWith("Will send to 2"), 15_000);
  ok('J-36 C2: preview again names Dee: "Will send to 2, skipped 2: no consent 1, over the frequency limit 1."', again2 === "Will send to 2, skipped 2: no consent 1, over the frequency limit 1." && await seen(mm.locator('[data-mm-person="Dee Sample"]')), again2);
  await send.click();
  await cm.waitForURL(/\/front-office\/message-many\/[0-9a-f-]{36}$/, { timeout: 30_000 }).catch(() => undefined);
  const total = (k: string) => cm.locator(`[data-mm-total="${k}"] [data-mm-count]`).innerText().then((t) => t.trim(), () => "");
  const sent = await until(() => total("sent"), (t) => t === "2", 45_000);
  await shot(cm, "C2-results"); await axe(cm, "C2 the Message many results");
  ok("J-36 C2: Send → the results page counts sent 2 (Cleo, Dee) and skipped 2", sent === "2" && (await total("skipped")) === "2", { sent, skipped: await total("skipped") });
  const bulk = await db.autoBulkSend.findFirst({ where: { firmId: firm.id, subject: { contains: run } }, include: { recipients: true } });
  const cleoOut = await outboxTo(cleo.person.email);
  const othersOut = [await outboxTo(ana.person.email), await outboxTo(ben.person.email)], deeOut = await outboxTo(dee.person.email);
  ok("J-36 C2: underneath only the consented people the preview named got it (Cleo, Dee: one message each); Ana still has only C1's and Ben none; 4 recipient rows, 2 skipped",
    cleoOut === 1 && deeOut === 1 && othersOut[0] === 1 && othersOut[1] === 0 && bulk?.recipients.length === 4 && bulk?.recipients.filter((r) => r.eligibility !== "ELIGIBLE").length === 2, { cleoOut, deeOut, othersOut, recipients: bulk?.recipients.map((r) => r.eligibility) });
  const co = await pageAs(CO);
  await co.goto(`${BASE}/front-office/leads?view=all`);
  await seen(co.getByRole("heading", { name: "Leads" }), 30_000);
  await cm.waitForTimeout(500);
  const coButton = await co.getByRole("button", { name: "Message many" }).count();
  const coApi = await call("POST", "/front-office/message-many/preview", CO, { listKind: "fo.sales.leads", filter: {}, channel: "EMAIL", templateKey: "fo.message_many", subject: "x", body: "y" });
  ok("J-36 C2 fail: the Case Officer (no bulk-send key) sees no Message many button and the server refuses (403)", coButton === 0 && coApi.status === 403, { coButton, status: coApi.status });

  // ---------------------------------------------------------------------------------------------- C3: switching off stops queued sends
  await automaticMessages(owner);
  await owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-choice="OFF"]`).click();
  const words = owner.locator("[data-auto-off-words]");
  ok('J-36 C3: switching off names the people first: "2 people are in it now. Their waiting messages will not be sent."', await seen(words) && /^2 people are in it now\. Their waiting messages will not be sent\./.test(await words.innerText()), await words.innerText().catch(() => ""));
  await owner.locator("[data-auto-off-confirm]").click();
  const said = owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-said]`);
  ok("J-36 C3: the page says the 4 queued messages were cancelled (Ana's and Ben's messages 2 and 3)", await seen(said) && /4 queued messages cancelled/.test(await said.innerText()), await said.innerText().catch(() => ""));
  const anaAfter2 = await stepBecomes(cm, ana.id, 2, /^Cancelled/), anaAfter3 = await stepWords(cm, 3);
  const runState = (await followUps(cm).locator(`[data-run="${RECIPE}"]`).first().locator("[data-run-state]").innerText().catch(() => "")).trim();
  await shot(cm, "C3-cancelled");
  ok('J-36 C3: Ana\'s Enrolled in shows messages 2 and 3 "Cancelled: recipe switched off" and the run ended for that reason',
    anaAfter2 === "Cancelled: recipe switched off" && anaAfter3 === "Cancelled: recipe switched off" && /Ended: recipe switched off/.test(runState), { anaAfter2, anaAfter3, runState });
  const queued = await db.autoStepRun.count({ where: { firmId: firm.id, state: "QUEUED", run: { subjectId: { in: [ana.person.id, ben.person.id] } } } });
  const after = [await outboxTo(ana.person.email), await outboxTo(ben.person.email), await refusedTo(ben.person.email)];
  ok("J-36 C3: underneath no step of theirs is still queued and nothing more was written for messages 2 and 3", queued === 0 && after[0] === 1 && after[1] === 0 && after[2] === 1, { queued, after });
  await automaticMessages(owner);
  await owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-choice="AUTO"]`).click();
  await seen(owner.locator(`[data-auto-row="${RECIPE}"] [data-auto-said]`));
  await openLead(cm, ben.id);
  const again = await addToFollowUp(cm);
  const runs = await db.autoRun.count({ where: { firmId: firm.id, subjectId: ben.person.id, state: "RUNNING" } });
  ok("J-36 C3 pass after: switched on again, Ben added again starts a new run (new enrolments run)", /Added to Going-cold follow-up/.test(again.added) && runs === 1, { again, runs });
  // Leave the copy as a firm starts it.
  await call("POST", `/front-office/automation/recipes/${RECIPE}/off`, OWNER, {});

  ok("J-36 A: no page error on any screen walked", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
