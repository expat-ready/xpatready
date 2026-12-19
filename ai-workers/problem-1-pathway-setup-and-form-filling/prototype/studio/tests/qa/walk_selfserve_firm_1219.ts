// qa 19 Dec (Lead 21): a firm made by sign-up, walked by clicks, never a Sample person, on an isolated copy of today's main
// (live AI off, US$0, never :4400, nothing on staging). Confirms or refutes QA-1545 to QA-1549:
//   QA-1545 the new firm stays PROVISIONING (no page starts the no-card trial): its booking page, web form and mailbox;
//   QA-1546 the mailbox refusal's words;
//   QA-1547 an invited Case Manager opens a case from the client's page (and the Cases page's door);
//   QA-1548 a won client whose lead was added by hand: the offer card;
//   QA-1549 Invoices: a way to make an invoice or add a line.
// Only the demo inbox (the copy's stand-in for email) and GET reads of what a page already shows are used besides clicks; the
// state of the firm is read from the screens, plus one note line from GET /api/platform/me for the record.
//   zsh studio/tools/isolated.sh qa_self 4481 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_selfserve_firm_1219.ts 4481 <out dir>
import { chromium, type Browser, type Page } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-self";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
const run = Date.now().toString(36);
const lines: string[] = [];
const say = (s: string) => { console.log(s); lines.push(s); };
let pass = 0, fail = 0;
/** cond true = the bug row is right (the fault shows); recorded either way. */
const finding = (row: string, what: string, shows: boolean, detail?: unknown) => say(`${shows ? "CONFIRMED" : "NOT-SEEN"} ${row} ${what}${detail === undefined ? "" : ` · ${JSON.stringify(detail).slice(0, 500)}`}`);
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; say(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail).slice(0, 500)}`}`); };
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const shot = (p: Page, n: string) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: false });
const text = async (p: Page, sel = "main") => (await p.locator(sel).first().innerText({ timeout: 3000 }).catch(() => "")).replace(/\s+/g, " ").trim();
const inbox = async (p: Page, to: string, subject: RegExp) => {
  for (let i = 0; i < 60; i++) {
    const r = await p.request.get(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(to)}`);
    const m = ((await r.json().catch(() => ({}))).messages ?? []).find((x: { subject: string }) => subject.test(x.subject));
    if (m) return m as { subject: string; body: string };
    await p.waitForTimeout(500);
  }
  return null;
};
async function signIn(p: Page, key: string, email: string) {
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill(key); await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  return p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 }).then(() => true, () => false);
}
async function open(p: Page, at: string) {
  await p.goto(`${BASE}${at}`, { waitUntil: "networkidle" }).catch(() => undefined);
  await p.locator("main h1, h1").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  await p.waitForTimeout(1200);
}

// ───────────────────────────── 0. Setup: released programs on the platform (as on staging), before the firm signs up, so
// the new firm's services link to them (firm-seed). One call as the configuration author; no Sample person acts in the firm.
if (process.env.RELEASED !== "0") {
  const c0 = await browser.newContext(); const p0 = await c0.newPage();
  const has = await (await p0.request.get(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } })).json().catch(() => ({}));
  if (!has?.cases?.length) { const r = await p0.request.post(`${BASE}/api/demo/load`, { headers: { "x-actor": "user-A", "content-type": "application/json" }, data: { sample: "configured" }, timeout: 600_000 }); say(`note setup: the configured sample loaded (${r.status()}), so programs are released on this copy`); }
  await c0.close();
}

// ───────────────────────────── 1. Sign a firm up by its own clicks
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript({ content: "window.__name = (f) => f;" });
const p = await ctx.newPage();
const ownerEmail = `owner.self.${run}@example.com`, firmName = `Sample Self Firm ${run}`;
await open(p, "/pricing");
await p.locator("[data-start]").first().click();
await p.waitForURL(/\/sign-up/, { timeout: 15_000 }).catch(() => undefined);
await p.getByLabel("Work email").fill(ownerEmail);
await p.getByLabel("Password", { exact: true }).fill("Correct-horse-9!");
await p.getByLabel("Firm name").fill(firmName);
// A firm of a few people: "Up to 4 users" (a Solo plan has one seat, so it could invite nobody).
await p.locator("[data-signup-plan-change]").click();
await p.getByLabel("Choose a plan").selectOption({ label: "Up to 4 users" }).catch(async () => { await p.getByLabel("Choose a plan").selectOption("team"); });
await p.getByRole("button", { name: "Done" }).click();
say(`note plan: ${await p.locator("[data-signup-plan-line]").innerText().catch(() => "")}`);
await p.locator("[data-signup-terms] input[type=checkbox]").check();
await p.waitForTimeout(4000);
await p.locator("[data-signup-submit]").click();
const checkSent = await p.locator("[data-signup-check]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
ok("1 sign-up: the form is sent and asks to check the email", checkSent, await text(p));
const mail = await inbox(p, ownerEmail, /verification code/i);
const link = /(http:\/\/\S+\/sign-up\/verify#token=[A-Za-z0-9_-]+&code=\d{6})/.exec(mail?.body ?? "")?.[1] ?? "";
ok("1 sign-up: the email's link arrives in the demo inbox", !!link, mail?.subject);
await p.goto(link.replace(/^http:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
await p.locator("[data-signup-confirm]").click();
const key = (await p.locator("[data-signup-firm-key]").innerText({ timeout: 20_000 }).catch(() => "")).trim();
ok("1 sign-up: Email confirmed, the firm key shown", !!key, await text(p, "section"));
say(`note verify page after confirming: ${await text(p, "section")}`);
await shot(p, "01-email-confirmed");
// If the page offers a password step, take it (as a person would).
const setPw = p.locator("[data-signup-set-password]");
if (await setPw.count()) { say("note the verify page offers 'Choose your password'"); }
ok("1 the new firm's Owner signs in", await signIn(p, key, ownerEmail));
await open(p, "/home");
say(`note Home: ${(await text(p)).slice(0, 500)}`);
await shot(p, "02-home");
const me = await p.evaluate(async () => { const t = sessionStorage.getItem("xr-staff-token") ?? localStorage.getItem("xr-staff-token"); return t ? "token" : "no token"; });
say(`note session: ${me}`);

// ───────────────────────────── 2. QA-1545 / QA-1546: what a not-started firm can do
await open(p, "/settings/billing");
const billing = await text(p);
say(`note Settings › Billing: ${billing.slice(0, 600)}`);
await shot(p, "03-billing");
finding("QA-1545", "Billing offers no way to start the no-card trial (no 'start'/'free trial' action)", !(await p.getByRole("button", { name: /trial/i }).count()) && !(await p.getByRole("link", { name: /trial/i }).count()), billing.slice(0, 300));
await open(p, `/book/${key}`);
const book = await text(p, "body");
say(`note public booking page /book/${key}: ${book.slice(0, 400)}`);
await shot(p, "04-booking-page");
finding("QA-1545", "the firm's public booking page is closed", !/\bBook\b.*\d{1,2}:\d{2}|data-slot/.test(book) && (await p.locator("[data-slot]").count()) === 0, book.slice(0, 200));
await open(p, "/front-office/settings/web-form");
const wf = await text(p);
say(`note Web form settings: ${wf.slice(0, 500)}`);
const on = p.getByRole("button", { name: "Switch the form on" });
if (await on.count()) { await on.click(); await p.waitForTimeout(2500); say(`note after Switch the form on: ${(await text(p)).slice(0, 300)}`); }
const hosted = await p.getByLabel("Hosted form page").inputValue({ timeout: 5000 }).catch(() => "");
if (hosted) {
  const v = await browser.newContext(); const vp = await v.newPage();
  await vp.goto(hosted.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" }); await vp.waitForTimeout(1500);
  const wtxt = await text(vp, "body");
  say(`note hosted web form: ${wtxt.slice(0, 300)}`);
  await vp.screenshot({ path: `${OUT}/05-web-form-hosted.png` });
  finding("QA-1545", "the hosted web enquiry form is not available", /This form is not available/.test(wtxt), wtxt.slice(0, 160));
  await v.close();
} else say("note no hosted web form link on the settings page");
await shot(p, "05-web-form-settings");
await open(p, "/platform/connections");
say(`note Connections: ${(await text(p)).slice(0, 500)}`);
await shot(p, "06-connections");
const answers: string[] = [];
p.on("response", async (r) => { if (/\/api\/.*(mailbox|connection|oauth|google)/i.test(r.url()) && r.request().method() !== "GET") answers.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()} ${(await r.text().catch(() => "")).slice(0, 300)}`); });
await p.route(/accounts\.google\.com/, (rt) => { answers.push(`navigates to Google: ${rt.request().url().slice(0, 120)}`); return rt.abort(); });
await p.getByRole("button", { name: /Connect your email/ }).click().catch(() => undefined);
await p.getByRole("button", { name: "Gmail", exact: true }).click({ timeout: 5000 }).catch(() => undefined);
await p.waitForTimeout(3500);
const after = await text(p);
say(`note after Connect your email › Gmail: url ${p.url()} · answers ${JSON.stringify(answers)} · ${after.slice(0, 400)}`);
await shot(p, "07-connect");
if (/fake-mailbox\/consent/.test(p.url())) {
  await p.getByLabel(/Test mailbox address/).fill(`info@${key}.example.com`).catch(() => undefined);
  await p.getByRole("button", { name: /Allow/ }).click().catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(2500);
  const back = await text(p, "body");
  say(`note after Allow (test mailbox): url ${p.url()} · ${back.slice(0, 700)}`);
  answers.push(back);
  await shot(p, "07b-after-allow");
}
const seen = `${after} ${answers.join(" ")}`;
finding("QA-1546", "the mailbox refusal blames the person's role, though the Owner is signed in", /role/i.test(seen), (seen.match(/[^.]*\brole[^.]*\.?/i) ?? [seen.slice(0, 200)])[0]);
finding("QA-1545", "the mailbox is refused for the not-started firm (Allow ends in a refusal, nothing connected)", /Not connected/.test(seen), (seen.match(/Not connected[^.]*\./) ?? [""])[0]);
writeFileSync(`${OUT}/state.json`, JSON.stringify({ key, ownerEmail }));

// ───────────────────────────── 3. Invite a Case Manager; they accept
await open(p, "/platform/team");
await p.locator("[data-invite-open]").click();
await p.locator("[data-invite-form]").waitFor({ timeout: 10_000 });
const cmEmail = `cm.self.${run}@example.com`;
await p.getByLabel("Email, person 1").fill(cmEmail);
await p.locator("[data-invite-row='1']").getByLabel(/Case Manager/i).first().check().catch(async () => { await p.locator("[data-invite-row='1']").getByText(/Case Manager/i).first().click(); });
say(`note invite form: ${(await text(p, "[data-invite-form]")).slice(0, 400)}`);
await shot(p, "08-invite");
await p.locator("[role=dialog] button").filter({ hasText: /^(Send|Invite)/ }).last().click();
await p.waitForTimeout(2500);
say(`note after sending the invitation: ${(await text(p)).slice(0, 300)}`);
const inv = await inbox(p, cmEmail, /.*/);
const invLink = /(http:\/\/\S+\/invitation#\S+)/.exec(inv?.body ?? "")?.[1] ?? "";
ok("3 the invitation reaches the demo inbox with its link", !!invLink, inv?.subject);
const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await c2.addInitScript({ content: "window.__name = (f) => f;" });
const q = await c2.newPage();
await q.goto(invLink.replace(/^http:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
await q.locator("[data-accept-continue]").click({ timeout: 15_000 }).catch(() => undefined);
await q.waitForTimeout(3000);
say(`note after accepting: url ${q.url()} · ${(await text(q, "body")).slice(0, 400)}`);
await q.screenshot({ path: `${OUT}/09-accepted.png` });
writeFileSync(`${OUT}/state.json`, JSON.stringify({ key, ownerEmail, cmEmail }));
const buttons = async (pg: Page) => (await pg.locator("main button:visible, main a:visible").allInnerTexts().catch(() => [] as string[])).map((t) => t.trim()).filter(Boolean).slice(0, 40);
const posts: string[] = [];
const watch = (pg: Page, who: string) => pg.on("response", async (r) => { if (r.request().method() !== "GET" && /\/api\//.test(r.url())) posts.push(`${who} ${r.request().method()} ${new URL(r.url()).pathname} ${r.status()} ${r.status() >= 400 ? (await r.text().catch(() => "")).slice(0, 260) : ""}`); });
watch(p, "owner"); watch(q, "cm");

// ───────────────────────────── 4. The Owner's own licence record (so the case door is tried with a licence on file)
await open(p, "/account/licence");
say(`note My licence: ${(await text(p)).slice(0, 500)} · fields ${JSON.stringify(await p.locator("main input:visible, main select:visible").evaluateAll((es) => es.map((e) => (e as HTMLInputElement).labels?.[0]?.textContent?.trim() ?? e.getAttribute("name"))))}`);
await p.getByLabel("Representative type").selectOption({ index: 1 }).catch(() => undefined);
await p.waitForTimeout(500);
const body = p.getByLabel("Licensing body"); if (await body.count() && !(await body.inputValue().catch(() => ""))) await body.selectOption({ index: 1 }).catch(() => undefined);
await p.getByLabel("Licence number").fill("R700001");   // Sample, made up
await p.locator("[data-licence-save]").click();
await p.waitForTimeout(2500);
say(`note My licence after saving (Sample number R700001): ${(await text(p)).slice(0, 300)}`);
await shot(p, "10-my-licence");

// ───────────────────────────── 5. The Case Manager: a lead added by hand, engaged, converted to a client
await open(q, "/front-office/leads");
await q.getByRole("button", { name: "Add a lead" }).first().click();
await q.getByLabel("First name").fill("Hand"); await q.getByLabel(/Last name/).fill(`Lead ${run}`);
await q.getByLabel("Email").fill(`hand.${run}@example.com`); await q.getByLabel("Source").fill("Phone call");
await q.waitForTimeout(1200);
await q.getByRole("button", { name: "Save lead" }).click();
await q.waitForURL(/\/front-office\/leads\/[^/?]+$/, { timeout: 20_000 }).catch(() => undefined);
ok("5 the Case Manager adds a lead by hand", /\/front-office\/leads\/[^/]+$/.test(new URL(q.url()).pathname), await text(q));
await q.locator('aside[aria-label="Owner and actions"]').getByRole("button", { name: "Engage" }).click({ timeout: 10_000 }).catch(() => undefined);
await q.getByRole("button", { name: "Engage as Individual" }).click({ timeout: 10_000 }).catch(() => undefined);
await q.waitForURL(/\/front-office\/prospects\/[^/?]+$/, { timeout: 20_000 }).catch(() => undefined);
ok("5 the Case Manager engages it (a prospect)", /\/front-office\/prospects\//.test(q.url()), q.url());
await q.waitForTimeout(1500);
say(`note prospect: ${(await text(q)).slice(0, 600)}`);
// The firm's rule: a conflict check first (as the convert dialog says). Run a check › No conflict › Save check.
await q.getByRole("button", { name: "Run a check" }).first().click({ timeout: 10_000 }).catch(() => undefined);
await q.locator("[role=dialog] input[name=fo-conflict-result]").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
await q.getByRole("dialog").getByLabel(/^No conflict/).check().catch(async () => { await q.locator("[role=dialog] input[name=fo-conflict-result]").first().check(); });
await q.locator("[data-save-check]").click().catch(() => undefined);
await q.waitForTimeout(2500);
say(`note conflict check: ${(await text(q, "[data-conflict-panel]")).slice(0, 300)}`);
await q.getByRole("button", { name: "Convert to client" }).click({ timeout: 10_000 }).catch(() => undefined);
await q.waitForTimeout(1000);
say(`note convert dialog: ${(await text(q, "[role=dialog]")).slice(0, 500)}`);
await q.getByRole("button", { name: "Yes, convert to client" }).click({ timeout: 10_000 }).catch(() => undefined);
await q.waitForTimeout(3000);
say(`note after convert: url ${q.url()} · ${(await text(q)).slice(0, 600)}`);
await q.screenshot({ path: `${OUT}/11-converted.png` });

// ───────────────────────────── 6. QA-1548 and QA-1547: the client's page, its offer card, and opening a case
let waited = 0;
// round 16: the page's own rows only (UI-10's tab row also shows "Lead · Hand Lead …")
for (; waited <= 20; waited += 2) { await open(q, "/clients"); if (await q.locator("main").getByText(`Lead ${run}`).count()) break; await q.waitForTimeout(2000); }
say(`note Clients (Case Manager), after ${waited} s of reloading: ${(await text(q)).slice(0, 400)}`);
await q.locator("main").getByText(`Lead ${run}`).first().click({ timeout: 10_000 }).catch(() => undefined);
await q.waitForTimeout(3000);
const clientUrl = q.url();
const clientTxt = await text(q);
say(`note client page: url ${clientUrl} · ${clientTxt.slice(0, 900)}`);
say(`note client page actions: ${JSON.stringify(await buttons(q))}`);
await q.screenshot({ path: `${OUT}/12-client.png`, fullPage: true });
finding("QA-1548", "the offer card says it cannot be opened from here (no program named)", /cannot be opened from here|can.?t be opened from here/i.test(clientTxt), (clientTxt.match(/[^.]*opened from here[^.]*\.?/i) ?? [""])[0]);
const before = posts.length;
// round 16 (#7889): a person client whose prospect named no program: the offer card asks for the program, then "Open the case"
const offerSel = q.locator("[data-offer-program-select]");
if (await offerSel.count()) {
  const opts = await offerSel.locator("option").allInnerTexts();
  say(`note offer card program choices: ${JSON.stringify(opts.slice(0, 8))}`);
  await q.locator("[data-open-case]").click().catch(() => undefined); await q.waitForTimeout(1200);
  say(`note offer card, Open the case with no program chosen: ${(await q.locator("[data-offer-program-error]").innerText({ timeout: 2000 }).catch(() => "no error shown"))}`);
  const firstReal = (await offerSel.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))).find((v) => v);
  if (firstReal) await offerSel.selectOption(firstReal);
}
const openCase = q.locator("[data-open-case]");
if (await openCase.count()) {
  await openCase.click().catch(() => undefined); await q.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 20_000 }).catch(() => undefined); await q.waitForTimeout(1500);
  say(`note after the offer card's Open the case: url ${q.url()} · ${(await text(q)).slice(0, 300)}`);
  ok("6 (#7889) the invited Case Manager opens a case from the client page's offer card by clicks", /\/cases\/[0-9a-f-]{36}/.test(q.url()), q.url());
} else for (const name of [/^Open (a )?case/, /^New case/, /^Open case/]) {
  const b = q.getByRole("button", { name }).first();
  if (await b.count()) {
    await b.click().catch(() => undefined); await q.waitForTimeout(2000);
    say(`note after "${name}": ${(await text(q, "[role=dialog]")).slice(0, 500) || (await text(q)).slice(0, 300)}`);
    const go = q.locator("[role=dialog] button").filter({ hasText: /^(Open|Start|Create)/ }).last();
    if (await go.count()) { const sel = q.locator("[role=dialog] select").first(); if (await sel.count()) { const opts = await sel.locator("option").allInnerTexts(); say(`note program choices: ${JSON.stringify(opts)}`); if (opts.length > 1) await sel.selectOption({ index: 1 }); }
      await go.click().catch(() => undefined); await q.waitForTimeout(3000); }
    say(`note after trying to open: url ${q.url()} · ${(await text(q)).slice(0, 400)}`);
    break;
  }
}
const tried = posts.slice(before);
say(`note case door answers: ${JSON.stringify(tried)}`);
await q.screenshot({ path: `${OUT}/13-open-case.png`, fullPage: true });
say(`note the client page offers ${tried.length ? "a door" : "no door to press (QA-1548's dead end), so its 409 is tried below by one API call"}`);

// The Cases page's own door (a local copy: the brief says it is refused only off a local copy)
const before2 = posts.length;
await open(q, "/cases");
say(`note Cases (Case Manager): ${(await text(q)).slice(0, 300)} · actions ${JSON.stringify(await buttons(q))}`);
const oc = q.getByRole("button", { name: /^Open a case/ }).first();
let combo = "";
if (await oc.count()) {
  await oc.click(); await q.waitForTimeout(2000);
  say(`note Cases › Open a case panel: ${(await text(q, "[role=dialog]")).slice(0, 600)}`);
  const sel = q.locator("[role=dialog] select").first();
  if (await sel.count()) { const opts = await sel.locator("option").allInnerTexts(); say(`note Cases panel program choices: ${JSON.stringify(opts.slice(0, 12))}`); if (opts.length > 1) await sel.selectOption({ index: 1 }).catch(() => undefined); combo = await sel.inputValue().catch(() => ""); }
  const nm = q.getByRole("dialog").getByLabel(/Principal applicant/); if (await nm.count()) await nm.fill(`Hand Lead ${run}`).catch(() => undefined);
  await q.screenshot({ path: `${OUT}/14-cases-open.png` });
  const go = q.locator("[role=dialog] button").filter({ hasText: /^Open/ }).last();
  if (await go.count()) { await go.click().catch(() => undefined); await q.waitForTimeout(4000); say(`note after Cases › Open: url ${q.url()} · ${(await text(q)).slice(0, 400)}`); await q.screenshot({ path: `${OUT}/14b-cases-opened.png` }); }
}
say(`note Cases door answers: ${JSON.stringify(posts.slice(before2))}`);
const opened = /\/cases\/[0-9a-f-]{36}/.test(q.url());
ok("6 on this local copy the invited Case Manager opens a case from the Cases page (the door the brief says is refused only off a local copy)", opened, q.url());

// A staff upload on that case, by clicks (CS-D1u, staff-door.ts: the same person lookup)
if (opened) {
  const caseUrl = q.url();
  await q.goto(`${caseUrl}#documents`, { waitUntil: "networkidle" }); await q.waitForTimeout(2000);
  await q.getByRole("tab", { name: "Documents" }).click().catch(() => undefined); await q.waitForTimeout(1500);
  const up = q.locator("[data-other-upload]").first();
  if (await up.count()) {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const before3 = posts.length;
    const [chooser] = await Promise.all([q.waitForEvent("filechooser", { timeout: 8000 }).catch(() => null), up.click()]);
    if (chooser) await chooser.setFiles({ name: "sample-passport.png", mimeType: "image/png", buffer: png });
    await q.waitForTimeout(6000);
    const words = (await q.locator("[data-upload-words]").first().innerText().catch(() => "")).trim(), refusedW = (await q.locator("[data-upload-refused]").first().innerText().catch(() => "")).trim();
    say(`note staff upload by clicks (${await up.innerText().catch(() => "")}): chooser ${!!chooser} · words "${words}" · refused "${refusedW}" · answers ${JSON.stringify(posts.slice(before3))}`);
    await q.screenshot({ path: `${OUT}/14c-staff-upload.png` });
    finding("QA-1547", "a staff upload on the Case Manager's case is refused (the same person lookup)", !!refusedW || posts.slice(before3).some((t) => /NO_CASE_USER| 4\d\d /.test(t)), { words, refusedW });
  } else say("note no 'Add … for …' upload button on the case's Documents");
}

// The client page's door cannot be reached by clicks (QA-1548 above). One labelled API call, as the Case Manager signed in
// through the copy's local sign-in stand-in (the same sign-in as the form), to see what the door would answer with a program.
if (combo) {
  const tok = await (await q.request.post(`${BASE}/api/platform/session/local`, { data: { firmKey: key, email: cmEmail, secondStep: true } })).json().catch(() => ({}));
  const clientId = /\/clients\/([0-9a-f-]{36})/.exec(clientUrl)?.[1] ?? "";
  const r = await q.request.post(`${BASE}/api/runtime/clients/${clientId}/open-case`, { headers: { authorization: `Bearer ${tok.token}`, "content-type": "application/json" }, data: { combinationId: combo, clientActor: "user-P" } });   // the offer card's "Client questionnaire login: Client A" (local copy)
  const t = (await r.text()).slice(0, 300);
  say(`note API (not clicks): POST /api/runtime/clients/<client>/open-case as the invited Case Manager with a program: ${r.status()} ${t}`);
  finding("QA-1547", "the client page's door (with a program) answers 409 NO_CASE_USER for the invited Case Manager [API, not clicks]", r.status() === 409 && /no-case-user|NO_CASE_USER/.test(t), { status: r.status(), t });
}

// ───────────────────────────── 7. QA-1549: Invoices
await open(p, "/money/invoices");
const inv2 = await text(p);
say(`note Invoices (Owner): ${inv2.slice(0, 500)} · actions ${JSON.stringify(await buttons(p))}`);
await p.screenshot({ path: `${OUT}/15-invoices.png` });
finding("QA-1549", "Invoices offers no way to make an invoice (no New invoice / Create)", !(await p.getByRole("button", { name: /New invoice|Create invoice|Make an invoice/i }).count()) && !(await p.getByRole("link", { name: /New invoice|Create invoice/i }).count()), inv2.slice(0, 200));
await open(p, `/money/invoices`);
say(`note all posts: ${JSON.stringify(posts)}`);


console.log(`\n${pass} passed, ${fail} failed`);
writeFileSync(`${OUT}/walk.txt`, lines.join("\n"));
await browser.close();
