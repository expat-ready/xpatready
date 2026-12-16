// CP1-STILLNEEDED (R1.101, CR-651) in a browser: the portal's case view draws "Still needed" from the same read as the family
// link, on an isolated copy (its own database and port, never :4400), each case with a pass and a fail:
//   B1  Client A, signed in, opens their case: "Still needed" lists the family's open documents under each person, the child's
//       sent-back one with the firm's reason; a part with many answers to give opens its questions; no item is a link (no
//       door from the portal yet: no dead link).
//   B2  the client completes one on the family link (an upload as the client login): on the portal it is gone at the next
//       read (the page's own refresh on focus), the others stay; the family link's read agrees.
//   B3  a line the case officer completed reads "Received by your case officer on <date> ✓".
//   B4  the spouse marked private: the page shows only "Sample Spouse CP1: n still needed", none of their items.
//   B5  another client's session on this case's address draws "We can't find that case" and no list.
//   B6  the empty line, as the server answers it ("Nothing needed from you right now."), drawn with no list (the server's
//       answer for a case with nothing open is the check's P6; here the page's drawing of it, from a routed answer).
//   axe-core WCAG 2.2 A/AA on the case page at 375, 1024 and 1440 px, no sideways scroll; the list reached by keyboard.
// Screenshots (deviceScaleFactor 1, git-ignored) in studio/var/cp1sn-shots/. Sample people and files; US$0, live AI off.
// Run from prototype/:
//   zsh studio/tools/isolated.sh cp1snb 4472 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_stillneeded_browser.ts 4472 xr_studio_cp1snb
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { CLIENT, cp1Family, OFFICER, SENT_BACK } from "./runtime/cp1-family.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4472), DBNAME = process.argv[3] ?? "xr_studio_cp1snb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "var", "cp1sn-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
type SN = { items: { id: string }[]; private_counts: { words: string }[] };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "web");
  const { caseId, S, P1, P2, K1, A, B, call, lineNow, upload } = F;
  const BASE = `http://localhost:${PORT}`, page = `${BASE}/portal/sample-firm/cases/${caseId}`;
  ok("CP1 browser setup: the Sample family, Client A's and Client B's portal", !!caseId && !!A.token && !!B.token && !!K1, [A.detail, B.detail]);
  const tab = async (token: string, width = 1440) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const list = (p: Page) => p.locator("[data-still-needed]");
  const item = (p: Page, lineId: string) => p.locator(`[data-still-needed-id="document:${lineId}"]`);
  const ready = (p: Page) => list(p).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

  // --------------------------------------------------------------------------------------------------- B1
  const a = await tab(A.token);
  await a.goto(page);
  const drawn = await ready(a);
  const p1 = (await item(a, P1.id).count()) === 1, kItem = item(a, K1.id);
  const note = (await kItem.locator("[data-still-needed-note]").textContent().catch(() => "")) ?? "";
  const childGroup = await a.locator(`[data-still-needed-person="Sample Child CP1"] [data-still-needed-id="document:${K1.id}"]`).count();
  ok("CP1 B1 pass: \"Still needed\" lists the family's open documents under each person; the child's sent-back one shows the firm's reason",
    drawn && p1 && childGroup === 1 && note.includes(SENT_BACK) && (await a.getByRole("heading", { level: 2, name: /^Still needed/ }).count()) === 1, { drawn, p1, childGroup, note });
  const parts = a.locator("[data-still-needed-questions]").first();
  let opened = false;
  if (await parts.count()) { await parts.locator("summary").click(); opened = await parts.locator("li").first().isVisible(); }
  ok("CP1 B1 pass: a part with several answers to give opens its questions", opened);
  ok("CP1 B1 fail: no item is a link from the portal (no door yet: no dead link)", (await list(a).locator("a").count()) === 0);
  for (const w of [375, 1024, 1440]) {
    await a.setViewportSize({ width: w, height: 900 });
    const v = await axe(a), side = await sideways(a);
    ok(`CP1 axe: the case page with Still needed at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
    await a.screenshot({ path: join(SHOTS, `cp1sn-portal-${w}.png`), fullPage: true });
  }
  await a.setViewportSize({ width: 1440, height: 900 });
  // Keyboard: Tab from the top reaches the first "Show the questions" inside the list.
  await a.keyboard.press("Home");
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) { await a.keyboard.press("Tab"); reached = await a.evaluate(() => !!document.activeElement?.closest("[data-still-needed]")); }
  ok("CP1 keyboard: the list's controls are reached by Tab", reached);

  // --------------------------------------------------------------------------------------------------- B2
  const v1 = (await lineNow(F.P, P1.id))!.version;
  const st = await upload(P1.id, CLIENT, v1);
  // The page's own refresh: a focus returns to the window (React Query's refetchOnWindowFocus), no reload.
  await a.evaluate(() => { window.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
  const gone = await item(a, P1.id).waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  const fam = (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT)).body as SN;
  ok("CP1 B2 pass: completed on the family link, the item is gone from the portal at its next read, without a reload; the family link agrees",
    st < 300 && gone && !fam.items.some((i) => i.id === `document:${P1.id}`), { st, gone });
  ok("CP1 B2 fail: the other items stay", (await item(a, K1.id).count()) === 1 && (await item(a, P2.id).count()) === 1);

  // --------------------------------------------------------------------------------------------------- B3
  await upload(P2.id, OFFICER, (await lineNow(F.P, P2.id))!.version);
  await a.reload(); await ready(a);
  const rec = (await a.locator("[data-still-needed-received]").allTextContents()).join(" | ");
  ok("CP1 B3 pass: a line the case officer completed reads \"Received by your case officer on <date> ✓\"", /Received by your case officer on \d{1,2} [A-Z][a-z]+ \d{4} ✓/.test(rec) && (await item(a, P2.id).count()) === 0, rec);
  ok("CP1 B3 fail: the line the client completed is not said to be the case officer's", (await a.locator("[data-still-needed-received]").count()) === 1, rec);

  // --------------------------------------------------------------------------------------------------- B4
  const before = await a.locator(`[data-still-needed-person="Sample Spouse CP1"]`).count();
  await call("PUT", `/runtime/cases/${caseId}/people/${S}/private`, { on: true, reason: "Sample: the spouse asked for it" }, OFFICER);
  await a.reload(); await ready(a);
  const count = (await a.locator("[data-still-needed-count]").allTextContents()).join(" | ");
  ok("CP1 B4 pass: the spouse marked private: only \"Sample Spouse CP1: n still needed\", none of their items",
    before === 1 && /^Sample Spouse CP1: \d+ still needed$/.test(count) && (await a.locator(`[data-still-needed-person="Sample Spouse CP1"]`).count()) === 0, { before, count });
  ok("CP1 B4 fail: the child's items stay the family's", (await a.locator(`[data-still-needed-person="Sample Child CP1"]`).count()) === 1);
  await a.screenshot({ path: join(SHOTS, "cp1sn-portal-private-1440.png"), fullPage: true });

  // --------------------------------------------------------------------------------------------------- B5
  const b = await tab(B.token);
  await b.goto(page);
  const nf = await b.locator('[data-portal-state="not-found"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("CP1 B5 fail: another client's session on this case's address draws \"We can't find that case\" and no list", nf && (await list(b).count()) === 0, { nf });

  // --------------------------------------------------------------------------------------------------- B6
  const e = await tab(A.token);
  await e.route(`**/api/portal/cases/${caseId}/still-needed`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ scope: "family", items: [], private_counts: [], received_by_staff: [], empty_words: "Nothing needed from you right now." }) }));
  await e.goto(page); await ready(e);
  ok("CP1 B6 pass: the server's empty answer draws \"Nothing needed from you right now.\" and no list", (await e.locator("[data-still-needed-empty]").textContent()) === "Nothing needed from you right now." && (await e.locator("[data-still-needed-item]").count()) === 0);
  ok("CP1 B6 fail: a case with items open draws no empty line", (await a.locator("[data-still-needed-empty]").count()) === 0);
} catch (e) {
  ok(`CP1 browser: the check ran to its end (crashed: ${(e as Error).message})`, false);
}
ok("CP1 browser: no page error", errs.length === 0, errs);
await browser.close();
process.exit(summary() ? 1 : 0);
