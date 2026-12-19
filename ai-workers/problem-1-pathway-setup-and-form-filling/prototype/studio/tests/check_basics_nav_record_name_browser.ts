// BASICS-SWEEP-NAV N9 (qa basics sweep of navigation and the frame, 17 Dec; findings in
// product/qa/basics-sweep/BASICS-SWEEP-NAV.md): a lead's place line ended "Lead" and a prospect's "Prospect", whoever it
// was, so the workspace tab of every lead read "Lead": two leads open were two tabs of one name, and the trail never
// matched the heading (the person's name). With a pass and a fail per rule:
//   R1 (Owner) a lead added with the Add a lead panel opens on its page; the place line ends with its heading, the name;
//   R2 (Owner) a second lead ends its trail with its own name; Back to the first: its workspace tab reads its name ("Lead · <name>" since UI-10), not "Lead";
//   R3 (Owner) Engage on the second lead opens its prospect; the place line ends with the prospect's heading;
//   R4 fail guard: an address of a lead that does not exist keeps "Lead" at the end of its trail (its page says "Lead not found").
// Sample firm and Sample staff only; the leads are made through the product's own panel. US$0, no model call; live AI off.
// Run from prototype/:
//   zsh studio/tools/isolated.sh basicsname 4479 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_basics_nav_record_name_browser.ts 4479 xr_studio_basicsname
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4479), process.argv[3] ?? "xr_studio_basicsname"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "var", "basics-name"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
// A family name new on every run (letters only), so the panel's duplicate-person check never stops the save.
const FAMILY = "Sample" + Date.now().toString(26).replace(/[0-9]/g, (d) => "qrstuvwxyz"[Number(d)]).replace(/^./, (c) => c.toLowerCase()).slice(-6);

const api = async (t: string | null, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: { token?: string } | null = null; try { j = JSON.parse(text) as { token?: string }; } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const signed = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
if (!signed.body?.token) { console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${signed.text.slice(0, 300)}`); process.exit(2); }
const OWNER = signed.body.token;

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), OWNER);
const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));

/** The place line's items, once the page's heading reads `h1` (a move is a transition: the old page stays until the new one is ready). */
const placeWhen = async (pg: Page, h1: string | RegExp) => {
  const drawn = await pg.locator("main h1").filter({ hasText: h1 }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);   // a timeout is the caller's FAIL
  await pg.waitForTimeout(400);   // the trail is set in an effect after the read is in
  const trail = (await pg.locator('nav[aria-label="Path"]').first().locator("a, span:not([aria-hidden])").allTextContents()).map((s) => s.trim());
  // UI-1b: the trail lists the parents only (the title names the record); the place's last item, the record's name, is what
  // names the browser tab and the workspace tab ("<name> · ExpatReady"), so `tab` is read from the browser tab.
  return { drawn, trail, h1: ((await pg.locator("main h1").first().textContent()) ?? "").trim(), tab: (await pg.title()).split(" · ")[0] };
};
const tabs = async () => (await p.locator("[data-ws-tab]").allTextContents()).map((s) => s.trim());
const addLead = async (given: string, family: string) => {
  await p.locator('a[href="/front-office/leads"]:visible').first().click();   // the menu on Home, the trail's "Leads" on a lead
  await placeWhen(p, /^Leads$/);
  await p.getByRole("button", { name: "Add a lead" }).click();
  await p.getByLabel("First name").fill(given); await p.getByLabel("Last name (optional)").fill(family);
  await p.getByLabel("Email").fill(`${given.toLowerCase()}.${family.toLowerCase()}@example.com`); await p.getByLabel("Source").fill("Phone call");
  await p.getByRole("dialog").getByRole("button", { name: "Save lead" }).click();
};

try {
  await p.goto(`${BASE}/home`); await placeWhen(p, /^Home$/);
  // R1
  await addLead("Avery", FAMILY);
  const a = await placeWhen(p, new RegExp(`^Avery ${FAMILY}$`));
  ok("BASICS-NAV N9 R1: the new lead's page names its place by its heading, \"Avery Sample\" (the tab); the trail above the title is its parents (UI-1b)", a.drawn && a.tab === `Avery ${FAMILY}` && a.tab === a.h1 && a.trail.at(-1) === "Leads" && !a.trail.includes(a.h1), a);
  // R2
  await addLead("Blake", FAMILY);
  const b = await placeWhen(p, new RegExp(`^Blake ${FAMILY}$`));
  ok("BASICS-NAV N9 R2: the second lead's place is named \"Blake Sample…\"", b.drawn && b.tab === `Blake ${FAMILY}` && !b.trail.includes(b.h1), b);
  await p.goBack(); await p.goBack(); await placeWhen(p, new RegExp(`^Avery ${FAMILY}$`));   // Back to the first lead, so both have been shown
  const t = await tabs();
  ok("BASICS-NAV N9 R2: the workspace tab of the lead shown reads its name (UI-10, P-1063: \"Lead · <name>\")", t.includes(`Lead · Avery ${FAMILY}`), t);
  ok("BASICS-NAV N9 R2 fail: no workspace tab reads only \"Lead\"", !t.includes("Lead"), t);
  await p.screenshot({ path: join(SHOTS, "owner-lead@1440.png") });
  // R3: Engage the lead shown, Individual, and land on its prospect.
  await p.getByRole("button", { name: "Engage", exact: true }).first().click();
  await p.getByRole("dialog").getByRole("button", { name: /^Engage/ }).last().click();
  await p.waitForURL(/\/front-office\/prospects\//, { timeout: 20_000 }).catch(() => undefined);   // UI-10: the prospect shows in the view (the lead's page, with the same heading, is left first)
  await p.locator('nav[aria-label="Path"] a[href^="/front-office/pipeline"]').first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const pr = await placeWhen(p, new RegExp(`^Avery ${FAMILY}$`));
  const onProspect = /\/front-office\/prospects\//.test(p.url());
  ok("BASICS-NAV N9 R3: Engage opens the prospect, named \"Avery Sample\" by its heading and tab, with Pipeline above it and not its own name (UI-1b)", onProspect && pr.drawn && pr.tab === pr.h1 && !pr.trail.includes(pr.h1) && pr.trail.includes("Pipeline"), { url: p.url().replace(BASE, ""), ...pr });
  await p.screenshot({ path: join(SHOTS, "owner-prospect@1440.png") });
  // R4
  await p.goto(`${BASE}/front-office/leads/00000000-0000-4000-8000-000000000000`);
  const nf = await placeWhen(p, /Lead not found|Could not load the lead/);
  ok("BASICS-NAV N9 R4 fail guard: a lead that does not exist keeps \"Lead\" as its place's name (the tab)", nf.drawn && nf.tab === "Lead", nf);
  ok("BASICS-NAV N9: no page error on the way", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
