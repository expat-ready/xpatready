// CP1-PORTAL-Q (R1.62; CP-1-45, CP-1-103; CP1-D9; QD-21 A7) in a browser: a signed-in client's "To answer" to-do on the
// portal's Home opens the case's family-link questionnaire at the same part the family link opens, through the portal's own
// door, on an isolated copy (its own database and port, never :4400), each case with a pass and a fail, on CP1-STILLNEEDED's
// Sample family:
//   B1  Home: a "To answer" to-do links to its case's questions; a document to-do still links to the case's page.
//   B2  the to-do opens the wizard at `?part=N`, the same N the family link's Still needed "Open" gives for that item, and the
//       part's heading is the to-do's title; the page calls only /api/portal/* (never /api/runtime/*, never x-actor).
//   B3  an answer saved there with "Save and continue" leaves the case's Still needed read (the portal's case page).
//   B4  a private adult (QD-21 A7): the overview shows only their progress, none of their parts, and no "Send to" button.
//   B5  another client's session, a case switched off, and a closed case: "We can't find that case" (the one 404).
//   No email: no new outbox row, person_link or demo message from the portal's steps.
//   axe-core WCAG 2.2 A/AA on the overview and the part at 375 and 1440 px, no sideways scroll; no page error.
// Screenshots at 375 and 1440 (deviceScaleFactor 2) in product/screens/CP1-PORTAL-Q/screenshots/. Sample people only;
// US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1qb 4437 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_q_browser.ts 4437 xr_studio_cp1qb
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import type { PortalTodo } from "../contracts/portal-todos.ts";
import { recorder } from "./runtime/api.ts";
import { CLIENT, cp1Family, OFFICER, REP } from "./runtime/cp1-family.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4437), DBNAME = process.argv[3] ?? "xr_studio_cp1qb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "CP1-PORTAL-Q", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const day = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [], offPlane: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "qweb");
  const { caseId, S, A, B, api, call, sql } = F;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  ok("Q browser setup: the Sample family, Client A's and Client B's portal", !!caseId && !!A.token && !!B.token, [A.detail, B.detail]);
  const staff = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  const sw = (on: boolean) => api(staff, "PUT", `/platform/cases/${caseId}/portal-switch`, { on });
  const counts = () => [sql(`select count(*) from person_link where case_id = '${caseId}'`), sql(`select count(*) from demo_message`), sql(`select count(*) from msg_outbox`), sql(`select count(*) from msg_email`)].join(",");
  const portalTab = async (token: string, width = 1440, scale = 1) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && (!/^\/api\/(portal|public)\//.test(u.pathname) || r.headers()["x-actor"])) offPlane.push(`${r.method()} ${u.pathname}`); });
    return p;
  };
  const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const notFound = (p: Page) => p.locator(`[data-portal-state="not-found"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);

  await sw(true);
  const before = counts();
  const todos = ((await api(A.token, "GET", "/portal/todos")).body as unknown as { todos: PortalTodo[] }).todos;
  // B3 saves one answer and expects the wizard to move on, so the to-do is one whose item asks one question: a part with
  // more left keeps the client on it with the summary (QA-36). Which to-do comes first follows the questionnaire's order
  // (QA-439 put the principal's Personal details, four questions, first), so it is chosen by its question count, not place;
  // a list's item ("Entries in …") is one line too, but has no one field to answer, so it is left out.
  const items = ((await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).body as { items?: { id: string; questions: string[] }[] } | null)?.items ?? [];
  const oneQ = new Set(items.filter((i) => i.questions.length === 1 && !/^Entries in /.test(i.questions[0])).map((i) => i.id));
  const asked = todos.filter((x) => x.status === "to_answer" && x.caseId === caseId);
  const t = asked.find((x) => oneQ.has(x.id.slice(x.id.indexOf("~") + 1)))!, docTodo = todos.find((x) => x.kind === "document")!;
  const itemId = t.id.slice(t.id.indexOf("~") + 1);

  // --------------------------------------------------------------------------------------------------- B1
  const a = await portalTab(A.token);
  await a.goto(home); await settled(a);
  if (!(await a.locator(`[data-portal-todo="${t.id}"]`).count())) await a.locator("[data-todo-fold]").click();
  const link = a.locator(`[data-portal-todo="${t.id}"] [data-todo-title]`), docLink = a.locator(`[data-portal-todo="${docTodo.id}"] [data-todo-title]`);
  const href = await link.getAttribute("href"), docHref = await docLink.getAttribute("href").catch(() => null);
  ok("B1 pass: a \"To answer\" to-do links to its case's questions, at that to-do", href === `/portal/sample-firm/cases/${caseId}/questions?todo=${encodeURIComponent(t.id)}` && (await link.getAttribute("data-todo-door")) === "questions", href);
  ok("B1 fail: a document to-do still links to its case's page", docHref === `/portal/sample-firm/cases/${caseId}`, docHref);

  // --------------------------------------------------------------------------------------------------- B2
  // The family link's own place for the same item: its Still needed list's "Open" link (the client login, user-P).
  const famCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await famCtx.addInitScript((who) => localStorage.setItem("xr-actor", who), CLIENT);
  const fam = await famCtx.newPage();
  await fam.goto(`${BASE}/cases/${caseId}/questionnaire`);
  const famOpen = fam.locator(`[data-still-needed-id="${itemId}"] [data-still-needed-open]`);
  await famOpen.waitFor({ timeout: 30_000 }).catch(() => undefined);
  const famPart = new URLSearchParams((await famOpen.getAttribute("href").catch(() => null))?.split("?")[1] ?? "").get("part");
  await famCtx.close();
  await link.click();
  const landed = await a.waitForURL(/\/questions\?part=\d+$/, { timeout: 20_000 }).then(() => true, () => false);
  const portalPart = new URL(a.url()).searchParams.get("part");
  const heading = (await a.locator("h1").first().textContent({ timeout: 10_000 }).catch(() => "")) ?? "";
  // The item's part title (`answer:<person>|<part title>`); a one-question to-do's title is "<part title>: <question>".
  const partTitle = itemId.slice(itemId.indexOf("|") + 1);
  ok("B2 pass: the to-do opens the wizard at the same part the family link opens for that item, headed with its part's title",
    landed && !!famPart && portalPart === famPart && heading.trim() === partTitle && t.title.startsWith(partTitle), { landed, famPart, portalPart, heading, partTitle, title: t.title, url: a.url() });
  for (const w of [375, 1440]) {
    const p = await portalTab(A.token, w, 2);
    await p.goto(a.url()); await p.locator("h1").first().waitFor({ timeout: 20_000 });
    const v = await axe(p), side = await sideways(p);
    ok(`Q axe: the to-do's part at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
    await p.screenshot({ path: join(SHOTS, `cp1-portal-q-part-${w}.png`), fullPage: w === 1440 });
    await p.context().close();
  }

  // --------------------------------------------------------------------------------------------------- B3
  const neededQs = async () => { const r = await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`); return ((r.body as { items?: { id: string; questions: string[] }[] } | null)?.items ?? []).find((i) => i.id === itemId)?.questions.length ?? 0; };
  const n0 = await neededQs();
  const no = a.getByRole("radio", { name: "No", exact: true }).first();
  if (await no.count()) await no.check(); else await a.locator("main input[type=text], main textarea").first().fill("Sample answer from the portal");
  await a.getByRole("button", { name: "Save and continue" }).click();
  const moved = await a.waitForURL((u) => u.searchParams.get("part") !== portalPart, { timeout: 20_000 }).then(() => true, () => false);
  const n1 = await neededQs();
  ok("B3 pass: an answer saved with \"Save and continue\" leaves the case's Still needed read, and the wizard moves on", moved && n0 > 0 && n1 < n0, { moved, n0, n1, url: a.url() });
  await a.goto(`${home}/cases/${caseId}`);
  const page = await a.locator(`[data-still-needed]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const left = n1 === 0 ? (await a.locator(`[data-still-needed-id="${itemId}"]`).count()) === 0 : true;
  ok("B3 pass: the case's page reads the same (no stale item)", page && left, { page, left, n1 });

  // --------------------------------------------------------------------------------------------------- B4
  const tick = await call("PUT", `/runtime/cases/${caseId}/people/${S}/private`, { on: true, reason: "Sample: the spouse asked for it" }, OFFICER);
  await a.goto(`${home}/cases/${caseId}/questions`);
  await a.locator("h1").first().waitFor({ timeout: 20_000 });
  const privOn = await a.locator("[data-private-progress]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const spouseParts = await a.locator(`section[aria-labelledby="p-${S}"] ul button`).count();
  const sendTo = await a.getByRole("button", { name: /^Send to/ }).count();
  ok("B4 pass: the spouse private: the overview shows only their progress, none of their parts", tick.status < 300 && privOn && spouseParts === 0, { tick: tick.status, privOn, spouseParts });
  ok("B4 fail: no \"Send to\" button and no link from the portal (links are sent from the family link only)", sendTo === 0, sendTo);
  for (const w of [375, 1440]) {
    const p = await portalTab(A.token, w, 2);
    await p.goto(`${home}/cases/${caseId}/questions`); await p.locator("h1").first().waitFor({ timeout: 20_000 }); await p.locator("[data-private-progress]").first().waitFor({ timeout: 20_000 });
    const v = await axe(p), side = await sideways(p);
    ok(`Q axe: the overview at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
    await p.screenshot({ path: join(SHOTS, `cp1-portal-q-overview-${w}.png`), fullPage: w === 1440 });
    await p.context().close();
  }

  // --------------------------------------------------------------------------------------------------- B5
  const b = await portalTab(B.token);
  await b.goto(`${home}/cases/${caseId}/questions?todo=${encodeURIComponent(t.id)}`);
  ok("B5 fail: another client's session: \"We can't find that case\"", await notFound(b));
  await sw(false);
  await a.goto(`${home}/cases/${caseId}/questions`);
  ok("B5 fail: the case switched off: \"We can't find that case\"", await notFound(a));
  await sw(true);
  const wd = await api(staff, "POST", `/runtime/cases/${caseId}/withdraw`, { reason: "Sample: the client withdrew", withdrawnOn: day(0) });
  await a.goto(`${home}/cases/${caseId}/questions`);
  ok("B5 fail: the case closed (withdrawn), its portal on: \"We can't find that case\"", wd.status === 200 && await notFound(a), wd.status);

  ok("Q browser: the portal's steps sent no email and made no link (person_link, demo message, outbox, email)", counts() === before, { before, after: counts() });
  ok("Q browser: the portal pages called only /api/portal/* and /api/public/*, never with x-actor", offPlane.length === 0, offPlane.slice(0, 5));
  ok("Q browser: no page error", errs.length === 0, errs.slice(0, 3));
} catch (e) {
  ok(`Q browser: the check ran to its end (crashed: ${(e as Error).message})`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
