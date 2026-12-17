// Film 1 gate line 12 (row B1 HOME-COUNT, nothing-dropped audit #7586 section B): Home's "Get your firm ready" shows
// "N of 7 done" where N is the number of set-up steps the firm has completed. Walked in a browser on an isolated copy
// (its own database and port, never :4400), with the API read underneath. The oracle is the test's own count of the
// steps it completed, never the API's number:
//   HC1 a fresh firm (made the way sign-up leaves one: a firm, its Owner, the front office's seed): the API answers
//       0 of 7, Home shows "0 of 7 done", seven items, none done, an empty bar; fail: no item is marked Done;
//   HC2 after 1 step (the Web form page's own route switches the enquiry form on): the API answers 1 of 7, Home shows
//       "1 of 7 done" with only that item Done in words, the bar at 1/7; fail: switching it off again goes back to 0;
//   HC3 each further step, one at a time, raises the count by exactly one (2 .. 6 of 7 on the API; Home "6 of 7 done");
//   HC4 after all 7: the API answers 7 of 7, every item done, and Home no longer draws the list (IR-4: a start-up list,
//       gone once all my items are done), so no "of 7" is shown anywhere on Home;
//   HC5 axe (WCAG 2.2 A/AA) finds no serious or critical violation, and there is no sideways scroll, on Home at 390 and
//       1440 px for each of HC1, HC2 and HC4.
// Sample data only; US$0, no model call, live AI off, no Stripe call.
//   zsh studio/tools/isolated.sh homecount 4742 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_home_count.ts 4742 xr_studio_homecount
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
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

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4742), process.argv[3] ?? "xr_studio_homecount"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ORDER = ["branding", "team", "hours", "web-form", "retainer", "import", "billing"];
const WIDTHS = [390, 1440] as const;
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
  const pending = await call(r.body.token, "GET", "/platform/me/terms");   // PF-5t: a new firm's Owner accepts first
  const ids = ((pending.body?.pending ?? pending.body?.terms ?? []) as { id?: string; versionId?: string }[]).map((t) => t.versionId ?? t.id).filter(Boolean);
  if (ids.length) await call(r.body.token, "POST", "/platform/me/terms/accept", { versionIds: ids });
  return r.body.token as string;
}

// ------------------------------------------------------------------------------------------------ set-up (Sample)
await seedSampleFirms(db);
const key = `hc-new-${run}`, ownerEmail = `hc-owner-${run}@sample-firm.example.com`;
const firm = await db.platformFirm.create({ data: { key, operatingName: `Sample Count Firm ${run}`, countryCode: "CA", status: "ACTIVE", ownerEmail, contactEmail: ownerEmail } });
const owner = await db.platformStaff.create({ data: { firmId: firm.id, email: ownerEmail, displayName: `Sample Owner ${run}`, status: "ACTIVE" } });
await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: owner.id, role: "OWNER", grantedBy: "test:home-count" } });
await db.$transaction((tx) => seedFirmFrontOffice(tx, firm.id));   // what sign-up's firm.created leaves: a switched-off web form,
await db.$transaction((tx) => ensureBookingWording(tx, firm.id));   // and the Sample consent wording the form needs to switch on
const tok = await signIn(key, ownerEmail);

type Ready = { items: { key: string; done: boolean }[]; done: number; total: number };
const ready = async () => (await call(tok, "GET", "/platform/me/firm-ready")).body as Ready;
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function home(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, tok);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/home`); await p.locator("[data-home]").waitFor({ timeout: 30_000 });
  await p.waitForLoadState("networkidle");
  return p;
}
const shown = async (p: Page) => ({
  count: (await p.locator("[data-firm-ready-count]").count()) ? await p.locator("[data-firm-ready-count]").innerText() : null,
  items: await p.locator("[data-firm-ready-item]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-firm-ready-item")}:${e.getAttribute("data-firm-ready-done")}`)),
  doneWords: await p.locator("[data-firm-ready-item]").evaluateAll((els) => els.filter((e) => /\sDone$/.test((e.querySelector("p")?.textContent ?? "").trim())).map((e) => e.getAttribute("data-firm-ready-item"))),
  bar: await p.locator("[data-firm-ready] [aria-hidden=true] > div").first().evaluate((e) => (e as HTMLElement).style.width).catch(() => null),
  ofSeven: /\bof 7\b/.test(await p.locator("[data-home]").innerText()),
});
const axeAndWidth = async (name: string, p: Page) => {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
  ok(`${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
};
/** Home at both widths: what it shows, after the axe and sideways-scroll lines. */
async function bothWidths(label: string) {
  const out: Record<number, Awaited<ReturnType<typeof shown>>> = {};
  for (const w of WIDTHS) { const p = await home(w); out[w] = await shown(p); await axeAndWidth(`HC5 Home, ${label} (${w})`, p); await p.context().close(); }
  return out;
}
const pct = (n: number) => `${Math.round((n / 7) * 100)}%`;

try {
  // ------------------------------------------------------------------------------------------------------ HC1
  let completed = 0;   // the oracle: the steps this check itself has completed
  const a0 = await ready(), h0 = await bothWidths("fresh firm");
  ok("HC1 pass: a fresh firm's Owner gets 0 of 7 from the API, the seven steps in order, none done",
    a0.total === 7 && a0.done === completed && a0.items.map((i) => i.key).join() === ORDER.join() && a0.items.every((i) => !i.done), a0);
  for (const w of WIDTHS) ok(`HC1 pass (${w}): Home shows "0 of 7 done", the seven steps, none done, an empty bar`,
    h0[w].count === "0 of 7 done" && h0[w].items.join() === ORDER.map((k) => `${k}:no`).join() && h0[w].bar === pct(0), h0[w]);
  ok("HC1 fail: no step is marked Done in words at either width", WIDTHS.every((w) => h0[w].doneWords.length === 0), WIDTHS.map((w) => h0[w].doneWords));

  // ------------------------------------------------------------------------------------------------------ HC2
  const forms = (await call(tok, "GET", "/front-office/web-forms")).body; const wf = (Array.isArray(forms) ? forms : forms.forms ?? forms.items)[0];
  const on = await call(tok, "PUT", `/front-office/web-forms/${wf.id}/enabled`, { enabled: true, version: wf.version });
  if (on.status === 200) completed++;
  const a1 = await ready(), h1 = await bothWidths("after 1 step");
  ok("HC2 pass: after 1 step (web form switched on by its own route) the API answers 1 of 7, only web-form done",
    on.status === 200 && a1.total === 7 && a1.done === completed && completed === 1 && a1.items.filter((i) => i.done).map((i) => i.key).join() === "web-form", { on: on.status, a1 });
  for (const w of WIDTHS) ok(`HC2 pass (${w}): Home shows "1 of 7 done", web-form Done in words, the bar at 1/7`,
    h1[w].count === "1 of 7 done" && h1[w].items.join() === ORDER.map((k) => `${k}:${k === "web-form" ? "yes" : "no"}`).join() && h1[w].doneWords.join() === "web-form" && h1[w].bar === pct(1), h1[w]);
  const off = await call(tok, "PUT", `/front-office/web-forms/${wf.id}/enabled`, { enabled: false, version: on.body?.version ?? wf.version + 1 });
  const aOff = await ready();
  ok("HC2 fail: switching the form off again un-does the step: 0 of 7", off.status === 200 && aOff.done === 0, { off: off.status, aOff });
  const again = await call(tok, "PUT", `/front-office/web-forms/${wf.id}/enabled`, { enabled: true, version: off.body?.version ?? wf.version + 2 });
  ok("HC2: switched on again, back to 1 of 7", again.status === 200 && (await ready()).done === 1, { again: again.status });

  // ------------------------------------------------------------------------------------------------------ HC3
  const day = 86_400_000;
  const steps: { key: string; act: () => Promise<boolean> }[] = [
    { key: "branding", act: async () => {   // Branding's own routes: a main colour and a logo (both are asked)
      const c = await call(tok, "PUT", "/platform/branding", { colour: "#1f4e79" });
      const png = new Uint8Array(readFileSync(join(STUDIO, "tests", "fixtures", "file-types", "sample.png")));
      const form = new FormData(); form.append("file", new Blob([png], { type: "image/png" }), "logo.png");
      return c.status === 200 && (await call(tok, "PUT", "/platform/branding/logo", undefined, form)).status === 200; } },
    { key: "team", act: async () => !!(await db.platformInvitation.create({ data: { firmId: firm.id, email: `hc-invitee-${run}@sample-firm.example.com`, roles: ["CASE_OFFICER"], tokenHash: `hc-open-${run}`, invitedBy: owner.id, expiresAt: new Date(Date.now() + 3 * day) } })).id },   // an open invitation, as Team stores one
    { key: "hours", act: async () => {   // Availability's own routes: the first read makes Normal hours; a window saved
      const set = ((await call(tok, "GET", "/front-office/me/availability-sets")).body?.sets ?? [])[0] as { id: string; version: number };
      return (await call(tok, "PATCH", `/front-office/me/availability-sets/${set.id}`, { windows: [{ weekday: 1, start: "09:00", end: "17:00" }], version: set.version })).status === 200; } },
    { key: "retainer", act: async () => { const id = randomUUID();   // an active retainer template, as its page stores one
      return !!(await db.foRetainerTemplate.create({ data: { id, firmId: firm.id, name: `Retainer ${run}`, fileKey: `retainer-templates/${id}/v1.docx`, fileSha256: "0".repeat(64), placeholders: [], createdBy: `staff:${owner.id}`, updatedBy: `staff:${owner.id}` } })).id; } },
    { key: "import", act: async () => {   // one finished import run, moved along the states the import engine moves it (the table's own triggers)
      const b = await db.platImportBatch.create({ data: { firmId: firm.id, targetKey: "person", sourceName: "clients.csv", fileKey: `hc/${run}`, fileSha256: "0".repeat(64), fileKind: "CSV", mapping: {}, importerStaffId: owner.id } });
      const at = { firmId_id: { firmId: firm.id, id: b.id } };
      await db.platImportBatch.update({ where: at, data: { state: "DRY_RUN_READY", dryRunHash: "1".repeat(64) } });
      await db.platImportBatch.update({ where: at, data: { state: "RUNNING" } });
      return (await db.platImportBatch.update({ where: at, data: { state: "COMPLETED", createdCount: 1, finishedAt: new Date(), undoDeadline: new Date(Date.now() + day) } })).state === "COMPLETED"; } },
    { key: "billing", act: async () => {   // paid (live subscription ACTIVE), business address saved, GST/HST recorded (QA-1308)
      const plan = await db.platformPlan.findFirstOrThrow({ where: { code: "team" }, select: { id: true } });   // a many-seat plan: a one-seat plan drops Invite your team by design (IR-4 break M2)
      await db.platformSubscription.create({ data: { firmId: firm.id, planId: plan.id, status: "ACTIVE", stripeSubscriptionId: `sub_hc_${run}` } });
      await db.platformFirm.update({ where: { id: firm.id }, data: { businessAddress: { street_number: "100", street_name: "Sample Street", city: "Toronto", province_state: "ON", postal_code: "M5V 0A1", country: "CA" } } });
      return !!(await db.platformFirmTax.create({ data: { firmId: firm.id, gstHstNumber: "123456789 RT 0001" } })).firmId; } },
  ];
  for (const [n, s] of steps.entries()) {
    const did = await s.act(); if (did) completed++;
    const a = await ready();
    ok(`HC3 step ${n + 2} (${s.key}): the API answers ${completed} of 7, exactly one more, and ${s.key} is done`,
      did && completed === n + 2 && a.total === 7 && a.done === completed && a.items.find((i) => i.key === s.key)?.done === true, { did, a });
    if (completed === 6) {
      const p = await home(1440), h = await shown(p); await p.context().close();
      ok(`HC3 Home after 6 steps shows "6 of 7 done", billing the one not done, the other six Done in words`, h.count === "6 of 7 done" && h.items.filter((i) => i.endsWith(":no")).join() === "billing:no" && h.doneWords.length === 6 && h.bar === pct(6), h);
    }
  }

  // ------------------------------------------------------------------------------------------------------ HC4
  const a7 = await ready(), h7 = await bothWidths("after all 7");
  ok("HC4 pass: after all 7 steps the API answers 7 of 7, every step done", completed === 7 && a7.total === 7 && a7.done === 7 && a7.items.every((i) => i.done), a7);
  for (const w of WIDTHS) ok(`HC4 pass (${w}): Home no longer draws the list (IR-4: gone once all are done) and shows no "of 7"`,
    h7[w].count === null && h7[w].items.length === 0 && !h7[w].ofSeven, h7[w]);
  ok("HC: no page error in any browser page", errors.length === 0, errors);
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary());
