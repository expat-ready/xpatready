import launchLib from "../../acceptance/lib/launch-options.cjs";
import { chromium } from "playwright";
const BASE = "http://localhost:4781", OUT = new URL("../../../../product/screens/IR-15/screenshots/", import.meta.url).pathname;
const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) });
const t = (await r.json()).token;
const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
for (const scheme of ["light", "dark"] as const) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, t);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/home`); await p.locator("[data-help-button]").first().click(); await p.locator('[role="dialog"]').waitFor();
  await p.locator("[data-raise-body]").fill("The client's passport scan will not upload.");
  await p.keyboard.press("Escape"); await p.locator("[data-confirm-dialog]").waitFor(); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}ir15-help-${scheme}-1440.png` });
  await p.keyboard.press("Tab"); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}ir15-help-tab-to-discard-${scheme}-1440.png` });
  await p.keyboard.press("Escape");
  await p.goto(`${BASE}/front-office/leads`); await p.locator("[data-add-lead-open]").click(); await p.getByLabel("First name", { exact: true }).fill("Asha");
  await p.keyboard.press("Escape"); await p.locator("[data-confirm-dialog]").waitFor(); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}ir15-lead-${scheme}-1440.png` });
  await ctx.close();
}
const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, deviceScaleFactor: 1 });
await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, t);
const p = await ctx.newPage(); await p.goto(`${BASE}/front-office/leads`); await p.locator("[data-add-lead-open]").click(); await p.getByLabel("First name", { exact: true }).fill("Asha");
await p.keyboard.press("Escape"); await p.locator("[data-confirm-dialog]").waitFor(); await p.waitForTimeout(300);
const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
console.log("375 sideways", w); await p.screenshot({ path: `${OUT}ir15-lead-375.png` });
await b.close(); console.log("walk done");
