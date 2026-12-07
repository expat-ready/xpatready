// IR-4 (second track, Lead 44's brief product/design/second-track-IR-rows-2026-12-07.md): the staff Home's "Get your firm
// ready" checklist, walked in a browser on an isolated copy (its own database and port, never :4400), with the API read
// underneath. A brand-new firm (made here the way sign-up leaves one: a firm, its Owner, the front office's seed) plus a
// Case Officer of that firm. Each line has a pass and a fail:
//   FR1 a new firm's Owner sees "0 of 6 done" and the six items in order, none done; fail: the Case Officer of the same
//       firm sees only their own item, "Set your hours" (0 of 1), no firm-wide item, on the page and from the API;
//   FR2 doing one item ticks it: the Case Officer saves their hours on My account › Availability, and back on Home their
//       one item is done, so the list is gone; fail: the Owner's own "Set your hours" is still not done (it is each
//       person's own), and the first read of Availability alone (the page makes "Normal hours") ticked nothing;
//   FR3 the Owner sets the brand colour, then the logo, through Branding's own routes: after the colour alone the item is
//       not done (both are asked), after the logo it is, "1 of 6 done", shown as done in words; fail: another firm's
//       (sample-firm's) Owner sees its own state, untouched by this firm's branding;
//   FR4 keyboard: Tab reaches each not-done item's link and Enter opens its page; axe (WCAG 2.2 A/AA) clean, no sideways
//       scroll at 375 and 1440 px.
// Sample data only; US$0, no model call, live AI off, no Stripe call.
//   zsh studio/tools/isolated.sh ir4 4741 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ir4_firm_ready_browser.ts 4741 xr_studio_ir4
import "reflect-metadata";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { seedFirmFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4741), process.argv[3] ?? "xr_studio_ir4"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-4", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ORDER = ["branding", "team", "hours", "web-form", "retainer", "billing"];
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
await db.$transaction((tx) => seedFirmFrontOffice(tx, firm.id));   // what sign-up's firm.created leaves: stages, a switched-off web form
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
  ok("IR-4 FR1 pass: a new firm's Owner gets 0 of 6 from the API, the six items in order, none done",
    a0.total === 6 && a0.done === 0 && a0.items.map((i) => i.key).join() === ORDER.join() && a0.items.every((i) => !i.done), a0);
  ok("IR-4 FR1 pass: Home shows \"Get your firm ready\", \"0 of 6 done\" and the six items, none done, above Needs you",
    s0.count === "0 of 6 done" && s0.items.join() === ORDER.map((k) => `${k}:no`).join()
      && (await po.locator("[data-home] > section").first().getAttribute("data-firm-ready")) !== null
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
  ok("IR-4 FR3 pass: with the logo saved too, the item ticks itself: \"2 of 6 done\", branding and team marked Done in words",
    logo.status === 200 && s2.count === "2 of 6 done" && s2.items.join() === "branding:yes,team:yes,hours:no,web-form:no,retainer:no,billing:no"
      && (await po.locator('[data-firm-ready-item="branding"]').innerText()).includes("Done"), { logo: logo.status, s2 });
  const sample = await ready(sTok);
  ok("IR-4 FR3 fail: another firm's Owner (sample-firm) reads its own six items, untouched by this firm's branding",
    sample.total === 6 && sample.items.map((i) => i.key).join() === ORDER.join() && sample.items.find((i) => i.key === "branding")?.done === false, sample);

  // ------------------------------------------------------------------------------------------------------ FR4
  const kb = await open(oTok);
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) { await kb.keyboard.press("Tab"); reached = await kb.evaluate(() => document.activeElement?.closest('[data-firm-ready-item="hours"]') !== null); }
  await kb.keyboard.press("Enter"); await kb.waitForURL(/\/account\/availability$/, { timeout: 10_000 });
  ok("IR-4 FR4 pass: keyboard only, Tab reaches Set your hours and Enter opens Availability", reached && kb.url().endsWith("/account/availability"));
  const narrow = await open(oTok, "/home", 375);
  await axe("IR-4 FR4 Home, Owner (375)", narrow); await noSideways("IR-4 FR4 Home, Owner (375)", narrow);
  await narrow.screenshot({ path: join(SHOTS, "ir4-owner-375.png"), fullPage: true });
  ok("IR-4 FR4: no page error in any browser page", errors.length === 0, errors);
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary());
