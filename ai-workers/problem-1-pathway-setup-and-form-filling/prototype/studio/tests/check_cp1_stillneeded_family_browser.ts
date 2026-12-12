// CP1-STILLNEEDED part 2 (R1.101): the family's Still needed list on the client's questionnaire page (cases.tsx ClientPage,
// /cases/:id/questionnaire), the same read as the portal (GET /api/runtime/cases/:id/still-needed). Cases, each a pass and a fail:
//   F1 the client sees the family's list (folded when long) with the child's sent-back note; the case officer on the same page does not.
//   F1 also (review round 1, #6434): the page's title comes before the list, which sits in the questionnaire's column.
//   F2 an answer item opens its part of the questionnaire (the client's view has parts, not tabs), at the top of the screen with the list gone;
//      every answer item opens a part of its own (a father's is not his mother's); a document item has no link, it names the secure link.
//   F4 (#6434 merge batch fix) on a part a save's refresh never reads still-needed: the list is not mounted there, so a saving
//      control is not held busy (disabled) by it and its replacement can take the focus (check_runtime_r1c review M2).
//   F3 a file sent on the secure link (another tab) leaves the list when the page is shown again, with no reload; an untouched one stays.
//   (A private adult as a count: the same read and component, proven in part 1, check_cp1_stillneeded*.ts R4/B3.)
//   axe WCAG 2.2 A/AA and no sideways scroll at 375, 1024 and 1440 px; no page error. Sample people; US$0, live AI off.
// Run from prototype/:
//   zsh studio/tools/isolated.sh cp1snf 4473 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_stillneeded_family_browser.ts 4473 xr_studio_cp1snf
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { CLIENT, cp1Family, OFFICER, SENT_BACK } from "./runtime/cp1-family.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4473), DBNAME = process.argv[3] ?? "xr_studio_cp1snf";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "fam");
  const { caseId, P, K, P1, P2, K1, lineNow, upload } = F;
  const BASE = `http://localhost:${PORT}`, url = `${BASE}/cases/${caseId}/questionnaire`;
  const as = async (actor: string, width = 1440) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), actor);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const list = (p: Page) => p.locator("[data-still-needed]");
  const open = async (p: Page) => { const drawn = await list(p).waitFor({ state: "attached", timeout: 30_000 }).then(() => true, () => false); const fold = p.locator("[data-still-needed-fold]"); if (await fold.count() && !(await fold.evaluate((d) => (d as HTMLDetailsElement).open))) await fold.locator("summary").first().click(); return drawn; };
  const item = (p: Page, id: string) => p.locator(`[data-still-needed-id="${id}"]`);

  // F1
  const c = await as(CLIENT); await c.goto(url);
  const drawn = await open(c), folded = await c.locator("[data-still-needed-fold]").count();
  const note = (await item(c, `document:${K1.id}`).locator("[data-still-needed-note]").textContent().catch(() => "")) ?? "";
  ok("CP1 F1 pass: the client's questionnaire page shows the family's Still needed list (folded when long), the child's sent-back document with the firm's reason",
    drawn && (await item(c, `document:${P1.id}`).count()) === 1 && note.includes(SENT_BACK) && (await c.getByRole("heading", { level: 1, name: "Client questionnaire" }).count()) === 1, { drawn, folded, note });
  const order = await c.evaluate(() => { const h1 = document.querySelector("h1"), l = document.querySelector("[data-still-needed-fold], [data-still-needed]"); return { first: document.querySelector("h1, h2, h3")?.tagName ?? "", after: !!h1 && !!l && !!(h1.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING), width: Math.round(l?.getBoundingClientRect().width ?? 0) }; });
  ok("CP1 F1 pass: the page's title comes first and the list follows it in the questionnaire's column (at most 640 px wide at 1440)", order.first === "H1" && order.after && order.width > 0 && order.width <= 640, order);
  const o = await as(OFFICER); await o.goto(url); await o.getByText("This is the Client questionnaire").waitFor({ timeout: 30_000 }).catch(() => {});
  ok("CP1 F1 fail: the case officer on the same address sees the hand-off notice and no list", (await list(o).count()) === 0 && (await o.getByText("This is the Client questionnaire").count()) === 1);
  await o.context().close();

  // F2
  const doc = item(c, `document:${P1.id}`);
  ok("CP1 F2 fail: a document item has no link on this page; it says it is uploaded on the secure link",
    (await doc.locator("a").count()) === 0 && (await doc.locator("[data-still-needed-upload]").count()) === 1);
  const answer = c.locator(`[data-still-needed-item="answer"] [data-still-needed-open="${K}"]`).first();
  const hasAnswer = (await answer.count()) === 1;
  const itemText = hasAnswer ? ((await c.locator(`[data-still-needed-item="answer"]`).filter({ has: c.locator(`[data-still-needed-open="${K}"]`) }).first().textContent()) ?? "") : "";
  if (hasAnswer) await answer.click();
  const h1 = c.getByRole("heading", { level: 1 }).filter({ hasNotText: "Client questionnaire" });
  const title = await h1.first().waitFor({ timeout: 15_000 }).then(() => h1.first().textContent(), () => null);
  const part = new URL(c.url()).searchParams.get("part");
  const top = await h1.first().boundingBox().catch(() => null), listOnPart = await list(c).count();
  ok("CP1 F2 pass: an answer item's link opens its part of the questionnaire (the part's title is the item's)", hasAnswer && !!part && !!title && itemText.includes(title) && !!top && top.y >= 0 && top.y < 900 && listOnPart === 0, { hasAnswer, part, title, top: top?.y, listOnPart, itemText: itemText.slice(0, 120) });

  // F4 (#6434's merge batch, check_runtime_r1c "review M2"): on a part the list is not mounted, so a save's refresh reads the
  // questionnaire and never still-needed (mounted, the save's control stayed busy, so disabled, until still-needed answered,
  // and the control that replaces it could not take the focus).
  const reads = { questionnaire: 0, stillNeeded: 0 };
  const onRead = (r: { method(): string; url(): string }) => { if (r.method() !== "GET") return; const path = new URL(r.url()).pathname; if (path.endsWith(`/${caseId}/questionnaire`)) reads.questionnaire++; if (path.endsWith(`/${caseId}/still-needed`)) reads.stillNeeded++; };
  c.on("request", onRead);
  const refreshed = c.waitForResponse((r) => r.request().method() === "GET" && new URL(r.url()).pathname.endsWith(`/${caseId}/questionnaire`), { timeout: 15_000 }).then(() => true, () => false);
  await c.getByRole("button", { name: "Save and continue" }).click();
  const didRefresh = await refreshed; await c.waitForTimeout(1_500); c.off("request", onRead);
  ok("CP1 F4 fail-guard: on a part, a save's refresh reads the questionnaire but not the Still needed list (not mounted there)", didRefresh && reads.questionnaire > 0 && reads.stillNeeded === 0, { didRefresh, ...reads });

  // F2, every item: back on the overview, each answer item opens a part of its own, and the father's opens the father's part
  await c.goto(url); await open(c);
  const hrefs = await c.locator("[data-still-needed-open]").evaluateAll((els) => els.map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get("part")));
  ok("CP1 F2 fail: no two answer items open the same part (a mother's and a father's part share a section)", hrefs.length > 1 && new Set(hrefs).size === hrefs.length, { n: hrefs.length, distinct: new Set(hrefs).size });
  const father = c.locator(`[data-still-needed-item="answer"]`).filter({ hasText: /['’]s father/ }).first();
  const fatherText = (await father.count()) ? ((await father.locator("span").first().textContent()) ?? "") : "";
  if (fatherText) await father.locator("[data-still-needed-open]").click();
  const fTitle = fatherText ? await h1.first().waitFor({ timeout: 15_000 }).then(() => h1.first().textContent(), () => null) : null;
  ok("CP1 F2 pass: a father's item opens the father's part", !!fatherText && !!fTitle && /['’]s father/.test(fTitle) && fatherText.includes(fTitle), { fatherText, fTitle });
  await c.goto(url); await open(c);

  // F3
  const v = (await lineNow(P, P1.id))!.version, sent = await upload(P1.id, CLIENT, v);
  await c.waitForTimeout(2_500); // the read stays fresh for 2 s (web/src/lib/api.ts staleTime); a person comes back from the other tab later than that
  await c.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true }))); // as a browser does on return (React Query 5 listens on window)
  const gone = await item(c, `document:${P1.id}`).waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  ok("CP1 F3 pass: a file sent on the secure link leaves the list when the page is shown again, without a reload", gone && (await list(c).count()) === 1, { sent });
  ok("CP1 F3 fail: a document not sent stays", (await item(c, `document:${P2.id}`).count()) === 1);

  await c.context().close();

  // axe and widths
  for (const w of [375, 1024, 1440]) {
    const p = await as(CLIENT, w); await p.goto(url); await open(p); await p.waitForTimeout(300);
    const v2 = (await new AxeBuilder({ page: p }).include("[data-still-needed]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((x) => `${x.id}: ${x.nodes[0]?.target}`);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(`CP1 F5 ${w} px: the list has no axe violation and no sideways scroll`, v2.length === 0 && !wide, { v2, wide });
    await p.context().close();
  }
  ok("CP1 family browser: no page error", errs.length === 0, errs);
} catch (e) {
  ok("CP1 family browser: the check ran to its end", false, String(e));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
