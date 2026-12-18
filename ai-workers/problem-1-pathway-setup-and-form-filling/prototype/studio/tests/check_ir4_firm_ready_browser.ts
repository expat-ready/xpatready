// IR-4 (second track, Lead 44's brief product/design/second-track-IR-rows-2026-12-07.md): the staff Home's "Get your firm
// ready" checklist, walked in a browser on an isolated copy (its own database and port, never :4400), with the API read
// underneath. A brand-new firm (made here the way sign-up leaves one: a firm, its Owner, the front office's seed) plus a
// Case Officer of that firm. Each line has a pass and a fail:
//   FR1 a new firm's Owner sees "0 of 7 done" and the seven items in order, none done; fail: the Case Officer of the same
//       firm sees only their own item, "Set your hours" (0 of 1), no firm-wide item, on the page and from the API;
//   FR2 doing one item ticks it: the Case Officer saves their hours on My account › Availability, and back on Home their
//       one item is done, so the list is gone; fail: the Owner's own "Set your hours" is still not done (it is each
//       person's own), and the first read of Availability alone (the page makes "Normal hours") ticked nothing;
//   FR3 the Owner sets the brand colour, then the logo, through Branding's own routes: after the colour alone the item is
//       not done (both are asked), after the logo it is, "1 of 7 done", shown as done in words; fail: another firm's
//       (sample-firm's) Owner sees its own state, untouched by this firm's branding;
//   FR5 each other step's stored state (review N-1, I-1, N-3), on a second new firm with only its Owner, rows written as
//       their own pages store them (labelled test data): an open invitation ticks Invite your team, a revoked, an expired
//       and an accepted one do not, nor a deactivated colleague; the web form ticks only while enabled; a retainer
//       template only while active and of kind RETAINER; billing only when the live subscription is ACTIVE: a TRIAL row
//       holding a Stripe subscription id (sign-up's no-card trial Checkout) is not done, nor an older ACTIVE row ENDED;
//       my hours: a saved empty week does not tick, a saved week with a window does; a one-seat plan (sample-solo, Solo)
//       shows no Invite your team (its seat gate refuses every invitation) (breaker round 1: M1-M3, m1-m3); a Case
//       Officer's first read of Availability then an empty second set is not done, nor that empty set made the default,
//       nor an empty set added as the default; a window saved in it is (R2-m1, CR-814; follow-up review F-1);
//   FR4 keyboard: Tab reaches each not-done item's link and Enter opens its page; after a failed load, Try again brings
//       the list back with focus on its heading; Try again failing twice, then a background reload, leaves focus in the
//       search box (R2-m2, CR-814); axe (WCAG 2.2 A/AA) clean, no sideways
//       scroll at 375 and 1440 px.
// Sample data only; US$0, no model call, live AI off, no Stripe call.
//   zsh studio/tools/isolated.sh ir4 4741 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ir4_firm_ready_browser.ts 4741 xr_studio_ir4
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { ensureBookingWording, seedFirmFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4741), process.argv[3] ?? "xr_studio_ir4"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-4", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ORDER = ["branding", "team", "hours", "web-form", "retainer", "import", "billing"];   // PL-12 adds "import"
const { ok, summary } = recorder();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
async function call(tok: string | null, method: string, path: string, body?: unknown, form?: FormData): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
}
async function signIn(firmKey: string, email: string): Promise<string> {
  const r = await call(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${firmKey} (start the copy with PLATFORM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`); process.exit(2); }
  const pending = await call(r.body.token, "GET", "/platform/me/terms");   // PF-5t: a new person (and a new firm's Owner) accepts first
  const ids = ((pending.body?.pending ?? pending.body?.terms ?? []) as { id?: string; versionId?: string }[]).map((t) => t.versionId ?? t.id).filter(Boolean);
  if (ids.length) await call(r.body.token, "POST", "/platform/me/terms/accept", { versionIds: ids });
  return r.body.token as string;
}

// ------------------------------------------------------------------------------------------------ set-up (Sample)
await seedSampleFirms(db);
const key = `ir4-new-${run}`, ownerEmail = `ir4-owner-${run}@sample-firm.example.com`;
const firm = await db.platformFirm.create({ data: { key, operatingName: `Sample New Firm ${run}`, countryCode: "CA", status: "ACTIVE", ownerEmail, contactEmail: ownerEmail } });
const person = async (email: string, name: string, role: string) => {
  const s = await db.platformStaff.create({ data: { firmId: firm.id, email, displayName: name, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: s.id, role: role as never, grantedBy: "test:ir4" } });
  return s;
};
await person(ownerEmail, `Sample Owner ${run}`, "OWNER");
await db.$transaction((tx) => seedFirmFrontOffice(tx, firm.id));   // what sign-up's firm.created leaves (onFirmCreated): stages, a switched-off web form,
await db.$transaction((tx) => ensureBookingWording(tx, firm.id));   // and the Sample consent wording the form needs to switch on
const oTok = await signIn(key, ownerEmail);
// The Case Officer joins after the Owner's first look (FR1), so "Invite your team" is not done yet at that look.
const sampleOwner = await db.platformStaff.findFirstOrThrow({ where: { firm: { key: "sample-firm" }, grants: { some: { role: "OWNER", endedAt: null } }, status: "ACTIVE" } });
const sTok = await signIn("sample-firm", sampleOwner.email);

const ready = async (tok: string) => (await call(tok, "GET", "/platform/me/firm-ready")).body as { items: { key: string; done: boolean }[]; done: number; total: number };
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function open(tok: string, path = "/home", width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, tok);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}${path}`); await p.locator("[data-home]").waitFor({ timeout: 30_000 });
  await p.waitForLoadState("networkidle");
  return p;
}
const shown = async (p: Page) => ({ count: (await p.locator("[data-firm-ready-count]").count()) ? await p.locator("[data-firm-ready-count]").innerText() : null,
  items: await p.locator("[data-firm-ready-item]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-firm-ready-item")}:${e.getAttribute("data-firm-ready-done")}`)) });
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const noSideways = async (name: string, p: Page) => ok(`${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

try {
  // ------------------------------------------------------------------------------------------------------ FR1
  const a0 = await ready(oTok), po = await open(oTok), s0 = await shown(po);
  ok("IR-4 FR1 pass: a new firm's Owner gets 0 of 7 from the API, the seven items in order, none done",
    a0.total === 7 && a0.done === 0 && a0.items.map((i) => i.key).join() === ORDER.join() && a0.items.every((i) => !i.done), a0);
  // UI-5 (UI-SHELL-POLISH concept §2.3 Home, P-1078): the checklist stands beside the work, in the right-hand column
  // (1/3) from 1024 px, level with the top of the work column (it was above Needs you, after the role's own section).
  const beside = await po.evaluate(() => { const fr = document.querySelector("[data-home-side] > [data-firm-ready]")?.getBoundingClientRect(), work = document.querySelector("[data-home-main]")?.getBoundingClientRect();
    return !!fr && !!work && fr.left >= work.right && Math.abs(fr.top - work.top) <= 1; });
  ok("IR-4 FR1 pass: Home shows \"Get your firm ready\", \"0 of 7 done\" and the seven items, none done, beside the work (right column, UI-5)",
    s0.count === "0 of 7 done" && s0.items.join() === ORDER.map((k) => `${k}:no`).join()
      && beside
      && (await po.getByRole("heading", { name: "Get your firm ready" }).count()) === 1, s0);
  await po.screenshot({ path: join(SHOTS, "ir4-new-firm-owner-1440.png"), fullPage: true });
  await axe("IR-4 FR4 Home, new firm's Owner (1440)", po); await noSideways("IR-4 FR4 Home, new firm's Owner (1440)", po);

  const C = await person(`ir4-officer-${run}@sample-firm.example.com`, `Sample Case Officer ${run}`, "CASE_OFFICER");
  const cTok = await signIn(key, `ir4-officer-${run}@sample-firm.example.com`);
  const c0 = await ready(cTok), pc = await open(cTok), sc0 = await shown(pc);
  ok("IR-4 FR1 fail: a Case Officer of the same firm sees only their own item, Set your hours (0 of 1), on the API and the page",
    c0.total === 1 && c0.done === 0 && c0.items.map((i) => i.key).join() === "hours" && sc0.count === "0 of 1 done" && sc0.items.join() === "hours:no", { c0, sc0 });
  await pc.screenshot({ path: join(SHOTS, "ir4-new-firm-officer-1440.png"), fullPage: true });

  // ------------------------------------------------------------------------------------------------------ FR2
  await pc.locator('[data-firm-ready-item="hours"] a').click();
  await pc.locator("[data-week-editor]").waitFor({ timeout: 30_000 });
  const afterRead = await ready(cTok);
  ok("IR-4 FR2 fail: opening Availability (its first read makes \"Normal hours\" from the firm's hours) ticks nothing",
    pc.url().endsWith("/account/availability") && afterRead.done === 0 && (await db.foAvailabilitySet.count({ where: { firmId: firm.id, staffId: C.id } })) === 1, afterRead);
  await pc.getByRole("button", { name: "Save hours" }).click();
  await pc.locator("[data-saved]", { hasText: "Saved." }).waitFor({ timeout: 10_000 });
  const c1 = await ready(cTok);
  await pc.goto(`${BASE}/home`); await pc.locator("[data-home]").waitFor({ timeout: 30_000 }); await pc.waitForLoadState("networkidle");
  ok("IR-4 FR2 pass: after the Case Officer saves their hours, their item is done (1 of 1) and Home no longer shows the list",
    c1.total === 1 && c1.done === 1 && c1.items[0]?.done === true && (await pc.locator("[data-firm-ready]").count()) === 0, c1);
  // The Owner signed in again, so the firm now has a second person: Invite your team is done for the Owner.
  const o1 = await ready(oTok);
  ok("IR-4 FR2 fail: the Owner's own Set your hours is still not done (each person's own); the colleague who joined ticks Invite your team",
    o1.items.find((i) => i.key === "hours")?.done === false && o1.items.find((i) => i.key === "team")?.done === true && o1.done === 1, o1);

  // ------------------------------------------------------------------------------------------------------ FR3
  const colour = await call(oTok, "PUT", "/platform/branding", { colour: "#1f4e79" });
  const o2 = await ready(oTok);
  ok("IR-4 FR3 fail: the colour alone does not tick Add your logo and colour (both are asked)",
    colour.status === 200 && o2.items.find((i) => i.key === "branding")?.done === false, { colour: colour.status, o2 });
  const png = new Uint8Array(readFileSync(join(STUDIO, "tests", "fixtures", "file-types", "sample.png")));
  const form = new FormData(); form.append("file", new Blob([png], { type: "image/png" }), "logo.png");
  const logo = await call(oTok, "PUT", "/platform/branding/logo", undefined, form);
  await po.reload(); await po.locator("[data-firm-ready-count]").waitFor({ timeout: 30_000 }); await po.waitForLoadState("networkidle");
  const s2 = await shown(po);
  ok("IR-4 FR3 pass: with the logo saved too, the item ticks itself: \"2 of 7 done\", branding and team marked Done in words",
    logo.status === 200 && s2.count === "2 of 7 done" && s2.items.join() === "branding:yes,team:yes,hours:no,web-form:no,retainer:no,import:no,billing:no"
      && (await po.locator('[data-firm-ready-item="branding"]').innerText()).includes("Done"), { logo: logo.status, s2 });
  const sample = await ready(sTok);
  ok("IR-4 FR3 fail: another firm's Owner (sample-firm) reads its own seven items, untouched by this firm's branding",
    sample.total === 7 && sample.items.map((i) => i.key).join() === ORDER.join() && sample.items.find((i) => i.key === "branding")?.done === false, sample);

  // ------------------------------------------------------------------------------------------------------ FR5
  const keyB = `ir4-b-${run}`, emailB = `ir4-owner-b-${run}@sample-firm.example.com`;
  const firmB = await db.platformFirm.create({ data: { key: keyB, operatingName: `Sample Second Firm ${run}`, countryCode: "CA", status: "ACTIVE", ownerEmail: emailB, contactEmail: emailB } });
  const ownerB = await db.platformStaff.create({ data: { firmId: firmB.id, email: emailB, displayName: `Sample Owner B ${run}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firmB.id, staffId: ownerB.id, role: "OWNER", grantedBy: "test:ir4" } });
  await db.$transaction((tx) => seedFirmFrontOffice(tx, firmB.id)); await db.$transaction((tx) => ensureBookingWording(tx, firmB.id));
  const bTok = await signIn(keyB, emailB);
  const doneB = async (k: string) => (await ready(bTok)).items.find((i) => i.key === k)?.done;
  const day = 86_400_000, invite = (n: string, extra: object) => db.platformInvitation.create({ data: { firmId: firmB.id, email: `ir4-${n}-${run}@sample-firm.example.com`, roles: ["CASE_OFFICER"], tokenHash: `ir4-${n}-${run}`, invitedBy: ownerB.id, expiresAt: new Date(Date.now() + 3 * day), ...extra } });   // an invitation lives 72 hours (platform_invitation_72_hours)
  await invite("revoked", { revokedAt: new Date() }); await invite("expired", { createdAt: new Date(Date.now() - 4 * day), expiresAt: new Date(Date.now() - day) }); await invite("accepted", { acceptedAt: new Date() });
  const gone = await db.platformStaff.create({ data: { firmId: firmB.id, email: `ir4-gone-${run}@sample-firm.example.com`, displayName: "Sample former colleague", status: "DEACTIVATED" } });
  const teamBefore = await doneB("team");
  await invite("open", {});
  ok("IR-4 FR5 team: a revoked, an expired and an accepted invitation and a deactivated colleague do not tick Invite your team; an open invitation does",
    teamBefore === false && (await doneB("team")) === true && !!gone.id, { teamBefore });
  const formOff = await doneB("web-form");
  const switchForm = async (enabled: boolean) => { const f = (await call(bTok, "GET", "/front-office/web-forms")).body; const one = (Array.isArray(f) ? f : f.forms ?? f.items)[0];
    return (await call(bTok, "PUT", `/front-office/web-forms/${one.id}/enabled`, { enabled, version: one.version })).status; };
  const on = await switchForm(true), formOn = await doneB("web-form");
  const off = await switchForm(false), formOffAgain = await doneB("web-form");
  ok("IR-4 FR5 web form: done only while the form is on, switched by the Web form page's route (seeded off: not done; on: done; off again: not done)", on === 200 && off === 200 && formOff === false && formOn === true && formOffAgain === false, { on, off, formOff, formOn, formOffAgain });
  const tpl = (name: string, extra: object) => { const id = randomUUID(); return db.foRetainerTemplate.create({ data: { id, firmId: firmB.id, name: `${name} ${run}`, fileKey: `retainer-templates/${id}/v1.docx`, fileSha256: "0".repeat(64), placeholders: [], createdBy: `staff:${ownerB.id}`, updatedBy: `staff:${ownerB.id}`, ...extra } }); };
  await tpl("Inactive retainer", { active: false }); await tpl("Consultation agreement", { kind: "CONSULTATION" });
  const tplBefore = await doneB("retainer");
  await tpl("Retainer", {});
  ok("IR-4 FR5 retainer: an inactive template and a consultation agreement do not tick Upload your retainer template; an active retainer does", tplBefore === false && (await doneB("retainer")) === true, { tplBefore });
  const plan = await db.platformPlan.findFirstOrThrow({ select: { id: true } });
  const old = await db.platformSubscription.create({ data: { firmId: firmB.id, planId: plan.id, status: "ENDED", createdAt: new Date(Date.now() - 30 * day) } });
  const trial = await db.platformSubscription.create({ data: { firmId: firmB.id, planId: plan.id, status: "TRIAL", stripeSubscriptionId: `sub_ir4_${run}` } });
  const trialDone = await doneB("billing");
  await db.platformSubscription.update({ where: { id: trial.id }, data: { status: "ACTIVE" } });
  // QA-1308: Home agrees with Plan and billing: paid is not enough while that page still asks for the business address
  // or (a Canadian firm) its sales tax numbers.
  const paidNoAddress = await doneB("billing");
  await db.platformFirm.update({ where: { id: firmB.id }, data: { businessAddress: { street_number: "100", street_name: "Sample Street", city: "Toronto", province_state: "ON", postal_code: "M5V 0A1", country: "CA" } } });
  const paidNoTax = await doneB("billing");
  // Breaker I-3: an Admin sees the step (agent/subscription:update-card) but may not record the tax numbers (the Owner's
  // agent/subscription:cancel), so for the Admin the step is done once paid with the address saved.
  const adminEmail = `ir4-admin-b-${run}@sample-firm.example.com`;
  const adminB = await db.platformStaff.create({ data: { firmId: firmB.id, email: adminEmail, displayName: `Sample Admin B ${run}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firmB.id, staffId: adminB.id, role: "ADMIN", grantedBy: "test:ir4" } });
  const adminItem = (await ready(await signIn(keyB, adminEmail))).items.find((i) => i.key === "billing");
  ok("IR-4 FR5 billing (breaker I-3): for an Admin, who may not record tax numbers, a paid firm with its address saved has Set up billing done; for the Owner it waits on the tax numbers",
    adminItem?.done === true && paidNoTax === false, { adminItem, paidNoTax });
  await db.platformFirmTax.create({ data: { firmId: firmB.id, gstHstNumber: "123456789 RT 0001" } });
  ok("IR-4 FR5 billing: a TRIAL subscription holding a Stripe subscription id (no card) and an older ENDED row are not done; the live row ACTIVE is, once (QA-1308) the address is saved and the tax numbers recorded",
    trialDone === false && paidNoAddress === false && paidNoTax === false && (await doneB("billing")) === true && !!old.id, { trialDone, paidNoAddress, paidNoTax });

  // Owner B's hours through Availability's own routes (the step reads their saves, not a row written here): the first
  // read makes Normal hours from the firm's hours; a saved empty week does not tick; a saved week with a window does.
  const bSets = (await call(bTok, "GET", "/front-office/me/availability-sets")).body?.sets ?? [];
  const bNormal = bSets[0] as { id: string; version: number };
  const savedEmpty = await call(bTok, "PATCH", `/front-office/me/availability-sets/${bNormal.id}`, { windows: [], version: bNormal.version });
  const hoursEmpty = await doneB("hours");
  const savedOne = await call(bTok, "PATCH", `/front-office/me/availability-sets/${bNormal.id}`, { windows: [{ weekday: 1, start: "09:00", end: "17:00" }], version: savedEmpty.body?.version });
  ok("IR-4 FR5 hours: a saved set with no window (an empty week) does not tick Set your hours; with a window it does",
    bSets.length === 1 && savedEmpty.status === 200 && hoursEmpty === false && savedOne.status === 200 && (await doneB("hours")) === true, { sets: bSets.length, savedEmpty: savedEmpty.status, hoursEmpty, savedOne: savedOne.status });
  // R2-m1 (CR-814, row IR-4 follow-up): a Case Officer's first read of Availability makes "Normal hours" (version 1, the
  // firm's hours as windows); an empty second set added after it must not tick the step, a window saved into it must.
  const cbEmail = `ir4-officer-b-${run}@sample-firm.example.com`;
  const cB = await db.platformStaff.create({ data: { firmId: firmB.id, email: cbEmail, displayName: `Sample Case Officer B ${run}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firmB.id, staffId: cB.id, role: "CASE_OFFICER", grantedBy: "test:ir4" } });
  const cbTok = await signIn(keyB, cbEmail);
  const cbHours = async () => (await ready(cbTok)).items.find((i) => i.key === "hours")?.done;
  const firstRead = await call(cbTok, "GET", "/front-office/me/availability-sets");
  const normal = (firstRead.body?.sets ?? [])[0] as { version?: number; windows?: unknown[] } | undefined;
  const afterFirstRead = await cbHours();
  const spare = await call(cbTok, "POST", "/front-office/me/availability-sets", { name: "Spare" });
  const emptySecond = await cbHours();
  // Review F-1: making the empty set the default demotes Normal hours (its version rises, it is no longer the default)
  // and is not setting hours; nor is adding another empty set as the default.
  const madeDefault = await call(cbTok, "PATCH", `/front-office/me/availability-sets/${spare.body?.id}`, { isDefault: true, version: spare.body?.version });
  const emptyDefault = await cbHours();
  const weekend = await call(cbTok, "POST", "/front-office/me/availability-sets", { name: "Weekend", isDefault: true });
  const createdDefault = await cbHours();
  const spareNow = ((await call(cbTok, "GET", "/front-office/me/availability-sets")).body?.sets ?? []).find((x: { id: string }) => x.id === spare.body?.id) as { version?: number } | undefined;
  const withWin = await call(cbTok, "PATCH", `/front-office/me/availability-sets/${spare.body?.id}`, { windows: [{ weekday: 2, start: "09:00", end: "12:00" }], version: spareNow?.version });
  const windowSecond = await cbHours();
  ok("IR-4 R2-m1 hours: after the first read (Normal hours, version 1, with the firm's windows) an empty second set keeps Set your hours not done; a window saved into it makes it done",
    firstRead.status === 200 && normal?.version === 1 && (normal?.windows?.length ?? 0) > 0 && afterFirstRead === false
      && spare.status === 201 && emptySecond === false && withWin.status === 200 && windowSecond === true,
    { firstRead: firstRead.status, normal: { version: normal?.version, windows: normal?.windows?.length }, afterFirstRead, spare: spare.status, emptySecond, withWin: withWin.status, windowSecond });
  ok("IR-4 F-1 hours: making the empty set the default (Make default), or adding an empty set as the default, keeps Set your hours not done (the demoted Normal hours was never saved)",
    madeDefault.status === 200 && emptyDefault === false && weekend.status === 201 && createdDefault === false, { madeDefault: madeDefault.status, emptyDefault, weekend: weekend.status, createdDefault });
  const soloOwner = await db.platformStaff.findFirstOrThrow({ where: { firm: { key: "sample-solo" }, grants: { some: { role: "OWNER", endedAt: null } }, status: "ACTIVE" } });
  const solo = await ready(await signIn("sample-solo", soloOwner.email));
  ok("IR-4 FR5 team: a one-seat plan's Owner (sample-solo) has no Invite your team, the other six steps stay",
    solo.total === 6 && solo.items.map((i) => i.key).join() === ORDER.filter((k) => k !== "team").join(), solo);

  // ------------------------------------------------------------------------------------------------------ FR4
  const kb = await open(oTok);
  // The Tab bound is counted from the page (its focusable elements + 5), not fixed: the menu grows as rows add entries
  // (PF-19ms added three; Lead 48's ruling on #5621). Never reached → this check FAILS, naming the bound, and Enter is not pressed.
  await kb.locator('[data-firm-ready-item="hours"]').first().waitFor({ timeout: 20_000 });
  const bound = 5 + await kb.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')]
    .filter((e) => !e.hasAttribute("disabled") && e.tabIndex >= 0 && e.getClientRects().length > 0).length);
  let reached = false, presses = 0;
  for (; presses < bound && !reached; presses++) { await kb.keyboard.press("Tab"); reached = await kb.evaluate(() => document.activeElement?.closest('[data-firm-ready-item="hours"]') !== null); }
  if (reached) { await kb.keyboard.press("Enter"); await kb.waitForURL(/\/account\/availability$/, { timeout: 10_000 }).catch(() => undefined); }
  ok("IR-4 FR4 pass: keyboard only, Tab reaches Set your hours and Enter opens Availability", reached && kb.url().endsWith("/account/availability"),
    reached ? { presses, bound, url: kb.url() } : `Tab never reached Set your hours in ${bound} presses (the page's focusable elements + 5)`);
  const flaky = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await flaky.context().addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, oTok);
  let failing = true;   // every read fails (react-query's own retries included) until Try again is pressed
  await flaky.route("**/api/platform/me/firm-ready", (r) => failing ? r.fulfill({ status: 500, body: "{}" }) : r.continue());
  await flaky.goto(`${BASE}/home`); const again = flaky.getByRole("button", { name: "Try again" }); await again.waitFor({ timeout: 30_000 });
  failing = false; await again.focus(); await flaky.keyboard.press("Enter"); await flaky.locator("[data-firm-ready-count]").waitFor({ timeout: 10_000 });
  // A timeout is the failure itself: recorded as false, so the line below fails loudly with the element that has focus.
  const headingFocused = await flaky.waitForFunction(() => document.activeElement?.id === "firm-ready-h", null, { timeout: 5_000 }).then(() => true, () => false);
  ok("IR-4 FR4 pass: after a failed load (\"Could not load your checklist.\"), Try again by keyboard brings the list back with focus on its heading",
    headingFocused, await flaky.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  await flaky.context().close();
  // R2-m2 (CR-814): Try again fails twice; the person moves on and types in the search box; then a background reload
  // (window focus) succeeds. Focus moves only as the direct result of a Try again press, so it stays in the search box.
  const bg = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await bg.context().addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, oTok);
  let down = true, refused = 0;   // each read, react-query's one retry included, is counted when refused
  await bg.route("**/api/platform/me/firm-ready", (r) => { if (!down) return r.continue(); refused++; return r.fulfill({ status: 500, body: "{}" }); });
  await bg.goto(`${BASE}/home`); const retry = bg.getByRole("button", { name: "Try again" }); await retry.waitFor({ timeout: 30_000 });
  for (let n = 0; n < 2; n++) {   // a press is a read and its one retry: wait for both refusals, so no read is in flight after
    const before = refused; await retry.focus(); await bg.keyboard.press("Enter");
    for (let w = 0; w < 100 && refused < before + 2; w++) await bg.waitForTimeout(100);
    await retry.waitFor({ timeout: 10_000 });
  }
  await bg.waitForTimeout(2_500);   // past the 2 s staleTime, so the window-focus reload runs
  const box = bg.locator("[data-find-input]"); await box.click(); await box.pressSequentially("Sam");
  down = false;
  await bg.evaluate(() => { window.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
  await bg.locator("[data-firm-ready-count]").waitFor({ timeout: 10_000 });
  await bg.waitForTimeout(500);
  const stayed = await bg.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-find-input") === true);
  ok("IR-4 R2-m2 focus: Try again fails twice, then a background reload brings the list back and focus stays in the search box",
    refused >= 6 && stayed && (await box.inputValue()) === "Sam", { refused, focus: await bg.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)) });
  await bg.context().close();
  const narrow = await open(oTok, "/home", 375);
  await axe("IR-4 FR4 Home, Owner (375)", narrow); await noSideways("IR-4 FR4 Home, Owner (375)", narrow);
  await narrow.screenshot({ path: join(SHOTS, "ir4-owner-375.png"), fullPage: true });
  ok("IR-4 FR4: no page error in any browser page", errors.length === 0, errors);
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary());
