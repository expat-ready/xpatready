// PF-11s (concept screens/PF-11s/concept.md C1–C6; AG-16-20 §3.5, SA-2-33, SA-2-38; j_105 W4's screen half): My account
// › Security & your data › Export and the hold page's "Download your data", walked by keyboard in a real browser against
// PF-11 part 1's real routes and job on an isolated copy (its own database and port, never :4400). EX1 the Owner requests,
// sees Queued then Ready, downloads (a zip), and the row reads Downloaded; EX2 an Admin sees the history and is refused
// the request in words, a Case Officer sees no entry; EX3 a leaving firm on payment hold: Plan and billing shows the
// deletion date from GET /api/platform/billing and the Owner's link to Export, where the Owner downloads; an Admin of the
// firm is told who can; the words name no legal duty; EX4 axe clean and no sideways scroll at 1024 and 1440. Sample data
// only; US$0, live AI off, no Stripe call. Run from prototype/:
//   zsh studio/tools/isolated.sh pf11s 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf11s_export_browser.ts 4471 xr_studio_pf11s
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf11s 4471 stop)
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { ACCOUNT_SECTIONS, visibleSections } from "../web/src/modules/platform/account-sections.ts";
import { panelLine, STATE, WORDS } from "../web/src/modules/platform/saas/export/contract.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { hubItem, sectionMenuHas, settingsEntry } from "./lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_pf11s";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-11s", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), L = sql(`select id from platform_firm where key = 'sample-solo'`);
const emailOf = (firm: string, actor: string) => sql(`select email from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`);
const extra = (firm: string, role: string) => {
  const email = `pf11s-${role.toLowerCase()}-${run}@${firm === A ? "sample-firm" : "sample-solo"}.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${firm}', '${email}', 'Sample ${role.toLowerCase()} ${run}', 'pf11s-${role.toLowerCase()}-${firm.slice(0, 4)}-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firm}', '${id}', '${role}', 'seed:PF-11s-test')`);
  return email;
};
const OWNER_A = emailOf(A, "user-R"), OFFICER_A = emailOf(A, "user-O"), ADMIN_A = extra(A, "ADMIN");
const OWNER_L = emailOf(L, "user-S"), ADMIN_L = extra(L, "ADMIN");
const keptStatusL = sql(`select status from platform_firm where id = '${L}'`);
const audits = (firm: string, action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and action = '${action}'`));

async function signIn(firmKey: string, email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  // Pending terms are accepted first, so the terms page (PF-5t) never stands in front of this one.
  const pend = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${b.token}` } })).json() as { pending?: { id: string }[] };
  if (pend.pending?.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${b.token}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: pend.pending.map((p) => p.id) }) });
  return b.token;
}
const api = async (path: string, token: string) => { const r = await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${token}` } }); return { status: r.status, body: await r.json().catch(() => null) as any }; };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [], outside: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  await ctx.route(/stripe\.com/, (rt) => { outside.push(rt.request().url()); return rt.abort(); });
  ctx.on("request", (r) => { const u = new URL(r.url()); if (!["localhost", "127.0.0.1"].includes(u.hostname) && u.protocol !== "data:") outside.push(r.url()); });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  // Every state the history shows, as it shows it (Queued may last well under a second).
  await p.addInitScript(() => { const w = window as unknown as { __states: string[] }; w.__states = []; new MutationObserver(() => {
    document.querySelectorAll("[data-export-state]").forEach((el) => { const s = el.getAttribute("data-export-state")!; if (w.__states[w.__states.length - 1] !== s) w.__states.push(s); }); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-export-state"] }); });
  return p;
};
const focused = (t: Locator) => t.evaluate((el) => el === document.activeElement).catch(() => false);
const reach = async (p: Page, t: Locator, max = 300) => { for (let i = 0; i < max; i++) { if (await focused(t)) return; await p.keyboard.press("Tab"); } throw new Error(`not reached by Tab: ${t}`); };
const press = async (p: Page, t: Locator) => { await t.waitFor({ timeout: 30_000 }); await reach(p, t); await p.keyboard.press("Enter"); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const settledExport = (p: Page) => p.locator("[data-export-row], [data-export-empty], [data-export-no-access], [data-export-list-error]").first().waitFor({ timeout: 30_000 });
const text = async (p: Page, sel: string) => (await p.locator(sel).count()) ? (await p.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : null;
const NO_DUTY = /regulat|college|council|\b\d+\s*years?\b|\blaw\b|legal|statut|section|must keep|obliged|required by/i;
const sizes = async (name: string, p: Page, url: string, ready: string) => {
  for (const width of [1024, 1440]) {
    await p.setViewportSize({ width, height: 900 }); await p.goto(`${BASE}${url}`); await p.locator(ready).first().waitFor({ timeout: 30_000 }); await p.waitForTimeout(300);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const v = (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations;
    ok(`PF-11s EX4: ${name} at ${width} px: axe clean (WCAG 2.2 A/AA), no sideways scroll`, v.length === 0 && wide <= 1, { wide, axe: v.map((x) => `${x.id}: ${x.nodes[0]?.target}`) });
    // Review I1, break M1: the "By" cell keeps a word on one line (its text's first word is one line high).
    const by = await p.locator("[data-export-by]").evaluateAll((els) => els.map((e) => { const r = document.createRange(), t = e.firstChild; if (!t?.textContent) return { w: e.getBoundingClientRect().width, lines: 1 };
      const word = t.textContent.split(" ")[0]; r.setStart(t, 0); r.setEnd(t, word.length); return { w: Math.round(e.getBoundingClientRect().width), lines: r.getClientRects().length }; }));
    if (by.length) ok(`PF-11s EX4 (review I1): ${name} at ${width} px: the "By" column is readable (each first word on one line, at least 80 px wide)`, by.every((b) => b.lines === 1 && b.w >= 80), by);
  }
};

try {
  ok("PF-11s C1 (pure): Security & your data is one menu line, shown with any of the export keys or agent/audit:read, hidden without; the Activity log has no line of its own (moved, AUD-4s C5)",
    ACCOUNT_SECTIONS.filter((s) => s.path === "/platform/your-data").length === 1 && !ACCOUNT_SECTIONS.some((s) => s.path === "/platform/activity-log")
      && ["agent/firm-data-export:list", "agent/firm-data-export:request", "agent/audit:read"].every((k) => visibleSections(ACCOUNT_SECTIONS, [k]).some((s) => s.path === "/platform/your-data"))
      && !visibleSections(ACCOUNT_SECTIONS, ["agent/staff:manage"]).some((s) => s.path === "/platform/your-data"));
  ok("PF-11s C4 (pure): the panel's words are ExpatReady's facts only: the date and how to download, no legal duty, regulator or years; with no date, only how to download",
    panelLine("2027-01-14T12:00:00.000Z") === `Your data will be permanently deleted on 14 Jan 2027. ${WORDS.panelKeep}` && panelLine(null) === WORDS.panelKeep && !NO_DUTY.test(panelLine("2027-01-14T12:00:00.000Z")) && NO_DUTY.test("keep it 6 years"));

  // ---------------------------------------------------------------------------------------------- EX1: the Owner, by keyboard
  const tOwnerA = await signIn("sample-firm", OWNER_A);
  const p = await tab(tOwnerA);
  const asked0 = audits(A, "platform.firm_export.requested"), got0 = audits(A, "platform.firm_export.downloaded");
  await p.goto(`${BASE}/home`);
  await press(p, settingsEntry(p)); await hubItem(p, "/platform/your-data").waitFor({ timeout: 30_000 });   // ADOPT-13: Settings, then the hub's entry
  await press(p, hubItem(p, "/platform/your-data"));
  await p.locator("[data-your-data]").waitFor({ timeout: 30_000 });
  const hubLinks = await p.locator("[data-your-data-link]").evaluateAll((els) => els.map((e) => e.getAttribute("data-your-data-link")));
  ok("PF-11s EX1 (C1): by keyboard, My account › Security & your data opens the index with Export, Activity log and (IR-8) Trust", (await p.locator("main h1").innerText()) === WORDS.hubTitle && JSON.stringify(hubLinks) === JSON.stringify(["/platform/your-data/export", "/platform/activity-log", "/platform/trust"]), hubLinks);
  await shot(p, "ex1-hub-1440");
  await press(p, p.locator('[data-your-data-link="/platform/your-data/export"]'));
  await settledExport(p);
  const before = await p.locator("[data-export-row]").count();
  const request = p.locator("[data-export-request]");
  await press(p, request);
  const statusLine = p.locator("[data-export-status-line]");
  await p.waitForFunction(() => document.activeElement?.hasAttribute("data-export-status-line") === true, undefined, { timeout: 30_000 });
  const afterAsk = { status: await text(p, "[data-export-status-line]"), role: await statusLine.getAttribute("role"), notes: await p.locator("[data-export-note-top]").count() };
  await p.locator('[data-export-state="READY"]').first().waitFor({ timeout: 90_000 });
  await p.waitForFunction((w) => document.querySelector("[data-export-status-line]")?.textContent === w, WORDS.ready, { timeout: 30_000 });
  const seen = await p.evaluate(() => (window as unknown as { __states: string[] }).__states);
  ok("PF-11s EX1 (C3, C5; challenge M3, m4): the Owner presses Request; focus moves to the one status region (role=status), which says it is being made, once; the new row shows Queued, then Ready by itself, and the same region then says it is ready",
    afterAsk.status === WORDS.queued && afterAsk.role === "status" && afterAsk.notes === 0 && await text(p, "[data-export-status-line]") === WORDS.ready
      && seen.indexOf("QUEUED") >= 0 && seen.indexOf("READY") > seen.indexOf("QUEUED") && await p.locator("[data-export-row]").count() === before + 1 && audits(A, "platform.firm_export.requested") === asked0 + 1, { afterAsk, seen });
  ok("PF-11s C4 fail (challenge M2): a firm neither on hold nor set to cancel sees no deletion line on Export", await p.locator("[data-export-leaving]").count() === 0);
  const top = p.locator("[data-export-row]").first();
  ok("PF-11s EX1 (C3): the Ready row reads Ready, You, and until when it is available", (await top.locator("[data-export-status]").innerText()) === STATE.READY.label && /You/.test(await top.innerText()) && /Available until \d{1,2} \w{3} \d{4}/.test(await top.locator("[data-export-note]").innerText()), await top.innerText());
  await shot(p, "ex1-ready-1440");
  const dl = p.waitForEvent("download", { timeout: 60_000 });
  await reach(p, top.locator("[data-export-download]"));
  await p.evaluate(() => { const w = window as unknown as { __focus: string[] }; w.__focus = []; const t = window.setInterval(() => { w.__focus.push(document.activeElement?.tagName ?? "NONE"); if (document.querySelector("[data-export-note-top]")) window.clearInterval(t); }, 10); });
  await p.keyboard.press("Enter");
  const file = await dl, path = await file.path();
  const bytes = readFileSync(path);
  await p.locator('[data-export-row] [data-export-status]:text-is("Downloaded")').first().waitFor({ timeout: 30_000 });
  ok("PF-11s EX1 (C6): Download saves the firm's zip under the server's name; the row then reads Downloaded; one downloaded line in the Activity log",
    /^firm-data-\d{4}-\d{2}-\d{2}\.zip$/.test(file.suggestedFilename()) && bytes.subarray(0, 2).toString() === "PK" && (await p.locator("[data-export-row]").first().locator("[data-export-status]").innerText()) === STATE.DOWNLOADED.label
      && /^Download saved: firm-data-/.test(await text(p, "[data-export-note-top]") ?? "") && audits(A, "platform.firm_export.downloaded") === got0 + 1, { name: file.suggestedFilename(), bytes: bytes.length });
  const focusTrail = await p.evaluate(() => (window as unknown as { __focus: string[] }).__focus);
  ok("PF-11s EX1 (review I2, break m3): focus never falls to the page body while the download runs (it stays on the button, then moves to the note)", focusTrail.length > 0 && !focusTrail.includes("BODY"), [...new Set(focusTrail)]);
  await shot(p, "ex1-downloaded-1440");

  // Break M2: the server makes the row but the answer is lost; the page claims nothing either way, the row shows, and the
  // next press once that row is settled is a new request (a new row), said as Queued.
  await p.route("**/api/platform/firm-export", async (rt) => { if (rt.request().method() !== "POST") return rt.fallback(); await rt.fetch(); return rt.abort("connectionreset"); });
  const rowsLost = await p.locator("[data-export-row]").count();
  await press(p, request);
  await p.locator("[data-export-note-top]").waitFor({ timeout: 30_000 });
  const lostNote = await text(p, "[data-export-note-top]");
  await p.unroute("**/api/platform/firm-export");
  await p.waitForFunction((n) => document.querySelectorAll("[data-export-row]").length === n, rowsLost + 1, { timeout: 30_000 });
  await p.locator('[data-export-row]:first-child[data-export-state="READY"]').waitFor({ timeout: 90_000 });
  await press(p, request);
  await p.waitForFunction((n) => document.querySelectorAll("[data-export-row]").length === n, rowsLost + 2, { timeout: 30_000 });
  ok("PF-11s C5 fail (break M2): a lost answer says it cannot tell (never \"Nothing was requested\"); once the made row shows, the next press is a new request (a new row), said as Queued",
    lostNote === WORDS.requestUnknown && await p.locator("[data-export-row]").count() === rowsLost + 2 && (await text(p, "[data-export-status-line]") === WORDS.queued || await text(p, "[data-export-status-line]") === WORDS.ready), { lostNote, status: await text(p, "[data-export-status-line]") });
  await p.locator('[data-export-row]:first-child[data-export-state="READY"]').waitFor({ timeout: 90_000 });
  await sizes("Security & your data", p, "/platform/your-data", "[data-your-data]");
  await sizes("Export (Owner, a downloaded row)", p, "/platform/your-data/export", "[data-export-row]");

  // ---------------------------------------------------------------------------------------------- EX2: an Admin, a Case Officer
  const tAdminA = await signIn("sample-firm", ADMIN_A), a = await tab(tAdminA);
  await a.goto(`${BASE}/platform/your-data/export`); await settledExport(a);
  const adminRow = a.locator("[data-export-row]").first();
  ok("PF-11s EX2 fail (C2): an Admin sees the history (the Owner's Downloaded row) but no request button and no Download, and is told in words who can",
    await a.locator("[data-export-request]").count() === 0 && await a.locator("[data-export-download]").count() === 0 && await text(a, "[data-export-owner-only]") === WORDS.ownerOnly
      && (await a.locator('[data-export-row][data-export-state="DOWNLOADED"]').count()) >= 1 && (await adminRow.innerText()).includes(WORDS.requesterOnly), await adminRow.innerText());
  const sneak = await fetch(`${BASE}/api/platform/firm-export`, { method: "POST", headers: { authorization: `Bearer ${tAdminA}`, "content-type": "application/json" }, body: JSON.stringify({ operationId: globalThis.crypto.randomUUID() }) });
  ok("PF-11s EX2 fail: underneath, the Admin's request is refused (403), as the page says", sneak.status === 403, sneak.status);
  await shot(a, "ex2-admin-1440");
  await sizes("Export (Admin)", a, "/platform/your-data/export", "[data-export-row]");
  const tOfficerA = await signIn("sample-firm", OFFICER_A), o = await tab(tOfficerA);
  await o.goto(`${BASE}/platform/your-data/export`); await settledExport(o);
  await o.goto(`${BASE}/platform/your-data`); await o.locator("[data-your-data-no-access]").waitFor({ timeout: 30_000 });
  ok("PF-11s EX2 fail (break m7): a Case Officer at the index sees the no-access words without the index's intro", await o.locator("[data-your-data-intro], [data-your-data-link]").count() === 0);
  await o.goto(`${BASE}/platform/your-data/export`); await settledExport(o);
  ok("PF-11s EX2 fail (C2): a Case Officer has no Security & your data entry and, by address, sees only the no-access words",
    await sectionMenuHas(o, "/platform/your-data") === 0 && await text(o, "[data-export-no-access]") === WORDS.noAccessAsk && await o.locator("[data-export-row], [data-export-request]").count() === 0);

  // ---------------------------------------------------------------------------------------------- EX3: a leaving firm (j_105 W4's screen half)
  // The subscription ended (Stripe's "canceled" → the firm on hold, PF-5 part 2's webhook): written as the webhook writes it.
  sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${L}'`);
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${L}', 'firm.payment_hold', '${L}', jsonb_build_object('firmId', '${L}'::text, 'reason', 'payment needed'), now() - interval '30 days')`);
  const tOwnerL = await signIn("sample-solo", OWNER_L), h = await tab(tOwnerL);
  const bill = await api("/platform/billing", tOwnerL);
  await h.goto(`${BASE}/settings/billing`); await h.locator("[data-download-your-data]").waitFor({ timeout: 30_000 });
  const line = await text(h, "[data-download-line]");
  ok("PF-11s EX3 (C4, SA-2-38): on payment hold, Plan and billing shows Download your data with the deletion date from GET /api/platform/billing, in ExpatReady's own facts only",
    bill.status === 200 && !!bill.body?.hold?.deletionDate && line === panelLine(bill.body.hold.deletionDate) && !NO_DUTY.test(line ?? ""), { line, deletionDate: bill.body?.hold?.deletionDate });
  await shot(h, "ex3-hold-panel-1440");
  await sizes("Plan and billing on hold, with the panel", h, "/settings/billing", "[data-download-your-data]");
  const asked = audits(L, "platform.firm_export.requested");
  await press(h, h.getByRole("link", { name: WORDS.panelTitle }));
  await h.waitForURL(/\/platform\/your-data\/export$/); await settledExport(h);
  await h.locator("[data-export-leaving]").waitFor({ timeout: 30_000 });
  ok("PF-11s EX3 (C4, SA-2-38's data-download screen; challenge M2): on hold, the Export page also says the deletion date and how to download, in the same words", await text(h, "[data-export-leaving]") === line, await text(h, "[data-export-leaving]"));
  await press(h, h.locator("[data-export-request]"));
  await h.locator('[data-export-state="READY"]').first().waitFor({ timeout: 90_000 });
  const seenL = await h.evaluate(() => (window as unknown as { __states: string[] }).__states);
  const dlL = h.waitForEvent("download", { timeout: 60_000 });
  await press(h, h.locator("[data-export-row]").first().locator("[data-export-download]"));
  const fileL = await dlL, bytesL = readFileSync(await fileL.path());
  await h.locator('[data-export-row] [data-export-status]:text-is("Downloaded")').first().waitFor({ timeout: 30_000 });
  ok("R1.105 W4 (screen half) / PF-11s EX3: the leaving firm's Owner follows the panel's link by keyboard, requests (Queued, then Ready) and downloads the zip while on hold; the row reads Downloaded",
    seenL.includes("QUEUED") && seenL.indexOf("READY") > seenL.indexOf("QUEUED") && bytesL.subarray(0, 2).toString() === "PK" && audits(L, "platform.firm_export.requested") === asked + 1, { seenL, name: fileL.suggestedFilename() });
  await shot(h, "ex3-hold-downloaded-1440");
  const tAdminL = await signIn("sample-solo", ADMIN_L), ha = await tab(tAdminL);
  await ha.goto(`${BASE}/settings/billing`); await ha.locator("[data-download-your-data]").waitFor({ timeout: 30_000 });
  ok("PF-11s EX3 fail (C4): the held firm's Admin sees the date and is told in words that only the Owner can download; no link",
    await text(ha, "[data-download-owner-only]") === WORDS.ownerOnly && await ha.locator("[data-download-link]").count() === 0 && await text(ha, "[data-download-line]") === line);
  await ha.goto(`${BASE}/platform/your-data/export`); await settledExport(ha); await ha.locator("[data-export-leaving]").waitFor({ timeout: 30_000 });
  ok("PF-11s EX3 (C4, break m5): on hold, the Admin's Export page also shows the deletion line", await text(ha, "[data-export-leaving]") === line);
  sql(`update platform_firm set status = '${keptStatusL}' where id = '${L}'`);
  const tOwnerA2 = await signIn("sample-firm", OWNER_A), na = await tab(tOwnerA2);
  await na.goto(`${BASE}/settings/billing`); await na.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const billA = await api("/platform/billing", tOwnerA2);
  ok("PF-11s EX3 fail (C4): a firm neither on hold nor set to cancel has no Download your data panel", await na.locator("[data-download-your-data]").count() === (billA.body?.hold || billA.body?.cancelAtPeriodEnd ? 1 : 0) && !billA.body?.hold, { hold: billA.body?.hold, cancel: billA.body?.cancelAtPeriodEnd });
  ok("PF-11s: no page error in the browser, and no request left the app (no Stripe call)", errors.length === 0 && outside.length === 0, { errors, outside });
} finally {
  sql(`update platform_firm set status = '${keptStatusL}' where id = '${L}'`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
