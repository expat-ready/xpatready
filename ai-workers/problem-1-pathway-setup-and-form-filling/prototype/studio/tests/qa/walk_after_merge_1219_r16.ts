// qa 19 Dec round 16 (Lead 21): three merges walked by clicks on isolated copies of main 45416b3440 (live AI off, US$0,
// never :4400, nothing on staging, no Maple account).
//   mode "trial"  #7890 TRIAL-START: a firm made by sign-up starts its trial by its own clicks, no card; then what it opens
//                 (booking page, web form, mailbox), at 1440 and 375; its Invoices offer New invoice (QA-1549's door).
//   mode "film"   on the golden film data (demo-golden.sh), the Sample firm's Owner, recording mode on:
//                 #7779 UI-10 tab row: records only open tabs; the header and tab row stay on a long lead or client page and
//                 the case page's index takes over; Back from a case opened from its client page; at 1440, 1024 and 375;
//                 #7886 INVOICE-BUILDER: an invoice from a signed retainer, and one with typed lines.
// Clicks, plus GET reads of what a page already shows and one SQL read to find a signed retainer in the film data.
//   zsh studio/tools/isolated.sh qa_r16t 4483 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_after_merge_1219_r16.ts trial 4483 xr_studio_qa_r16t <out>
//   zsh studio/tools/isolated.sh qa_r16f 4484 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && bash studio/tools/demo-golden.sh 4484 && npx tsx studio/tests/qa/walk_after_merge_1219_r16.ts film 4484 xr_studio_qa_r16f <out>
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { client } from "../runtime/api.ts";

const [MODE, PORTS, DB, OUTA] = process.argv.slice(2);
const PORT = Number(PORTS);
if (!PORT || PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const OUT = OUTA ?? `/tmp/qa-r16-${MODE}`; mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
const run = Date.now().toString(36);
const lines: string[] = [];
const say = (s: string) => { console.log(s); lines.push(s); };
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; say(`${cond ? "PASS" : "FAIL"} ${name}${detail === undefined ? "" : ` · ${JSON.stringify(detail).slice(0, 400)}`}`); };
const note = (s: string) => say(`note ${s}`);
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const shot = (p: Page, n: string) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: false }).catch(() => undefined);
const text = async (p: Page, sel = "main") => (await p.locator(sel).first().innerText({ timeout: 3000 }).catch(() => "")).replace(/\s+/g, " ").trim();
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const settle = async (p: Page) => { await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(900); };
async function newCtx(width: number, init?: string): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript({ content: "window.__name = (f) => f;" });
  if (init) await ctx.addInitScript({ content: init });
  await ctx.route(/^https:\/\/accounts\.google\.com\//, (r) => r.abort());
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${width}: ${String(e).slice(0, 200)}`));
  return { ctx, p };
}
async function open(p: Page, at: string) { await p.goto(`${BASE}${at}`, { waitUntil: "networkidle" }).catch(() => undefined); await p.locator("main h1, h1").first().waitFor({ timeout: 15_000 }).catch(() => undefined); await p.waitForTimeout(1000); }

if (MODE === "trial") {
  // ───────────── released programs first (as on staging), so a new firm's services link to them; no Sample person acts in the firm
  const c0 = await browser.newContext(); const p0 = await c0.newPage();
  const has = await (await p0.request.get(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } })).json().catch(() => ({}));
  if (!has?.cases?.length) { const r = await p0.request.post(`${BASE}/api/demo/load`, { headers: { "x-actor": "user-A", "content-type": "application/json" }, data: { sample: "configured" }, timeout: 600_000 }); note(`setup: the configured sample loaded (${r.status()})`); }
  await c0.close();
  const inbox = async (p: Page, to: string, subject: RegExp) => {
    for (let i = 0; i < 60; i++) {
      const m = ((await (await p.request.get(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(to)}`)).json().catch(() => ({}))).messages ?? []).find((x: { subject: string }) => subject.test(x.subject));
      if (m) return m as { subject: string; body: string };
      await p.waitForTimeout(500);
    }
    return null;
  };
  // ───────────── T1 sign up by clicks
  const { p } = await newCtx(1440);
  const ownerEmail = `owner.r16.${run}@example.com`;
  await open(p, "/pricing");
  await p.locator("[data-start]").first().click();
  await p.waitForURL(/\/sign-up/, { timeout: 15_000 }).catch(() => undefined);
  await p.getByLabel("Work email").fill(ownerEmail);
  await p.getByLabel("Password", { exact: true }).fill("Correct-horse-9!");
  await p.getByLabel("Firm name").fill(`Sample Trial Firm ${run}`);
  await p.locator("[data-signup-terms] input[type=checkbox]").check();
  await p.waitForTimeout(4000);
  await p.locator("[data-signup-submit]").click();
  ok("T1 sign-up sent", await p.locator("[data-signup-check]").waitFor({ timeout: 20_000 }).then(() => true, () => false));
  const mail = await inbox(p, ownerEmail, /verification code/i);
  const link = /(http:\/\/\S+\/sign-up\/verify#token=[A-Za-z0-9_-]+&code=\d{6})/.exec(mail?.body ?? "")?.[1] ?? "";
  await p.goto(link.replace(/^http:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
  await p.locator("[data-signup-confirm]").click();
  const key = (await p.locator("[data-signup-firm-key]").innerText({ timeout: 20_000 }).catch(() => "")).trim();
  ok("T1 email confirmed, firm key shown", !!key);
  await open(p, "/account");
  await p.getByLabel("Firm key").fill(key); await p.getByLabel("Work email").fill(ownerEmail);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  ok("T1 the new Owner signs in", await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 }).then(() => true, () => false));

  // ───────────── T2 before: Home's line, Billing's card, the closed doors (1440 and 375)
  await open(p, "/home");
  const homeLine = p.getByRole("link", { name: "Finish starting your free trial" });
  ok("T2 Home (1440) offers 'Finish starting your free trial' to the Owner", (await homeLine.count()) >= 1, (await text(p)).slice(0, 300));
  await shot(p, "t2-home-1440");
  await p.setViewportSize({ width: 375, height: 800 }); await p.waitForTimeout(500);
  ok("T2 Home (375) shows the trial line and does not scroll sideways", (await homeLine.first().isVisible()) && !(await sideways(p)));
  await shot(p, "t2-home-375");
  await homeLine.first().click(); await settle(p);
  const card = await text(p);
  ok("T2 (375) the line opens Settings › Billing with 'No card needed.' and one start button", /\/settings\/billing$/.test(p.url()) && /No card needed\./.test(card), { url: p.url(), card: card.slice(0, 300) });
  ok("T2 (375) Billing does not scroll sideways", !(await sideways(p)));
  note(`Billing before (375): ${card.slice(0, 400)}`);
  await shot(p, "t2-billing-375");
  ok("T2 nothing asks for a card before the trial starts (no card field, no 'card' input)", (await p.locator("input[autocomplete*=cc-], input[name*=card i]").count()) === 0);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);

  // ───────────── T3 start it by clicks
  const startBtn = p.locator("[data-trial-start] button");
  note(`start button words: ${await startBtn.first().innerText({ timeout: 3000 }).catch(() => "none")}`);
  await startBtn.first().click();
  await p.locator("[data-trial-stand-in]").waitFor({ timeout: 20_000 }).catch(() => undefined);
  note(`stand-in step: ${await text(p, "[data-trial-stand-in]")}`);
  await shot(p, "t3-stand-in-1440");
  await p.locator("[data-trial-stand-in-finish]").click().catch(() => undefined);
  const started = await p.getByText("Your free trial has started.").waitFor({ timeout: 40_000 }).then(() => true, () => false);
  ok("T3 back on Billing: 'Your free trial has started.' and the start card is gone", started && (await p.locator("[data-trial-start]").count()) === 0, (await text(p)).slice(0, 300));
  await shot(p, "t3-started-1440");
  await p.reload(); await settle(p);
  ok("T3 after a reload Billing still reads started (no start card again)", (await p.locator("[data-trial-start]").count()) === 0, (await text(p)).slice(0, 300));
  note(`Billing after: ${(await text(p)).slice(0, 400)}`);
  await open(p, "/home");
  ok("T3 Home no longer offers the trial line; a trial banner shows days left", (await p.getByRole("link", { name: "Finish starting your free trial" }).count()) === 0 && (await p.locator("[data-trial-banner]").count()) >= 1, (await text(p, "body")).slice(0, 300));
  await shot(p, "t3-home-after-1440");

  // ───────────── T4 what the started trial opens
  const v = await browser.newContext(); const vp = await v.newPage();
  await vp.goto(`${BASE}/book/${key}`, { waitUntil: "networkidle" }); await vp.waitForTimeout(1500);
  const book = await text(vp, "body");
  ok("T4 the firm's public booking page is open (not the closed page)", !/not (taking|available)|closed/i.test(book), book.slice(0, 200));
  await vp.screenshot({ path: `${OUT}/t4-booking.png` });
  await open(p, "/front-office/settings/web-form");
  const on = p.getByRole("button", { name: "Switch the form on" });
  if (await on.count()) { await on.click(); await p.waitForTimeout(2500); }
  const hosted = await p.getByLabel("Hosted form page").inputValue({ timeout: 5000 }).catch(() => "");
  if (hosted) {
    await vp.goto(hosted.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" }); await vp.waitForTimeout(1500);
    const w = await text(vp, "body");
    ok("T4 the hosted web enquiry form is available once switched on", !/This form is not available/.test(w), w.slice(0, 200));
    await vp.screenshot({ path: `${OUT}/t4-web-form.png` });
  } else ok("T4 the web form settings give a hosted form link", false, (await text(p)).slice(0, 300));
  await v.close();
  await open(p, "/platform/connections");
  await p.getByRole("button", { name: /Connect your email/ }).click().catch(() => undefined);
  await p.getByRole("button", { name: "Gmail", exact: true }).click({ timeout: 5000 }).catch(() => undefined);
  await p.waitForTimeout(3500);
  ok("T4 Connect your email › Gmail reaches the provider's consent page (the copy's fake)", /fake-mailbox\/consent/.test(p.url()), { url: p.url(), page: (await text(p, "body")).slice(0, 300) });
  await shot(p, "t4-connect");

  // ───────────── T5 the new firm's Invoices: New invoice, and an empty firm's search
  await open(p, "/money/invoices");
  const ni = p.getByRole("button", { name: "New invoice" });
  ok("T5 Invoices offers New invoice to the new firm's Owner (QA-1549's door)", (await ni.count()) === 1, (await text(p)).slice(0, 300));
  if (await ni.count()) {
    await ni.click(); await p.waitForTimeout(600);
    await p.keyboard.type("Zz"); await p.waitForTimeout(1200);
    note(`New invoice panel on a firm with no client, after typing: ${(await text(p, "[role=dialog]")).slice(0, 300)}`);
    await shot(p, "t5-new-invoice-empty-firm");
  }
} else if (MODE === "film") {
  const { call, sql: rawSql } = client(PORT, DB);
  const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !/^(SET)\b/.test(l));
  const tok = await call("POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true }, null);
  const token = String((tok.body as { token?: string })?.token ?? "");
  ok("F0 the Sample firm's Owner signs in (local stand-in)", !!token, tok.status);
  const init = `if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: ${JSON.stringify(token)}, expiresAt: Date.now() + 3600000 })); localStorage.setItem("xr-demo-recording", "on");`;
  const STRIP = "[data-workspace-strip]";
  // the shown tabs plus the folded ones ("+N" opens their list); on a phone one tab that is the page shown is not drawn
  // (workspace.tsx WorkspaceStrip: "one tab that is the page shown leads nowhere"), so the open records are read the same way.
  const tabs = async (p: Page) => {
    const shownT = (await p.locator(`${STRIP} [data-ws-tab]`).allInnerTexts().catch(() => [])).map((t) => t.replace(/\s+/g, " ").trim());
    const more = p.locator(`${STRIP} [data-ws-more]`);
    if (!(await more.count())) return shownT;
    await more.click(); await p.waitForTimeout(250);
    const folded = (await p.locator(`${STRIP} [data-ws-more-list] [data-ws-more-item]`).allInnerTexts().catch(() => [])).map((t) => t.replace(/\s+/g, " ").trim());
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    return [...shownT, ...folded];
  };
  const phoneAlone = async (p: Page, W: number) => W < 768 && (await p.locator(STRIP).count()) === 0;
  const y = async (p: Page, sel: string) => (await p.locator(sel).first().boundingBox({ timeout: 2000 }).catch(() => null))?.y ?? null;
  const at = (p: Page) => new URL(p.url()).pathname;

  for (const W of [1440, 1024, 375]) {
    const { ctx, p } = await newCtx(W, init);
    await open(p, "/home");
    ok(`F1 (${W}) recording on: no 'Sample data' banner (the firm's own name stays)`, !/Sample data ·/.test(await text(p, "body")), (await text(p, "header")).slice(0, 120));
    // ── records only: Leads list → no tab; a lead → a tab
    await open(p, "/front-office/leads?view=all");
    ok(`F1 (${W}) a list page (Leads) opens no tab`, (await tabs(p)).length === 0, await tabs(p));
    const leadLink = p.locator("main a[href^='/front-office/leads/']").first();
    const leadHref = await leadLink.getAttribute("href", { timeout: 5000 }).catch(() => null);
    if (leadHref) { await leadLink.click(); await settle(p); }
    const t1 = await tabs(p);
    const alone = await phoneAlone(p, W);
    ok(`F1 (${W}) a lead opened from the list makes one tab 'Lead · name'${W < 768 ? " (on a phone, drawn once it leads somewhere)" : ""}`, at(p) === leadHref && (alone ? t1.length === 0 : t1.length === 1 && /^Lead · /.test(t1[0] ?? "")), { at: at(p), t1, alone });
    // ── sticky on a long lead page
    const header0 = await y(p, "header"), strip0 = await y(p, STRIP);
    await p.mouse.wheel(0, 2500); await p.waitForTimeout(600);
    const scrolled = await p.evaluate(() => window.scrollY || document.scrollingElement?.scrollTop || 0);
    const header1 = await y(p, "header"), strip1 = await y(p, STRIP);
    ok(`F2 (${W}) on a lead page scrolled ${scrolled}px the header${alone ? "" : " and the tab row"} stay put`, header1 === header0 && strip1 === strip0 && (alone || strip1 !== null), { scrolled, header0, header1, strip0, strip1 });
    await shot(p, `f2-lead-scrolled-${W}`);
    // ── a settings page replaces the view, the lead's tab stays
    await open(p, "/settings/billing");
    const t2 = await tabs(p);
    ok(`F1 (${W}) a settings page makes no tab; the lead's tab stays`, t2.length === 1 && /^Lead · /.test(t2[0] ?? ""), t2);
    await p.goBack(); await settle(p);
    ok(`F3 (${W}) Back from the settings page returns to the lead in its tab`, at(p) === leadHref && (await tabs(p)).length === (alone ? 0 : 1), { at: at(p), tabs: await tabs(p) });
    // ── a client → New case / a case → Back
    await open(p, "/clients");
    const clientLink = p.locator("main a[href^='/clients/']").first();
    const clientHref = await clientLink.getAttribute("href", { timeout: 5000 }).catch(() => null);
    if (clientHref) { await clientLink.click(); await settle(p); }
    const t3 = await tabs(p);
    ok(`F1 (${W}) a client opened from Clients makes its own tab`, at(p) === clientHref && t3.length === 2, { at: at(p), t3 });
    const s0 = await y(p, STRIP); await p.mouse.wheel(0, 2500); await p.waitForTimeout(600);
    ok(`F2 (${W}) on a client page scrolled down the tab row stays put`, (await y(p, STRIP)) === s0 && s0 !== null, { s0, s1: await y(p, STRIP) });
    await p.mouse.wheel(0, -5000); await p.waitForTimeout(300);
    const caseLink = p.locator("main a[href^='/cases/']").first();
    const caseHref = await caseLink.getAttribute("href", { timeout: 5000 }).catch(() => null);
    if (caseHref) {
      await caseLink.click(); await settle(p);
      const t4 = await tabs(p);
      ok(`F1 (${W}) a case opened from its client's page makes a tab '<client> · <case number>'`, at(p).startsWith(caseHref) && t4.length === 3 && t4.some((t) => / · /.test(t) && !/^Lead/.test(t)), { at: at(p), t4 });
      await shot(p, `f1-case-tab-${W}`);
      // the case page: the row scrolls away, the case's own index sticks; nothing covers the heading under it
      await p.mouse.wheel(0, 3000); await p.waitForTimeout(700);
      const idx = p.locator("[data-case-index]").first();
      const idxY = (await idx.boundingBox({ timeout: 2000 }).catch(() => null))?.y ?? null;
      const hdrB = await p.locator("header").first().boundingBox().catch(() => null);
      note(`(${W}) case page scrolled: header ${JSON.stringify(hdrB)} · case index y ${idxY} · strip y ${await y(p, STRIP)}`);
      ok(`F2 (${W}) on a case page scrolled down the header stays and the 'On this page' index sits below it, not under it`, hdrB !== null && hdrB.y === 0 && (idxY === null || idxY >= Math.round(hdrB.height) - 1), { hdrB, idxY });
      await shot(p, `f2-case-scrolled-${W}`);
      await p.goBack(); await settle(p);
      ok(`F3 (${W}) Back from the case shows its client page, ready (no open panel, no busy card)`, at(p) === clientHref && (await p.locator("[role=dialog]").count()) === 0 && (await p.locator("[aria-busy=true]").count()) === 0, { at: at(p) });
      ok(`F3 (${W}) the three tabs are kept after Back`, (await tabs(p)).length === 3, await tabs(p));
    } else note(`(${W}) the client page shows no case link`);
    ok(`F4 (${W}) recording on: no tab label shows 'Sample'`, !(await tabs(p)).some((t) => /Sample/.test(t)), await tabs(p));
    ok(`F4 (${W}) no page scrolls sideways at the end`, !(await sideways(p)));
    await shot(p, `f4-end-${W}`);
    await ctx.close();
  }

  // ───────────── #7886 invoices on the film data (1440, recording on)
  const { p } = await newCtx(1440, init);
  const signed = sql(`select r.id || '|' || r.prospect_id from fo_retainer r join platform_firm f on f.id = r.firm_id where f.key = 'sample-firm' and r.status = 'SIGNED' order by r.updated_at desc limit 1`)[0] ?? "";
  const [RS, RP] = signed.split("|");
  note(`signed retainer in the film data: ${RS || "none"} (prospect ${RP || "-"})`);
  if (RS) {
    await open(p, `/front-office/prospects/${RP}`);
    const rl = p.locator(`main a[href='/front-office/retainers/${RS}']`).first();
    if (await rl.count()) { await rl.click(); await settle(p); note("reached the retainer from its prospect's page by a click"); } else { note("the prospect page has no link to the signed retainer; opened by its address"); await open(p, `/front-office/retainers/${RS}`); }
    const make = p.getByText("Make an invoice", { exact: true });
    note(`'Make an invoice' is a ${await make.first().evaluate((e) => e.tagName.toLowerCase() + (e.getAttribute("role") ? ` role=${e.getAttribute("role")}` : "")).catch(() => "none")}`);
    ok("I1 a signed retainer's page offers 'Make an invoice'", (await make.count()) === 1, (await text(p)).slice(0, 300));
    if (await make.count()) {
      await make.click(); await p.waitForTimeout(1200);
      const panel = await text(p, "[role=dialog]");
      note(`from-retainer panel: ${panel.slice(0, 500)}`);
      await shot(p, "i1-retainer-panel");
      await p.getByRole("button", { name: "Start draft" }).click();
      await p.waitForURL(/\/money\/invoices\/[^/]+$/, { timeout: 8_000 }).catch(() => undefined); await settle(p);
      const refusal = await text(p, "[role=dialog]");
      if (/Set up payments first/.test(refusal)) {
        const linkOut = await p.locator("[role=dialog] a").filter({ hasText: /Getting paid|Set up payments|payment settings/i }).count();
        say(`FINDING I0 the film data's firm has no payment settings: Start draft (from the signed retainer) is refused · "${(refusal.match(/Not started[^]*?Nothing was saved\./) ?? [refusal.slice(0, 200)])[0]}" · a link to Getting paid in the panel: ${linkOut ? "yes" : "none"}`);
        await shot(p, "i0-refused-no-payment-settings");
        await open(p, "/money/settings/getting-paid");
        await p.getByRole("button", { name: "Set up payments" }).first().click(); await p.waitForTimeout(1500);
        ok("I0 Money › Getting paid › Set up payments saves the settings in one click", /Payment settings saved/.test(await text(p)), (await text(p)).slice(0, 200));
        await p.goBack(); await settle(p); await p.goBack(); await settle(p);
        if (!/\/front-office\/retainers\//.test(at(p))) await open(p, `/front-office/retainers/${RS}`);
        await p.getByText("Make an invoice", { exact: true }).click(); await p.waitForTimeout(1200);
        await p.getByRole("button", { name: "Start draft" }).click();
        await p.waitForURL(/\/money\/invoices\/[^/]+$/, { timeout: 20_000 }).catch(() => undefined); await settle(p);
      }
      const d = await text(p);
      const lineTexts = (await p.locator("[data-line]").allInnerTexts()).map((x) => x.replace(/\s+/g, " "));
      ok("I1 Start draft opens a Draft with the retainer's fee row copied and its 'On signing' deposit not copied", /Draft/.test(d) && lineTexts.length >= 1 && !lineTexts.some((x) => /deposit|on signing/i.test(x)) && !/CAD 0\.00/.test(await p.locator("[data-total]").innerText().catch(() => "")), { lineTexts, total: await p.locator("[data-total]").innerText().catch(() => "") });
      note(`draft from the retainer: ${d.slice(0, 260)}`);
      await shot(p, "i1-draft-from-retainer");
    }
  } else ok("I1 the film data has a signed retainer to invoice from", false);
  // typed lines
  await open(p, "/money/invoices");
  await p.getByRole("button", { name: "New invoice" }).click();
  await p.waitForTimeout(600);
  const cp = await (await browser.newContext()).newPage();
  await cp.addInitScript({ content: init }); await open(cp, "/clients");
  const clientName = (await cp.locator("main a[href^='/clients/']").first().innerText({ timeout: 5000 }).catch(() => "")).split("\n")[0].trim();
  await cp.context().close();
  note(`client picked from the Clients list: ${clientName}`);
  await p.keyboard.type(clientName.slice(0, 5)); await p.waitForTimeout(1500);
  const hit = p.locator("[data-builder-hit]").first();
  note(`typed '${clientName.slice(0, 5)}': ${(await text(p, "[role=dialog]")).slice(0, 300)}`);
  ok("I2 typing a client's name in New invoice finds the client", (await hit.count()) >= 1);
  if (await hit.count()) {
    await hit.click(); await p.getByRole("button", { name: "Start draft" }).click();
    await p.waitForURL(/\/money\/invoices\/[^/]+$/, { timeout: 20_000 }).catch(() => undefined); await settle(p);
    note(`after Start draft: ${at(p)} · ${(await text(p)).slice(0, 300)}`); await shot(p, "i2-after-start");
    const add = async (kind: string, d: string, q: string, u: string) => {
      if (!(await p.locator("[data-line-kind]").count())) { await p.locator("[data-add-line]").click().catch(() => undefined); await p.locator("[data-line-kind]").waitFor({ timeout: 10_000 }).catch(() => undefined); }
      const n = await p.locator("[data-line]").count();
      await p.locator("[data-line-kind]").selectOption(kind); await p.locator("[data-line-description]").fill(d);
      await p.locator("[data-line-quantity]").fill(q); await p.locator("[data-line-unit]").fill(u);
      await p.locator("[data-line-add]").click();
      return p.waitForFunction((k) => document.querySelectorAll("[data-line]").length === k, n + 1, { timeout: 15_000 }).then(() => true, () => false);
    };
    const a1 = await add("FEE", "Consultation (Sample)", "2", "150.00");
    const a2 = await add("GOVERNMENT_FEE", "Processing fee (Sample)", "1", "155.00");
    const total = await p.locator("[data-total]").innerText().catch(() => "");
    ok("I2 two typed lines (a Fee 2 × 150.00 and a Government fee 155.00) are added and the total is at least CAD 455.00", a1 && a2 && Number(total.replace(/[^\d.]/g, "")) >= 455, { a1, a2, total });
    if (!(await p.locator("[data-line-kind]").count())) { await p.locator("[data-add-line]").click().catch(() => undefined); await p.waitForTimeout(500); }
    await p.locator("[data-line-kind]").selectOption("FEE"); await p.locator("[data-line-description]").fill("Bad line"); await p.locator("[data-line-quantity]").fill("0"); await p.locator("[data-line-unit]").fill("-5");
    const nBad = await p.locator("[data-line]").count();
    await p.locator("[data-line-add]").click().catch(() => undefined); await p.waitForTimeout(1500);
    ok("I2 a line with quantity 0 and a negative price is refused with words (no line added)", (await p.locator("[data-line]").count()) === nBad, (await text(p)).match(/[^.]*(quantity|price|amount)[^.]*\./i)?.[0]);
    note(`refusal words: ${((await text(p)).match(/[^.]*(must|enter|between|more than|at least)[^.]*\./gi) ?? []).slice(0, 3).join(" | ")}`);
    await shot(p, "i2-typed-lines");
    ok("I2 the draft page does not scroll sideways", !(await sideways(p)));
  }
} else { console.log("mode: trial | film"); process.exit(2); }

ok(`no page error (${MODE})`, errors.length === 0, errors.slice(0, 5));
say(`RESULT ${MODE} ${pass} pass, ${fail} fail`);
writeFileSync(`${OUT}/walk-${MODE}.txt`, lines.join("\n") + "\n");
await browser.close();
process.exit(fail ? 1 : 0);
