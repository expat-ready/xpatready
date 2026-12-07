// PF-120 part 3b (R1.120; BACKLOG row PF-120 part 3; SA-5-21, -22, -24, -25, -48, -50, -61, -78; P-916, P-896 (4)): our
// console's Templates page and one template's workspace, walked in a browser on an isolated copy (its own database and port,
// never :4400), each step checked against the API or the database underneath, a pass and a fail each:
//   B3  the catalogue filters by kind, module and channel (in the address); a filter with no match shows its words and
//       Clear filters;
//   B1  a Content publisher drafts, Publish with an empty note is refused on its field, Publish shows the refusal on the field
//       in words ("{{ case_ref }} is not a field"), nothing published; fixed, saved and published with a note: version 1;
//   B1b with unsaved changes the button reads "Save and publish" and publishes the text on screen (version 2);
//   B2  "Send me a test": an unsaved change asks to save first (Send disabled); saved, the test reaches only the signed-in
//       person's own demo inbox ("[Test]", the test waits for the mail) and writes one ALLOWED line;
//   B4  Roll back asks for a reason (an empty one is refused on its field) and publishes a new version (rollback of 1);
//   B6b the draft saved on version 2 is now out of date: no Save draft or Publish, "Compare and move" shows the published
//       wording beside the draft before "Move my draft onto version 3" re-saves it (never in one click);
//   B6  a version published from a second tab (a rollback): Publish here reads "Changed since you opened it", nothing published; Load the
//       latest, the out-of-date draft goes through Compare and move, then the publish passes;
//   B6c (review r1 I1, breaker r2 M1) a colleague publishes while this person types: "Save and publish" saves nothing and
//       stops (out of date; no draft re-based on the colleague's version, so a reload cannot hide it); "← Templates" asks
//       before the typing is lost; Compare and move shows that version, then the publish passes;
//   B5  an ExpatReady email: a Content publisher sees the read-only words, no Publish and no Roll back, and a forced POST is
//       403 PLATFORM_OWNER_ONLY; the Platform Owner publishes it from the page;
//   B7  (breaker r1 M2, m3) "Save and publish" never replaces another person's draft saved after the page opened (stops in
//       words; Load the latest shows theirs); the test dialog with nothing to send says so and Send is disabled;
//   B7b (fresh review I1) after Load the latest, a colleague's newer draft reads as theirs on the newest version, not as
//       "your draft" out of date;
//   N   a Support member (no list key) reads the no-key words; an unknown key reads "We can't find this template.";
//   K   keyboard only (open a template, switch channel with the arrow keys, edit and save a draft); axe-core WCAG 2.2 A/AA 0 at
//       1440 and 1024 (list, workspace, publish dialog, roll back dialog, test dialog, compare dialog).
// Sample staff and templates only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/pf-120-templates/screenshots/ (git-ignored). Run from prototype/:
//   zsh studio/tools/isolated.sh pf120b 4809 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf120_templates_browser.ts 4809 xr_studio_pf120b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf120b 4809 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { TEMPLATES_COPY as C } from "../web/src/modules/system/templates-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4809), process.argv[3] ?? "xr_studio_pf120b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "pf-120-templates", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const RUN = Date.now().toString(36);
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id and g.ended_at is null) returning staff_id`);
const idOf = (email: string) => sql(`select id from plat_system_staff where email = '${email}'`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const until = async <T>(fn: () => Promise<T | null | undefined>, what: string, ms = 20_000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await new Promise((r) => setTimeout(r, 250)); }
};
type Mail = { subject: string; body: string };
const mails = async (to: string) => ((await api(null, `/demo/platform-inbox?address=${encodeURIComponent(to)}`)).body?.messages ?? []) as Mail[];
const lines = (route: string, outcome: string, staffId: string, key: string) => Number(sql(`select count(*) from plat_system_audit where route = '${route}' and outcome = '${outcome}' and staff_id::text = '${staffId}' and target::text like '%${key}%'`));

await api(null, "/session");
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com", PUB = `publisher.${RUN}@expatready.example.com`;
seed(PUB, `Content publisher ${RUN}`, "platform-content-publisher");
const tOwner = await token(OWNER), tPub = await token(PUB);
const T = "/system/templates";
const MOD = `Bookings ${RUN}`, MOD2 = `Invoices ${RUN}`;
const K1 = `bookings.pf120b_${RUN}.confirmed`, K2 = `invoices.pf120b_${RUN}.sent`, K3 = `platform.pf120b_${RUN}.welcome`;
const base = { recipient: "the client", priority: "MUST", release: "R1", defaultPurpose: "TRANSACTIONAL" };
const made = await Promise.all([
  api(tOwner, T, "POST", { ...base, key: K1, name: `Booking confirmed ${RUN}`, kind: "AUTOMATIC", firingClass: 1, owningModule: MOD, channels: ["EMAIL", "WHATSAPP"], fields: { client_name: ["EMAIL", "WHATSAPP"], booking_date: ["EMAIL", "WHATSAPP"], meeting_link: ["EMAIL"] } }),
  api(tOwner, T, "POST", { ...base, key: K2, name: `Invoice sent ${RUN}`, kind: "LIBRARY", owningModule: MOD2, channels: ["EMAIL"], fields: { client_name: ["EMAIL"] } }),
  api(tOwner, T, "POST", { ...base, key: K3, name: `Welcome to ExpatReady ${RUN}`, kind: "EXPATREADY_EMAIL", owningModule: `Account ${RUN}`, recipient: "the firm's Owner", channels: ["EMAIL"], fields: { first_name: ["EMAIL"], sign_in_link: ["EMAIL"] }, mustKeep: ["sign_in_link"] }),
]);
ok("setup: three Sample catalogue entries made through the API (concept Q3), a Content publisher seeded", made.every((m) => m.status === 201) && !!tPub && !!idOf(PUB), made.map((m) => m.body));
const PUB_ID = idOf(PUB);
const open1 = async (key: string) => (await api(tOwner, `${T}/${key}`)).body as { versions: { channel: string; language: string; version: number; state: string; body: string; subject: string | null; rollbackOf: number | null; note: string | null }[]; drafts: { channel: string; language: string; baseVersion: number; body: string }[] };
const en = (key: string) => open1(key).then((t) => ({ versions: t.versions.filter((v) => v.channel === "EMAIL" && v.language === "en"), draft: t.drafts.find((d) => d.channel === "EMAIL" && d.language === "en") }));

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const fresh = async (width = 1440, height = 900) => { const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const axe = async (p: Page, what: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`K (WCAG 2.2): axe-core finds no violation: ${what}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`).join("; ")); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const row = (p: Page, key: string) => p.locator(`[data-template-row="${key}"]`);
const toList = async (p: Page) => { await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Templates" }).click(); await p.locator("[data-templates-page] table, [data-templates-empty]").first().waitFor({ timeout: 30_000 }); };
const openTemplate = async (p: Page, key: string) => { await p.goto(`${BASE}/system/templates/${key}`); await p.locator(`[data-template-key="${key}"]`).waitFor({ timeout: 30_000 }); };
const body = (p: Page) => p.locator('[data-field="body"]');
const subject = (p: Page) => p.locator('[data-field="subject"]');
const done = (p: Page, re: RegExp) => p.locator("[data-template-done]").filter({ hasText: re }).waitFor({ timeout: 20_000 }).then(() => true, () => false);

try {
  // ── B3: the catalogue and its filters ──
  const p = await fresh();
  await signIn(p, PUB);
  await toList(p);
  ok("B3 pass: a Content publisher reaches Templates from the menu; the three Sample templates are listed, the ExpatReady email among them, each \"Not published\"",
    await row(p, K1).isVisible() && await row(p, K2).isVisible() && await row(p, K3).isVisible() && (await row(p, K1).locator("[data-template-published]").innerText()).includes(C.notPublished));
  await shot(p, "list-1440");
  await axe(p, "the Templates list at 1440");
  await p.locator('[data-filter="kind"]').selectOption("LIBRARY");
  await p.waitForURL(/kind=LIBRARY/);
  const kindOk = await until(async () => await row(p, K2).isVisible() && !(await row(p, K1).isVisible()) && !(await row(p, K3).isVisible()), "the kind filter").catch(() => false);
  await p.locator('[data-filter="kind"]').selectOption("");
  await p.locator('[data-filter="module"]').selectOption(MOD);
  await p.waitForURL(/module=/);
  const modOk = await until(async () => await row(p, K1).isVisible() && !(await row(p, K2).isVisible()), "the module filter").catch(() => false);
  await p.locator('[data-filter="module"]').selectOption("");
  await p.locator('[data-filter="channel"]').selectOption("WHATSAPP");
  await p.waitForURL(/channel=WHATSAPP/);
  const chanOk = await until(async () => await row(p, K1).isVisible() && !(await row(p, K2).isVisible()) && !(await row(p, K3).isVisible()), "the channel filter").catch(() => false);
  ok("B3 pass: the catalogue filters by kind, module and channel, each kept in the address", kindOk && modOk && chanOk, { kindOk, modOk, chanOk });
  await p.locator('[data-filter="kind"]').selectOption("LIBRARY");   // a library starter by WhatsApp: none
  const noMatch = await p.locator("[data-templates-no-match]").innerText({ timeout: 10_000 }).catch(() => "");
  ok("B3 fail: a filter with no match shows its words and Clear filters, which brings the list back", noMatch.includes(C.noMatch) && await p.locator("[data-clear-filters]").isVisible(), noMatch);
  await p.locator("[data-clear-filters]").click();
  await row(p, K1).waitFor({ timeout: 10_000 });

  // ── B1: draft, the refusal in words, fix, publish ──
  await row(p, K1).getByRole("link").click();
  await p.locator(`[data-template-key="${K1}"]`).waitFor({ timeout: 30_000 });
  ok("B1: the workspace opens on Email · English, nothing published yet", (await p.locator("[data-firms-get]").innerText()).includes(C.notYet) && await p.locator('[data-channel-tab="EMAIL"][aria-selected="true"]').isVisible());
  await subject(p).fill("Booking confirmed for {{ client_name }}");
  await body(p).fill("Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed. Your file: {{ case_ref }}.");
  await p.locator("[data-save-draft]").click();
  const saved1 = await done(p, new RegExp(C.saved.slice(0, 20)));
  ok("B1: Save draft keeps the draft (firms still get nothing); the draft is in the database, no version", saved1 && (await en(K1)).draft?.body.includes("case_ref") === true && (await en(K1)).versions.length === 0);
  await p.locator("[data-publish-open]").click();
  await p.locator("[data-publish-confirm]").click();
  const noteErr = await p.getByRole("dialog").getByText(C.noteNeeded).isVisible({ timeout: 5_000 }).catch(() => false);
  ok("B1 fail: Publish with an empty change note is refused on its field; nothing published", noteErr && (await en(K1)).versions.length === 0);
  await axe(p, "the Publish dialog at 1440");
  await p.locator('[data-field="note"]').fill("First wording");
  await p.locator("[data-publish-confirm]").click();
  const summary1 = await p.locator("[data-refusal-summary]").innerText({ timeout: 15_000 }).catch(() => "");
  // The words on the field itself: the note the message box names (aria-describedby), as a screen reader reads it.
  const noteId = await body(p).getAttribute("aria-describedby");
  const refusal = noteId ? await p.locator(`[id="${noteId}"]`).innerText().catch(() => "") : "";
  await shot(p, "workspace-refusal-1440");
  ok("B1 fail: Publish shows the refusal on the field in words (\"{{ case_ref }} is not a field of this template.\") and in a summary; the draft stays as typed; nothing published",
    /\{\{ case_ref \}\} is not a field of this template/.test(summary1) && /\{\{ case_ref \}\} is not a field of this template/.test(refusal) && await body(p).getAttribute("aria-invalid") === "true" && (await body(p).inputValue()).includes("case_ref") && (await en(K1)).versions.length === 0, { summary1, refusal: refusal.slice(0, 300) });
  await axe(p, "the workspace with a refusal at 1440");
  await body(p).fill("Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed.");
  await p.locator("[data-save-draft]").click();
  await done(p, new RegExp(C.saved.slice(0, 20)));
  await p.locator("[data-publish-open]").click();
  const label1 = await p.locator("[data-publish-confirm]").innerText();
  await p.locator('[data-field="note"]').fill("First wording");
  await p.locator("[data-publish-confirm]").click();
  const pub1 = await done(p, /Version 1 published/);
  const v1 = await en(K1);
  ok("B1 pass: fixed, saved and published with a change note: version 1 is Published with the note; the draft is gone; the page says firms get version 1",
    label1 === "Publish" && pub1 && v1.versions.length === 1 && v1.versions[0].state === "Published" && v1.versions[0].note === "First wording" && !v1.draft && (await p.locator("[data-firms-get]").innerText()).includes(C.firmsGet(1)), { label1, v1 });

  // ── B1b: Save and publish ──
  const typed = "Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed. See you then.";
  await body(p).fill(typed);
  await p.locator("[data-publish-open]").click();
  const label2 = await p.locator("[data-publish-confirm]").innerText();
  await p.locator('[data-field="note"]').fill("Added a closing line");
  await p.locator("[data-publish-confirm]").click();
  const pub2 = await done(p, /Version 2 published/);
  const v2 = await en(K1);
  ok("B1b pass: with unsaved changes the button reads \"Save and publish\" and publishes the text on screen as version 2; version 1 reads Superseded",
    label2 === "Save and publish" && pub2 && v2.versions[0].version === 2 && v2.versions[0].body === typed && v2.versions[1].state === "Superseded", { label2, v2: v2.versions.map((v) => [v.version, v.state]) });

  // ── B2: Send me a test ──
  await body(p).fill(`${typed} (draft)`);
  await p.locator("[data-test-open]").click();
  const unsaved = await p.locator("[data-test-unsaved]").innerText({ timeout: 5_000 }).catch(() => "");
  const sendDisabled = await p.locator("[data-test-send]").isDisabled();
  ok("B2 fail: with an unsaved change the test asks to save first and Send is disabled; nothing sent", unsaved === C.testUnsaved && sendDisabled && (await mails(PUB)).length === 0, { unsaved, sendDisabled });
  await p.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await p.locator("[data-save-draft]").click();
  await done(p, new RegExp(C.saved.slice(0, 20)));
  const ownerMails0 = (await mails(OWNER)).filter((m) => m.subject.startsWith("[Test]")).length;
  await p.locator("[data-test-open]").click();
  const to = await p.locator("[data-test-to]").innerText();
  await axe(p, "the test dialog at 1440");
  await p.locator("[data-test-send]").click();
  const queued = await done(p, /Test on its way/);
  const mail = await until(async () => (await mails(PUB)).find((m) => m.subject.startsWith("[Test]")), "the test in the demo inbox").catch(() => null);
  ok("B2 pass: \"Send me a test\" names the signed-in person's own address only; the test reaches their demo inbox (\"[Test]\", Sample details), nobody else's; one ALLOWED line, nothing else sent",
    to === C.testTo(PUB) && queued && !!mail && mail.subject === `[Test] Booking confirmed for Sample client_name` && mail.body.includes("(draft)") && (await mails(PUB)).length === 1
    && (await mails(OWNER)).filter((m) => m.subject.startsWith("[Test]")).length === ownerMails0 && lines("/api/system/templates/:key/test-send", "ALLOWED", PUB_ID, K1) === 1, { to, mail });

  // ── B4: Roll back ──
  await p.locator('[data-rollback-open="1"]').click();
  await p.locator("[data-rollback-confirm]").click();
  const reasonErr = await p.getByRole("dialog").getByText(C.reasonNeeded).isVisible({ timeout: 5_000 }).catch(() => false);
  ok("B4 fail: Roll back with an empty reason is refused on its field; nothing published", reasonErr && (await en(K1)).versions.length === 2);
  await axe(p, "the Roll back dialog at 1440");
  await p.locator('[data-field="reason"]').fill("Version 2's closing line was wrong");
  await p.locator("[data-rollback-confirm]").click();
  const rb = await done(p, /Version 3 published \(a rollback of version 1\)/);
  const v3 = await en(K1);
  ok("B4 pass: Roll back to 1 with a reason publishes version 3 with version 1's wording (rollback of 1, the reason as its note); 1 and 2 stay as they were",
    rb && v3.versions[0].version === 3 && v3.versions[0].rollbackOf === 1 && v3.versions[0].body === v1.versions[0].body && v3.versions[0].note === "Version 2's closing line was wrong" && v3.versions.length === 3, v3.versions.map((v) => [v.version, v.rollbackOf, v.note]));

  // ── B6b: the draft saved on version 2 is out of date ──
  await p.reload(); await p.locator(`[data-template-key="${K1}"]`).waitFor({ timeout: 30_000 });
  const outdated = await p.locator("[data-draft-outdated]").innerText({ timeout: 10_000 }).catch(() => "");
  ok("B6b fail: an out-of-date draft offers no Save draft and no Publish, only Compare and move; the draft is not moved",
    outdated === C.outdated(2, 3) && (await p.locator("[data-publish-open]").count()) === 0 && (await p.locator("[data-save-draft]").count()) === 0 && (await en(K1)).draft?.baseVersion === 2, outdated);
  await p.locator("[data-draft-outdated]").locator("xpath=ancestor::*[@role='status'][1]").locator("[data-compare-open]").click();
  const compare = await p.locator("[data-compare]").innerText({ timeout: 10_000 });
  await axe(p, "the Compare and move dialog at 1440");
  await shot(p, "compare-1440");
  const beforeMove = (await en(K1)).draft?.baseVersion;
  await p.locator("[data-move-confirm]").click();
  const moved = await done(p, /now sits on version 3/);
  ok("B6b pass: Compare and move shows the published version 3's wording beside the draft before anything moves; \"Move my draft onto version 3\" re-saves it on version 3",
    compare.includes("Published now · version 3") && compare.includes("Your draft") && compare.includes("(draft)") && beforeMove === 2 && moved && (await en(K1)).draft?.baseVersion === 3 && await p.locator("[data-publish-open]").isVisible(), compare.slice(0, 300));

  // ── B6: a version published from a second tab (a rollback there: the draft stays) ──
  const p2 = await fresh();
  await signIn(p2, PUB);
  await openTemplate(p2, K1);
  await p2.locator('[data-rollback-open="2"]').click();
  await p2.locator('[data-field="reason"]').fill("From the second tab");
  await p2.locator("[data-rollback-confirm]").click();
  await done(p2, /Version 4 published/);
  await p2.context().close();
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Stale publish");
  await p.locator("[data-publish-confirm]").click();
  const staleTitle = await p.locator('[data-template-trouble="STALE_VERSION"]').locator("xpath=ancestor::*[@role='status'][1]").innerText({ timeout: 15_000 }).catch(() => "");
  const staleFocus = await p.waitForFunction(() => { const a = document.activeElement; return !!a && a !== document.body && !a.closest("[role=dialog]"); }, undefined, { timeout: 3_000 }).then(() => p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? ""), () => "body");
  ok("B6 fail: a version published from a second tab: Publish here reads \"Changed since you opened it\" with Load the latest; nothing published; focus on the page's next step, never the page body (review r2 I2)",
    staleTitle.includes("Changed since you opened it") && staleTitle.includes("Load the latest") && (await en(K1)).versions.length === 4 && staleFocus !== "body", { staleTitle, staleFocus });
  await p.locator("[data-load-latest]").click();
  await p.locator("[data-firms-get]").filter({ hasText: C.firmsGet(4) }).waitFor({ timeout: 10_000 });
  const outdated4 = await p.locator("[data-draft-outdated]").innerText({ timeout: 10_000 }).catch(() => "");
  const noPublish4 = (await p.locator("[data-publish-open]").count()) === 0;
  await p.locator("[data-draft-outdated]").locator("xpath=ancestor::*[@role='status'][1]").locator("[data-compare-open]").click();
  await p.locator("[data-move-confirm]").click();
  await done(p, /now sits on version 4/);
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("After loading the latest");
  await p.locator("[data-publish-confirm]").click();
  const pub5 = await done(p, /Version 5 published/);
  ok("B6 pass: after Load the latest the page says firms get version 4, the draft (on 3) asks for Compare and move before any Publish, and then the publish passes as version 5",
    outdated4 === C.outdated(3, 4) && noPublish4 && pub5 && (await en(K1)).versions[0].version === 5, { outdated4, noPublish4 });

  // ── B6c (review r1 I1): a colleague publishes while this person types; "Save and publish" saves, then stops ──
  const tok = (await api(tOwner, `${T}/${K1}/draft`, "PUT", { channel: "EMAIL", language: "en", subject: "Booking confirmed for {{ client_name }}", body: "Hello {{ client_name }}, a legal fix on {{ booking_date }}." })).body?.draft;
  const pub6 = await api(tOwner, `${T}/${K1}/publish`, "POST", { channel: "EMAIL", language: "en", note: "Legal fix", expectedVersion: 5, draft: tok });
  await body(p).fill(`${typed} Typed over the legal fix.`);
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Should not publish unseen");
  await p.locator("[data-publish-confirm]").click();
  const outdated6 = await p.locator("[data-draft-outdated]").innerText({ timeout: 15_000 }).catch(() => "");
  ok("B6c fail: a colleague's version 6 published while this person typed: \"Save and publish\" saves nothing and stops; the page says the draft is out of date (written on 5, version 6 published); no Publish; nothing published over version 6",
    pub6.status === 200 && outdated6 === C.outdated(5, 6) && (await p.locator("[data-publish-open]").count()) === 0 && (await en(K1)).versions[0].version === 6
    && !(await en(K1)).draft, { pub6: pub6.body, outdated6 });   // breaker r2 M1: nothing saved under version 6, so a reload cannot hide it
  let asked = "";
  p.once("dialog", (d) => { asked = d.message(); void d.dismiss(); });
  await p.locator("[data-back-to-list]").click();
  await p.waitForTimeout(300);
  ok("B6c (breaker r2 m6): \"← Templates\" with unsaved typing asks first; staying keeps the typing", asked === C.leaveUnsaved && p.url().includes(K1) && (await body(p).inputValue()).includes("Typed over the legal fix"), { asked, url: p.url() });
  await p.locator("[data-draft-outdated]").locator("xpath=ancestor::*[@role='status'][1]").locator("[data-compare-open]").click();
  const compare6 = await p.locator("[data-compare]").innerText({ timeout: 10_000 });
  await p.locator("[data-move-confirm]").click();
  await done(p, /now sits on version 6/);
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Seen the legal fix");
  await p.locator("[data-publish-confirm]").click();
  const pub7 = await done(p, /Version 7 published/);
  ok("B6c pass: Compare and move shows version 6's wording (the legal fix) beside the typed text; only after the move does the publish pass as version 7",
    compare6.includes("Published now · version 6") && compare6.includes("a legal fix") && pub7 && (await en(K1)).versions[0].version === 7, compare6.slice(0, 300));

  // ── B5: an ExpatReady email ──
  await openTemplate(p, K3);
  const ro = await p.locator("[data-read-only]").innerText({ timeout: 10_000 }).catch(() => "");
  await subject(p).fill("Welcome, {{ first_name }}");
  await body(p).fill("Sign in here: {{ sign_in_link }}");
  await p.locator("[data-save-draft]").click();
  const roSaved = await done(p, new RegExp(C.saved.slice(0, 20)));
  const forced = await api(tPub, `${T}/${K3}/publish`, "POST", { channel: "EMAIL", language: "en", note: "Forced", expectedVersion: 0, draft: (await api(tPub, `${T}/${K3}`)).body?.drafts?.[0]?.draft ?? "" });
  ok("B5 fail: an ExpatReady email shows a Content publisher the read-only words and no Publish or Roll back (the draft saves); a forced POST is 403 PLATFORM_OWNER_ONLY",
    ro === C.readOnly && (await p.locator("[data-publish-open]").count()) === 0 && (await p.locator("[data-rollback-open]").count()) === 0 && roSaved && forced.status === 403 && forced.body?.code === "PLATFORM_OWNER_ONLY", { ro, forced: forced.body });
  await shot(p, "expatready-email-read-only-1440");
  const po = await fresh();
  await signIn(po, OWNER);
  await openTemplate(po, K3);
  await po.locator("[data-publish-open]").click();
  const oursWords = await po.getByRole("dialog").innerText();
  await po.locator('[data-field="note"]').fill("First welcome");
  await po.locator("[data-publish-confirm]").click();
  const ownerPub = await done(po, /Version 1 published/);
  ok("B5 pass: the Platform Owner publishes the ExpatReady email from the page (\"applies to every send at once, with no notice\")", oursWords.includes(C.publishOurs) && ownerPub && (await en(K3)).versions[0]?.version === 1, oursWords.slice(0, 200));
  await po.context().close();

  // ── B7 (breaker r1 M2): another person's draft saved after this person opened the page is never replaced unseen ──
  await openTemplate(p, K2);
  await p.locator("[data-test-open]").click();
  const nothingWords = await p.locator("[data-test-nothing]").innerText({ timeout: 5_000 }).catch(() => "");
  ok("B7 (breaker r1 m3): with nothing saved and nothing published, the test dialog says so and Send is disabled", /Nothing to send yet/.test(nothingWords) && await p.locator("[data-test-send]").isDisabled(), nothingWords);
  await p.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  const theirs = "Hello {{ client_name }}, the Owner's wording.";
  const ownerDraft = await api(tOwner, `${T}/${K2}/draft`, "PUT", { channel: "EMAIL", language: "en", subject: "Your invoice", body: theirs });
  await subject(p).fill("My subject");
  await body(p).fill("Hello {{ client_name }}, my typing.");
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Mine");
  await p.locator("[data-publish-confirm]").click();
  const changed = await p.locator('[data-template-trouble="DRAFT_CHANGED"]').innerText({ timeout: 15_000 }).catch(() => "");
  const k2 = await en(K2);
  ok("B7 fail: \"Save and publish\" over a draft another person saved after this page opened stops with \"saved this draft after you opened it\"; their draft is kept, nothing published",
    ownerDraft.status === 200 && /saved this draft after you opened it/.test(changed) && k2.draft?.body === theirs && k2.versions.length === 0, { changed, k2 });
  await p.locator("[data-load-latest]").click();
  await body(p).filter({ hasText: "the Owner's wording" }).waitFor({ timeout: 10_000 });
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Read the Owner's draft");
  await p.locator("[data-publish-confirm]").click();
  const pubK2 = await done(p, /Version 1 published/);
  ok("B7 pass: Load the latest shows the other person's draft; publishing it then passes as version 1 with their words", pubK2 && (await en(K2)).versions[0]?.body === theirs);

  // ── B7b (fresh review I1): a colleague publishes this person's draft, then saves their own on the new version ──
  await body(p).fill("Hello {{ client_name }}, my second draft.");
  await p.locator("[data-save-draft]").click();
  await done(p, new RegExp(C.saved.slice(0, 20)));
  const mine = (await api(tOwner, `${T}/${K2}`)).body?.drafts?.[0]?.draft;
  const pubMine = await api(tOwner, `${T}/${K2}/publish`, "POST", { channel: "EMAIL", language: "en", note: "Published by the Owner", expectedVersion: 1, draft: mine });
  const colleague = "Hello {{ client_name }}, the Owner's next draft.";
  await api(tOwner, `${T}/${K2}/draft`, "PUT", { channel: "EMAIL", language: "en", subject: "Your invoice", body: colleague });
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill("Mine again");
  await p.locator("[data-publish-confirm]").click();
  await p.locator('[data-template-trouble="STALE_VERSION"]').waitFor({ timeout: 15_000 });
  await p.locator("[data-load-latest]").click();
  await body(p).filter({ hasText: "the Owner's next draft" }).waitFor({ timeout: 10_000 });
  const settled = await p.locator("[data-draft-outdated]").waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false);
  const outdatedB7b = await p.locator("[data-draft-outdated]").count(), draftLine = await p.locator("[data-draft-line]").innerText();
  ok("B7b (fresh review I1): after Load the latest, a colleague's draft on the newest version is shown as theirs on that version: no \"out of date\", no \"Your draft\" comparison, Publish offered; nothing published by the stale click",
    pubMine.status === 200 && settled && outdatedB7b === 0 && /on version 2/.test(draftLine) && await p.locator("[data-publish-open]").isVisible() && (await en(K2)).versions.length === 2, { pubMine: pubMine.body, outdatedB7b, draftLine });

  // ── N: no key, unknown key ──
  const ps = await fresh();
  await signIn(ps, SUPPORT);
  await ps.goto(`${BASE}/system/templates`);
  const notYours = await ps.locator('[data-not-yours="/system/templates"]').innerText({ timeout: 15_000 }).catch(() => "");
  const supMenu = await ps.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts().catch(() => [] as string[]);
  ok("N fail: a Support member (no system/template:list) has no Templates entry and reads the no-key words on the address", /permission this page needs/.test(notYours) && !supMenu.includes("Templates"), { notYours, supMenu });
  await ps.context().close();
  await p.goto(`${BASE}/system/templates/nothing.pf120b_${RUN}`);
  const nf = await p.locator("[data-template-not-found]").innerText({ timeout: 15_000 }).catch(() => "");
  ok("N fail: an unknown key reads \"We can't find this template.\" with Back to Templates", nf === C.notFound && await p.getByRole("link", { name: "Back to Templates" }).isVisible(), nf);
  await p.context().close();

  // ── K: keyboard only, and 1024 ──
  const pk = await fresh(1024, 800);
  // PF120-K-FLAKE: CI's headless shell can draw a frame late; the old arrow-key handler moved focus on the next frame and
  // took it back from the message mid-typing (merge batches 47711202618, 47720057278 saved "Hello {{ client_na"). Every
  // frame here is 30 ms late, so focus work left to a frame fails this walk every time, on any machine.
  await pk.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { setTimeout(() => raf(cb), 30); return 0; }; });
  await signIn(pk, PUB);
  await pk.goto(`${BASE}/system/templates?q=${RUN}`);
  await row(pk, K2).waitFor({ timeout: 30_000 });
  await axe(pk, "the Templates list at 1024");
  const focusOn = async (sel: string, max = 60) => { for (let i = 0; i < max; i++) { await pk.keyboard.press("Tab"); if (await pk.evaluate((s) => !!document.activeElement?.matches(s), sel)) return true; } return false; };
  const toLink = await focusOn(`[data-template-row="${K1}"] a`);
  await pk.keyboard.press("Enter");
  await pk.locator(`[data-template-key="${K1}"]`).waitFor({ timeout: 30_000 });
  const toTest = await focusOn("[data-test-open]");
  await pk.keyboard.press("Enter");
  await pk.getByRole("dialog").waitFor({ timeout: 10_000 });
  await pk.keyboard.press("Escape");
  await pk.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  const focusBack = await pk.waitForFunction(() => !!document.activeElement?.matches("[data-test-open]"), undefined, { timeout: 2_000 }).then(() => true, () => false);
  const focusedNow = await pk.evaluate(() => document.activeElement?.outerHTML.slice(0, 160) ?? "none");
  ok("K pass (review r1 I2, WCAG 2.4.3): Escape on a dialog gives focus back to the button that opened it", toTest && focusBack, { toTest, focusBack, focusedNow });
  const toTab = await focusOn('[data-channel-tab="EMAIL"]');
  await pk.keyboard.press("ArrowRight");
  const onWa = await pk.locator('[data-channel-tab="WHATSAPP"][aria-selected="true"]').waitFor({ timeout: 5_000 }).then(() => true, () => false);
  const toBody = await focusOn('[data-field="body"]');
  await pk.keyboard.type("Hello {{ client_name }}, your booking is confirmed.");
  const toSave = await focusOn("[data-save-draft]");
  const atSave = await pk.evaluate(() => document.activeElement?.outerHTML.slice(0, 160) ?? "none");
  await pk.keyboard.press("Enter");
  const kSaved = await done(pk, new RegExp(C.saved.slice(0, 20)));
  const wa = (await open1(K1)).drafts.find((d) => d.channel === "WHATSAPP" && d.language === "en");
  ok("K pass: keyboard only: Tab to a template and Enter, the arrow key moves to the WhatsApp tab, type the message, Tab to Save draft and Enter: the WhatsApp draft is saved",
    toLink && toTab && onWa && toBody && toSave && kSaved && wa?.body === "Hello {{ client_name }}, your booking is confirmed.", { toLink, toTab, onWa, toBody, toSave, kSaved, atSave, waBody: wa?.body ?? null });
  await axe(pk, "the workspace at 1024");
  await shot(pk, "workspace-1024");
  await pk.context().close();
  ok("K: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
