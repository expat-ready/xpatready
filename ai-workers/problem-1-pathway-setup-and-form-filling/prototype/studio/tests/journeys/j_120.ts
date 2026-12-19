// J-120 (map row 120, R1.120: our global templates and system emails), qa's gate A walk by screens, written by the qa lane
// when PF-120 part 3b (#5512) merged (7 Dec). Done when, narrowed by P-916 (5 Dec): "staff draft and publish a template with
// refusals and versions, 'Send me a test' to the sender only" (clause 2, the 7-day notice, is R1.120-later: parts 2 and 4).
// Beyond the builders' checks (check_pf120_templates.ts, check_pf120_templates_browser.ts), each step checked underneath
// (the API, the versions, the demo inbox, our staff's audit trail):
//   C1 (draft and publish, with refusals and versions): a Content publisher reaches Templates from the console menu, opens a
//      template from the catalogue, saves a draft (no version yet); Publish with no change note is refused on its field;
//      Publish with a field the template does not have is refused on the field in words, nothing published; fixed and
//      published: version 1, with a non-English note kept exactly; "Save and publish" publishes version 2 (1 Superseded);
//      Roll back needs a reason, then publishes version 3 as a rollback of 1; the page lists the versions newest first.
//   C1 walls: an ExpatReady email is read-only to a Content publisher (no Publish, no Roll back; a forced POST is 403
//      PLATFORM_OWNER_ONLY); the Platform Owner publishes it from the page; Support (no key) reads the no-key words.
//   C3 (a test send reaches the sender only): "Send me a test" names the signed-in person's own address; the test reaches
//      only their demo inbox, "[Test]" in the subject, and writes one ALLOWED audit line; nobody else gets one.
//   N  the next capability's first step: a firm's Owner reads the ExpatReady email just published (the firm's side,
//      R1.46 / R1.120-later part 4): read-only, version 1, the wording the Owner published.
// Sample staff and templates only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j120 4479 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j120 4479 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_120.ts j120 4479
// (HEADED=1 under xvfb-run for a headed walk.)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { TEMPLATES_COPY as C } from "../../web/src/modules/system/templates-contract.ts";
import { client, recorder } from "../runtime/api.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j120", Number(process.argv[3] ?? 4479)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-120", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const until = async <T>(fn: () => Promise<T | null | undefined>, ms = 20_000): Promise<T | null> => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await new Promise((r) => setTimeout(r, 250)); }
};
const RUN = Date.now().toString(36);
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com", PUB = `publisher.${RUN}@expatready.com`;
const T = "/system/templates";
const K1 = `bookings.j120_${RUN}.confirmed`, K3 = `platform.j120_${RUN}.welcome`;
const NOTE = "Première version — 初版";

await api(null, "/session");
// GJ1 (R1.80, P-1100): the Content publisher joins through the screens (the Owner invites them on Staff, they accept from
// the emailed link), as j_117 W1-W2 does for an Admin; no SQL makes them. The Owner is the sample Platform Owner (a demo
// identity, allowed as the starting point). Its token reads the templates back and makes the catalogue entries below.
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const tOwner = await token(OWNER);
if (!tOwner) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_SYSTEM_IDENTITY=local)"); process.exit(2); }
let PUB_ID = "", tPub = "";
type V = { channel: string; language: string; version: number; state: string; body: string; rollbackOf: number | null; note: string | null };
const en = async (key: string) => {
  const t = (await api(tOwner, `${T}/${key}`)).body as { versions: V[]; drafts: { channel: string; language: string; baseVersion: number; body: string }[] };
  return { versions: t.versions.filter((v) => v.channel === "EMAIL" && v.language === "en"), draft: t.drafts.find((d) => d.channel === "EMAIL" && d.language === "en") };
};
type Mail = { subject: string; body: string };
const mails = async (to: string) => ((await api(null, `/demo/platform-inbox?address=${encodeURIComponent(to)}`)).body?.messages ?? []) as Mail[];
const auditLines = (staffId: string, key: string) => Number(sql(`select count(*) from plat_system_audit where route = '/api/system/templates/:key/test-send' and outcome = 'ALLOWED' and staff_id::text = '${staffId}' and target::text like '%${key}%'`));

// The catalogue entries are made through our console's API, as the concept says (Q3: no create screen in Release 1).
const base = { recipient: "the client", priority: "MUST", release: "R1", defaultPurpose: "TRANSACTIONAL" };
const made = await Promise.all([
  api(tOwner, T, "POST", { ...base, key: K1, name: `Booking confirmed ${RUN}`, kind: "AUTOMATIC", firingClass: 1, owningModule: `Bookings ${RUN}`, channels: ["EMAIL"], fields: { client_name: ["EMAIL"], booking_date: ["EMAIL"] } }),
  api(tOwner, T, "POST", { ...base, key: K3, name: `Welcome to ExpatReady ${RUN}`, kind: "EXPATREADY_EMAIL", owningModule: `Account ${RUN}`, recipient: "the firm's Owner", channels: ["EMAIL"], fields: { first_name: ["EMAIL"], sign_in_link: ["EMAIL"] }, mustKeep: ["sign_in_link"] }),
]);
ok("J-120 setup: two Sample catalogue entries (an automatic message, an ExpatReady email)", made.every((m) => m.status === 201), made.map((m) => m.body));

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const fresh = async (width = 1440, height = 900) => { const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const axe = async (p: Page, what: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-120 axe-core finds no WCAG 2.2 A/AA violation: ${what}`, r.violations.length === 0, r.violations.map((v) => v.id).join(", ")); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const body = (p: Page) => p.locator('[data-field="body"]');
const subject = (p: Page) => p.locator('[data-field="subject"]');
const done = (p: Page, re: RegExp) => p.locator("[data-template-done]").filter({ hasText: re }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
const saveDraft = async (p: Page) => { await p.locator("[data-save-draft]").click(); return done(p, new RegExp(C.saved.slice(0, 20))); };

try {
  // ------------------------------------------------------------------------------------------- C0: the Content publisher joins by screens
  const pi = await fresh();
  await signIn(pi, OWNER);
  await pi.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Staff" }).click();
  await pi.locator(`[data-staff-row="${OWNER}"]`).waitFor({ timeout: 30_000 });
  await pi.getByRole("button", { name: "Invite new staff member" }).click();
  await pi.getByLabel("Full name").fill(`Content publisher ${RUN}`);
  await pi.getByLabel("Work email").fill(PUB);
  await pi.locator(`[data-role="platform-content-publisher"]`).check();
  const countries = pi.getByRole("textbox", { name: "Countries" });
  ok("J-120 C0 (GJ1 staff set-up): ticking Content publisher shows its countries, pre-set to Canada", /\bCA\b/.test(await countries.inputValue()), await countries.inputValue());
  await pi.getByRole("button", { name: "Send invite" }).click();
  await pi.locator("[data-staff-done]").waitFor({ timeout: 15_000 });
  ok("J-120 C0: the Owner's invite is listed Invited on Staff", (await pi.locator(`[data-staff-row="${PUB}"] [data-staff-status]`).innerText()) === "Invited");
  const link = await until(async () => /(http:\/\/\S+\/system\/accept-invite#token=[A-Za-z0-9_-]+)/.exec((await mails(PUB))[0]?.body ?? "")?.[1]);
  ok("J-120 C0: one invite mail with its link reached the demo inbox", !!link && (await mails(PUB)).length === 1);
  const pa = await fresh();
  await pa.goto(link ?? `${BASE}/system/accept-invite`);
  await pa.getByLabel("Password", { exact: true }).fill("publisher-sample-password-1");
  await pa.getByLabel("Type it again").fill("publisher-sample-password-1");
  await pa.getByRole("button", { name: "Save password" }).click();
  await pa.getByRole("button", { name: "Set up my second step" }).click();
  await pa.locator("[data-accept-done]").waitFor({ timeout: 15_000 });
  await pa.context().close(); await pi.context().close();
  PUB_ID = sql(`select id from plat_system_staff where email = '${PUB}'`);
  const role = sql(`select string_agg(g.role_code, ',') from plat_system_role_grant g where g.staff_id::text = '${PUB_ID}' and g.ended_at is null`);
  tPub = await token(PUB);
  ok("J-120 C0 pass: the invitee set a password and second step; they are a Content publisher (read back) and can sign in", !!PUB_ID && role === "platform-content-publisher" && !!tPub, { PUB_ID, role });

  // ------------------------------------------------------------------------------------------- C1: draft and publish
  const p = await fresh();
  await signIn(p, PUB);
  await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Templates" }).click();
  const row1 = p.locator(`[data-template-row="${K1}"]`);
  await row1.waitFor({ timeout: 30_000 });
  ok("J-120 C1: a Content publisher reaches Templates from the console menu; the new template is listed \"Not published\"", (await row1.locator("[data-template-published]").innerText()).includes(C.notPublished));
  await shot(p, "01-catalogue-1440");
  await axe(p, "the Templates catalogue at 1440");
  await row1.getByRole("link").click();
  await p.locator(`[data-template-key="${K1}"]`).waitFor({ timeout: 30_000 });
  await subject(p).fill("Booking confirmed for {{ client_name }}");
  await body(p).fill("Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed. Your file: {{ case_ref }}.");
  const saved = await saveDraft(p);
  const afterDraft = await en(K1);
  ok("J-120 C1: Save draft keeps the draft; no version is published (firms get nothing)", saved && afterDraft.draft?.body.includes("case_ref") === true && afterDraft.versions.length === 0);
  await p.locator("[data-publish-open]").click();
  await p.locator("[data-publish-confirm]").click();
  const noteErr = await p.getByRole("dialog").getByText(C.noteNeeded).isVisible({ timeout: 5_000 }).catch(() => false);
  ok("J-120 C1 fail: Publish with no change note is refused on its field; nothing published", noteErr && (await en(K1)).versions.length === 0);
  await p.locator('[data-field="note"]').fill(NOTE);
  await p.locator("[data-publish-confirm]").click();
  await p.locator("[data-refusal-summary]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const describedBy = await body(p).getAttribute("aria-describedby");
  const onField = describedBy ? await p.locator(`[id="${describedBy}"]`).innerText().catch(() => "") : "";
  await shot(p, "02-refusal-on-field-1440");
  ok("J-120 C1 fail: a field the template does not have is refused on the body field in words (\"{{ case_ref }} is not a field of this template.\"); the text stays as typed; nothing published",
    /\{\{ case_ref \}\} is not a field of this template/.test(onField) && await body(p).getAttribute("aria-invalid") === "true" && (await body(p).inputValue()).includes("case_ref") && (await en(K1)).versions.length === 0, onField.slice(0, 200));
  await axe(p, "the workspace with a refusal at 1440");
  await body(p).fill("Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed.");
  await saveDraft(p);
  await p.locator("[data-publish-open]").click();
  await p.locator('[data-field="note"]').fill(NOTE);
  await p.locator("[data-publish-confirm]").click();
  const pub1 = await done(p, /Version 1 published/);
  const v1 = await en(K1);
  ok("J-120 C1 pass: fixed and published: version 1 is Published, its non-English note kept exactly; the page says firms get version 1",
    pub1 && v1.versions.length === 1 && v1.versions[0].state === "Published" && v1.versions[0].note === NOTE && (await p.locator("[data-firms-get]").innerText()).includes(C.firmsGet(1)), v1.versions);
  const typed = "Hello {{ client_name }},\nyour booking on {{ booking_date }} is confirmed. See you then.";
  await body(p).fill(typed);
  await p.locator("[data-publish-open]").click();
  const label = await p.locator("[data-publish-confirm]").innerText();
  await p.locator('[data-field="note"]').fill("Added a closing line");
  await p.locator("[data-publish-confirm]").click();
  const pub2 = await done(p, /Version 2 published/);
  const v2 = await en(K1);
  ok("J-120 C1 pass: with unsaved changes the button reads \"Save and publish\" and publishes the text on screen as version 2; version 1 reads Superseded",
    label === "Save and publish" && pub2 && v2.versions[0].version === 2 && v2.versions[0].body === typed && v2.versions[1].state === "Superseded", { label, v: v2.versions.map((v) => [v.version, v.state]) });
  await p.locator('[data-rollback-open="1"]').click();
  await p.locator("[data-rollback-confirm]").click();
  const reasonErr = await p.getByRole("dialog").getByText(C.reasonNeeded).isVisible({ timeout: 5_000 }).catch(() => false);
  ok("J-120 C1 fail: Roll back with no reason is refused on its field; nothing published", reasonErr && (await en(K1)).versions.length === 2);
  await p.locator('[data-field="reason"]').fill("The closing line was wrong");
  await p.locator("[data-rollback-confirm]").click();
  const rb = await done(p, /Version 3 published \(a rollback of version 1\)/);
  const v3 = await en(K1);
  const listed = await p.locator("[data-rollback-open]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-rollback-open"))));
  await shot(p, "03-versions-1440");
  ok("J-120 C1 pass: Roll back to 1 with a reason publishes version 3 with version 1's wording (rollback of 1, the reason as its note); 1 and 2 are kept; the page lists the older versions newest first",
    rb && v3.versions.length === 3 && v3.versions[0].version === 3 && v3.versions[0].rollbackOf === 1 && v3.versions[0].body === v1.versions[0].body && v3.versions[0].note === "The closing line was wrong"
    && listed.length >= 2 && listed.every((n, i) => i === 0 || n < listed[i - 1]), { listed, v: v3.versions.map((v) => [v.version, v.rollbackOf]) });

  // ------------------------------------------------------------------------------- C3: "Send me a test", sender only
  await p.reload(); await p.locator(`[data-template-key="${K1}"]`).waitFor({ timeout: 30_000 });
  const ownerTests0 = (await mails(OWNER)).filter((m) => m.subject.startsWith("[Test]")).length;
  await p.locator("[data-test-open]").click();
  const to = await p.locator("[data-test-to]").innerText();
  await axe(p, "the test dialog at 1440");
  await p.locator("[data-test-send]").click();
  const queued = await done(p, /Test on its way/);
  const mail = await until(async () => (await mails(PUB)).find((m) => m.subject.startsWith("[Test]")));
  ok("J-120 C3: \"Send me a test\" names only the signed-in person's own address; the test reaches their demo inbox marked [Test] with Sample details; nobody else gets one; one ALLOWED audit line",
    to === C.testTo(PUB) && queued && !!mail && /^\[Test\] Booking confirmed for Sample/.test(mail.subject) && (await mails(PUB)).filter((m) => m.subject.startsWith("[Test]")).length === 1
    && (await mails(OWNER)).filter((m) => m.subject.startsWith("[Test]")).length === ownerTests0 && auditLines(PUB_ID, K1) === 1, { to, subject: mail?.subject });
  await shot(p, "04-test-sent-1440");

  // ------------------------------------------------------------------------- C1 walls: an ExpatReady email; no key
  await p.goto(`${BASE}/system/templates/${K3}`); await p.locator(`[data-template-key="${K3}"]`).waitFor({ timeout: 30_000 });
  const ro = await p.locator("[data-read-only]").innerText({ timeout: 10_000 }).catch(() => "");
  const forced = await api(tPub, `${T}/${K3}/publish`, "POST", { channel: "EMAIL", language: "en", note: "Forced", expectedVersion: 0, draft: "" });
  ok("J-120 C1 wall: an ExpatReady email is read-only to a Content publisher (the page says why; no Publish, no Roll back); a forced publish is 403 PLATFORM_OWNER_ONLY",
    ro === C.readOnly && (await p.locator("[data-publish-open]").count()) === 0 && (await p.locator("[data-rollback-open]").count()) === 0 && forced.status === 403 && forced.body?.code === "PLATFORM_OWNER_ONLY", { ro, forced: forced.body });
  await p.context().close();
  const ps = await fresh(1024, 800);
  await signIn(ps, SUPPORT);
  const supMenu = await ps.getByRole("navigation", { name: "Console" }).innerText();
  await ps.goto(`${BASE}/system/templates`);
  // R1.120 (nightly 10 Dec, walks batch 5): read the answer, never the frame's "Checking who is signed in…" before the
  // session check settles (probed 5+5 times, me delayed 0 and 2.5 s: the page always settles on the no-key words).
  const noKey = await ps.locator('[data-not-yours="/system/templates"]').innerText({ timeout: 15_000 }).catch(async () => `not settled: ${await ps.locator("main").innerText().catch(() => "")}`);
  ok("J-120 C1 wall: Support (no template key) has no Templates entry and reads the no-key words on the address", !supMenu.includes("Templates") && /permission this page needs/.test(noKey), noKey.slice(0, 160));
  await ps.context().close();
  const po = await fresh(1024, 800);
  await signIn(po, OWNER);
  await po.goto(`${BASE}/system/templates/${K3}`); await po.locator(`[data-template-key="${K3}"]`).waitFor({ timeout: 30_000 });
  const welcome = "Welcome, {{ first_name }}. Sign in here: {{ sign_in_link }}";
  await subject(po).fill("Welcome, {{ first_name }}");
  await body(po).fill(welcome);
  await saveDraft(po);
  await po.locator("[data-publish-open]").click();
  const oursWords = await po.getByRole("dialog").innerText();
  await po.locator('[data-field="note"]').fill("First welcome");
  await po.locator("[data-publish-confirm]").click();
  const ownerPub = await done(po, /Version 1 published/);
  await shot(po, "05-owner-publishes-ours-1024");
  await axe(po, "an ExpatReady email's workspace at 1024");
  ok("J-120 C1 pass: the Platform Owner publishes the ExpatReady email from the page at 1024, told it applies to every send at once", oursWords.includes(C.publishOurs) && ownerPub && (await en(K3)).versions[0]?.version === 1, oursWords.slice(0, 160));
  await po.context().close();

  // ------------------------------------------------------------------- N: the firm's side reads what we published
  const firm = await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", email: sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.actor_id = 'user-O'`), secondStep: true });
  const read = await api(firm.body?.token ?? null, `/platform/global-templates/${K3}`);
  ok("J-120 N (next step): a firm's Owner reads the ExpatReady email just published: read-only, version 1, the Owner's wording",
    read.status === 200 && read.body?.readOnly === true && read.body?.wording?.[0]?.version === 1 && JSON.stringify(read.body?.wording?.[0] ?? {}).includes("Sign in here"), { status: read.status, body: JSON.stringify(read.body).slice(0, 300) });
  ok("J-120: no page errors in the walk", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary());
