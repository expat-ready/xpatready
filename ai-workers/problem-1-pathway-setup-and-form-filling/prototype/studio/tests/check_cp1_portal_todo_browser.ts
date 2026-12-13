// CP1-PORTAL-TODO (R1.62, CR-653) in a browser: the portal's Home draws "To do" from GET /api/portal/todos, on an isolated
// copy (its own database and port, never :4400), each case with a pass and a fail, on CP1-STILLNEEDED's Sample family:
//   W1  the portal off on the case (the firm default): Home reads "Nothing to do right now." and no to-do.
//   W2  a staff member turns it on; on a normal refresh Home lists the to-dos, soonest due first, undated last; the child's
//       sent-back one shows "Sent back to you" and the firm's reason; at most 5 shown, the rest behind "Show all n".
//   W3  a to-do opens its case's page, where the same item is on "Still needed" (no new flow); another client's Home never
//       lists it.
//   axe-core WCAG 2.2 A/AA on Home with to-dos at 375, 1024 and 1440 px, no sideways scroll; the first to-do reached by Tab.
// Screenshots at 375 and 1440 (deviceScaleFactor 2) in product/screens/CP1-PORTAL-TODO/screenshots/. Sample people only;
// US$0, live AI off. Run from studio/:
//   zsh tools/isolated.sh cp1tdb 4435 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx tests/check_cp1_portal_todo_browser.ts 4435 xr_studio_cp1tdb
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP, SENT_BACK } from "./runtime/cp1-family.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4435), DBNAME = process.argv[3] ?? "xr_studio_cp1tdb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "CP1-PORTAL-TODO", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "tdweb");
  const { caseId, P, P1, K1, A, B, api, call, lineNow } = F;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  ok("TD browser setup: the Sample family, Client A's and Client B's portal", !!caseId && !!A.token && !!B.token && !!K1 && !!P1, [A.detail, B.detail]);
  { const now = await lineNow(P, P1.id); await call("POST", `/runtime/checklist-lines/${P1.id}/request`, { version: now?.version, due_on: day(3) }, "user-O"); }
  const staff = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  const tab = async (token: string, width = 1440, scale = 1) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const section = (p: Page) => p.locator("[data-portal-todos]");
  const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  const row = (p: Page, lineId: string) => p.locator(`[data-portal-todo="${caseId}~document:${lineId}"]`);

  // --------------------------------------------------------------------------------------------------- W1
  const a = await tab(A.token);
  await a.goto(home);
  const s1 = await settled(a);
  ok("TD W1 fail: the portal off (the firm default): Home reads \"Nothing to do right now.\" and lists no to-do",
    s1 && (await section(a).getAttribute("data-portal-todos")) === "empty" && (await a.locator("[data-portal-no-todos]").textContent()) === "Nothing to do right now." && (await a.locator("[data-portal-todo]").count()) === 0);
  ok("TD W1 pass: Home's cases and updates still draw under it", (await a.locator(`[data-portal-cases="cases"]`).count()) === 1 && (await a.getByRole("heading", { level: 2, name: "To do" }).count()) === 1);

  // --------------------------------------------------------------------------------------------------- W2
  const sw = await api(staff, "PUT", `/platform/cases/${caseId}/portal-switch`, { on: true });
  await a.reload();
  await settled(a);
  const firstId = await a.locator("[data-portal-todo]").first().getAttribute("data-portal-todo");
  const dues = await a.locator("[data-todo-due]").evaluateAll((els) => els.map((e) => e.getAttribute("data-todo-due") ?? ""));
  const firstUndated = dues.indexOf("");
  ok("TD W2 pass: switched on, a normal refresh lists the to-dos, soonest due first (the one due in 3 days), undated last",
    sw.status === 200 && firstId === `${caseId}~document:${P1.id}` && dues.length > 0 && (firstUndated === -1 || dues.slice(firstUndated).every((d) => d === "")) && dues.filter(Boolean).every((d, i, xs) => i === 0 || xs[i - 1] <= d), { sw: sw.status, firstId, dues: dues.slice(0, 12) });
  const total = Number(await a.locator("[data-portal-todo-count]").getAttribute("data-portal-todo-count"));
  const shownBefore = await a.locator("[data-portal-todo]").count();
  await a.locator("[data-todo-fold]").click().catch(() => undefined);
  const shownAfter = await a.locator("[data-portal-todo]").count();
  const k = row(a, K1.id);
  const kText = (await k.textContent().catch(() => "")) ?? "";
  ok("TD W2 pass: the child's sent-back to-do shows \"Sent back to you\" and the firm's reason", kText.includes("Sent back to you") && kText.includes(SENT_BACK), kText.slice(0, 200));
  ok("TD W2 fail: a requested to-do shows no reason", (await row(a, P1.id).locator("[data-todo-reason]").count()) === 0);
  ok("TD W2 pass: at most 5 shown at first, the rest behind \"Show all n\"", total > 10 && shownBefore === 5 && shownAfter === total, { total, shownBefore, shownAfter });

  // --------------------------------------------------------------------------------------------------- axe, sizes, screenshots
  for (const w of [375, 1024, 1440]) {
    const p = await tab(A.token, w, w === 1024 ? 1 : 2);
    await p.goto(home); await settled(p);
    const v = await axe(p), side = await sideways(p);
    ok(`TD axe: Home with to-dos at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
    if (w !== 1024) await p.screenshot({ path: join(SHOTS, `cp1-portal-todo-home-${w}.png`), fullPage: w === 1440 });
    await p.context().close();
  }
  await a.goto(home); await settled(a);
  let reached = false;
  for (let i = 0; i < 30 && !reached; i++) { await a.keyboard.press("Tab"); reached = await a.evaluate(() => !!document.activeElement?.closest("[data-portal-todo]")); }
  ok("TD keyboard: the first to-do's link is reached by Tab", reached);

  // --------------------------------------------------------------------------------------------------- W3
  if (!(await row(a, K1.id).count())) await a.locator("[data-todo-fold]").click();
  await row(a, K1.id).locator("[data-todo-title]").click();
  const onCase = await a.waitForURL(new RegExp(`/portal/sample-firm/cases/${caseId}$`), { timeout: 15_000 }).then(() => true, () => false);
  const same = await a.locator(`[data-still-needed-id="document:${K1.id}"]`).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("TD W3 pass: a to-do opens its case's page, where the same item is on \"Still needed\"", onCase && same, { onCase, same, url: a.url() });
  const b = await tab(B.token);
  await b.goto(home); await settled(b);
  ok("TD W3 fail: another client's Home never lists Client A's to-dos", (await b.locator(`[data-portal-todo^="${caseId}~"]`).count()) === 0);
  ok("TD browser: no page error", errs.length === 0, errs.slice(0, 3));
} catch (e) {
  ok(`TD browser: the check ran to its end (crashed: ${(e as Error).message})`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
