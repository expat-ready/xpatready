// PF-4ps (b3) (R1.62; concept screens/R1.62/concept.md §4 "Home" and "Case page", §6, BR-1, BR-7, BR-8): the client's Home and
// Case page walked in a browser on an isolated copy (its own database and port, never :4400), each rule with a pass and a fail:
//   BR-1 own only: Client A's 12 cases (open first, the closed one under "Closed cases") and each card opens its Case page;
//        Client B's case id, another firm's, a random UUID and "abc" draw the identical "We can't find that case" page (same
//        heading, words and tab title), the API answered 404 for each, and Client B's case number is in no answer and on no page;
//   BR-7 last update: before any update "No updates from <firm> yet." and no date line; a delivered update is first and moves
//        "Last update" to its firm-zone day; a refused (suppressed) update and a sign-in do not move it; an update at 23:30 firm
//        time shows the firm's day, never the UTC day; the Case page lists only that case's updates;
//   BR-8 the firm's colour and name drawn on Home (from /me);
//   12 cases and 20 updates (one of 2,000 characters, folded after 6 lines with "Show all") at 375 px without sideways scroll;
//   keyboard from the heading to the first case and Enter opens it; Back to "Your cases"; axe-core WCAG 2.2 A/AA on Home
//   (normal, empty, error), Case and Not found at 375, 1024 and 1440 px.
// Clients A, B and D (no case) of sample-firm and Client C of sample-solo are Sample principals made by SQL (PF-4pw's fixture
// pattern, as check_pf4ps_portal_browser.ts); the Owner invites through the staff API, the link is read from the demo platform
// inbox and set up through the portal's own door; "Tell the client" is FO-14's staff API (the staff box is not in this row).
// US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in product/screens/R1.62/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf4psb3 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4ps_portal_home_browser.ts 4471 xr_studio_pf4psb3
// (run-suites.sh reads that line; by hand, stop the copy afterwards: zsh studio/tools/isolated.sh pf4psb3 4471 stop)
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_pf4psb3"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "R1.62", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(BIN ? join(BIN, "psql") : "psql", [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b, text };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------------------------------------ fixture (Sample)
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`), W = sql(`select id from workspace where key = 'demo'`);
const run = randomUUID().slice(0, 8), CMB = randomUUID(), CMB_LONG = randomUUID(), SUBJ = randomUUID(), PARTY = randomUUID();
const LONG_TITLE = `Sample ${"long program name ".repeat(7)}`.slice(0, 120);
const people = ["A", "B", "D"].map((n) => ({ id: randomUUID(), n, email: `client.${n.toLowerCase()}.${run}@example.test`, client: randomUUID() }));
const [PA, PB, PD] = people, PC = { id: randomUUID(), client: randomUUID() };
let seq = Math.floor(Math.random() * 40000) * 2 + 10000;
const num = () => `C-2026-${String(++seq).padStart(5, "0")}`;
type Seeded = { id: string; number: string };
const aCases: Seeded[] = Array.from({ length: 12 }, () => ({ id: randomUUID(), number: num() }));
const bCase: Seeded = { id: randomUUID(), number: num() }, cCase: Seeded = { id: randomUUID(), number: num() }, dCase: Seeded = { id: randomUUID(), number: num() };
const caseRow = (c: Seeded, client: string, firm: string, firmKey: string, i: number, closed = false, cmb = CMB) => `('${c.id}', '${W}', '${cmb}', 'user-P', 'seed:pf4ps', '${c.number}', '${client}', '${firmKey}', '${firm}', now() - interval '${i} hours', '${closed ? "CLOSED" : "OPEN"}', ${closed ? "now(), 'Sample: finished', 'COMPLETED'" : "null, null, null"})`;
sql(`set session_replication_role = replica;
  insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing;
  insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ${people.map((p) => `('${p.id}', '${FA}', 'Client', '${p.n} (Sample)', '${p.email}', 'seed:pf4ps', now())`).join(", ")},
    ('${PC.id}', '${FB}', 'Client', 'C (Sample)', 'client.c.${run}@example.test', 'seed:pf4ps', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'pf4psb3-${run}', 'Sample work permit', '[]', 'seed:pf4ps'),
    ('${CMB_LONG}', '${W}', '${randomUUID()}', 'pf4psb3-long-${run}', '${LONG_TITLE}', '[]', 'seed:pf4ps');
  insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values
    ${people.map((p, i) => `('${p.client}', '${W}', 'sample-firm', '${FA}', ${800000 + Math.floor(Math.random() * 90000) * 3 + i}, 'Client', 'PERSON', '${p.id}', 'seed:pf4ps')`).join(", ")},
    ('${PC.client}', '${W}', 'sample-solo', '${FB}', ${800000 + Math.floor(Math.random() * 90000)}, 'Client', 'PERSON', '${PC.id}', 'seed:pf4ps');
  insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status, closed_at, closed_reason, close_outcome) values
    ${aCases.map((c, i) => caseRow(c, PA.client, FA, "sample-firm", i, i === 11, i === 1 ? CMB_LONG : CMB)).join(",\n    ")},
    ${caseRow(bCase, PB.client, FA, "sample-firm", 0)}, ${caseRow(cCase, PC.client, FB, "sample-solo", 0)}, ${caseRow(dCase, PD.client, FA, "sample-firm", 0)};
  insert into party (id, workspace_id, firm_id) values ('${PARTY}', '${W}', '${FA}');
  insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('${SUBJ}', '${W}', '${PARTY}', 'APPLICATION', 'Sample application', '${FA}');
  insert into case_stage (id, workspace_id, case_id, firm_key, firm_id, ord, stage_key, staff_name, client_name, combination_id, state, application_subject_id, started_from) values
    ('${randomUUID()}', '${W}', '${aCases[0].id}', 'sample-firm', '${FA}', 1, 'pf4psb3', 'Biometrics (staff)', 'Biometrics', '${CMB}', 'CURRENT', '${SUBJ}', 'BEGIN');
  insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing;
  set session_replication_role = origin;`);
const staffToken = async (actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string;
const TR = await staffToken("user-R");
const linkOf = async (email: string) => {
  for (let i = 0; i < 60; i++) {
    const m = (await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body?.messages?.[0];
    const t = /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{20,})/.exec(String(m?.body ?? ""))?.[1];
    if (t) return t;
    await wait(250);
  }
  return "";
};
const PW = "a sample twelve";
/** Invite (staff API), read the link from the demo inbox, set the password through the portal's door: the client's token. */
const activate = async (p: { id: string; email: string }) => {
  const inv = await api(TR, "POST", `/platform/clients/${p.id}/portal/invite`, {});
  const t = await linkOf(p.email);
  const a = await api(null, "POST", `/portal/invitations/sample-firm/${t}/activate`, { password: PW });
  return { ok: inv.status === 200 && a.status === 200, token: a.body?.token as string, detail: [inv.status, a.status, a.text.slice(0, 200)] };
};
const COLOUR = "#1f5e7a", RGB = "rgb(31, 94, 122)";
const brand = await api(TR, "PUT", "/platform/branding", { colour: COLOUR });
const [aA, aB, aD] = [await activate(PA), await activate(PB), await activate(PD)];
// Client D's only case moves to Client B's record once D is set up (an invitation needs a case: NOT_PRINCIPAL), so D is a
// signed-in client with no case: Home's empty state.
sql(`set session_replication_role = replica; update runtime_case set client_id = '${PB.client}' where id = '${dCase.id}'; set session_replication_role = origin;`);
const FIRM = sql(`select operating_name from platform_firm where id = '${FA}'`);
ok("PF-4ps b3 setup: Clients A (12 cases, one closed, one with a current stage), B (1 case) and D (none, once set up) of sample-firm and C of sample-solo; A, B and D set up their portal",
  !!TR && brand.status === 200 && aA.ok && aB.ok && aD.ok && !!FIRM, { brand: brand.status, a: aA.detail, b: aB.detail, d: aD.detail });
let kn = 0;
const tell = (p: string, text: string, caseId?: string) => api(TR, "POST", `/front-office/people/${p}/updates`, { text, ...(caseId ? { caseId } : {}) }, { "idempotency-key": `pf4psb3-${run}-${++kn}` });
const streamOf = (t: string) => api(t, "GET", "/portal/stream");
/** Waits until Client A's stream holds `n` updates (the outbox marks a send delivered a moment later). */
const delivered = async (n: number) => { for (let i = 0; i < 480; i++) { const s = await streamOf(aA.token); if (s.body?.updates?.length >= n) return s; await wait(250); } return streamOf(aA.token); };

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
/** A tab already signed in as a client (the portal's own key; the sign-in page itself is (b2)'s, proved in its check). */
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `pf4ps-b3-${name}.png`), fullPage: true });
const heading = (p: Page, name: string, ms = 15_000) => p.getByRole("heading", { level: 1, name }).waitFor({ timeout: ms }).then(() => true, () => false);
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const sizes = async (p: Page, what: string, name: string) => {
  for (const w of [375, 1024, 1440]) { await p.setViewportSize({ width: w, height: 900 }); const v = await axe(p); ok(`PF-4ps b3 axe: ${what} at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !(await sideways(p)), v); await shot(p, `${name}-${w}`); }
  await p.setViewportSize({ width: 1440, height: 900 });
};
const home = `${BASE}/portal/sample-firm`;
const settledHome = (p: Page) => p.waitForFunction(() => { const c = document.querySelector("[data-portal-cases]")?.getAttribute("data-portal-cases"), s = document.querySelector("[data-portal-stream]")?.getAttribute("data-portal-stream"); return !!c && c !== "loading" && !!s && s !== "loading"; }, undefined, { timeout: 20_000 }).then(() => true, () => false);
/** Every /api/portal answer's body this tab received, to prove a number was never sent. */
const bodies = (p: Page) => { const seen: string[] = []; p.on("response", async (r) => { if (new URL(r.url()).pathname.startsWith("/api/portal/")) seen.push(await r.text().catch(() => "")); }); return seen; };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());   // the Sample firms' zone (b1's check)
const words = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`; };

try {
  // BR-7 empty, BR-8: Home before any update
  const a = await tab(aA.token), seenA = bodies(a);
  await a.goto(home);
  ok("PF-4ps b3 Home: Client A's Home greets them by name (h1) under the firm's frame", await heading(a, "Welcome, Client A (Sample)") && await settledHome(a));
  await a.locator('[data-brand-state="brand"], [data-brand-state="none"]').first().waitFor({ timeout: 15_000 });
  ok("PF-4ps b3 BR-8 pass: Home draws the firm's colour on the header's rule and its name", await a.locator("header").evaluate((h) => getComputedStyle(h).borderBottomColor) === RGB && (await a.locator("[data-firm-name]").textContent()) === FIRM);
  ok("PF-4ps b3 BR-7 fail: before any update Home says \"No updates from <firm> yet.\" and shows no \"Last update\" line",
    (await a.locator("[data-portal-no-updates]").textContent()) === `No updates from ${FIRM} yet.` && (await a.locator("[data-portal-last-update]").count()) === 0);

  // BR-1 pass: own cases, open first, closed under "Closed cases"
  const cards = await a.locator("[data-portal-case]").evaluateAll((els) => els.map((e) => e.getAttribute("data-portal-case")));
  const closedCards = await a.locator("[data-portal-closed-cases] [data-portal-case]").evaluateAll((els) => els.map((e) => e.getAttribute("data-portal-case")));
  ok("PF-4ps b3 BR-1 pass: Home lists Client A's 12 cases, the 11 open first and the closed one under \"Closed cases\"",
    cards.length === 12 && new Set(cards).size === 12 && aCases.every((c) => cards.includes(c.number)) && closedCards.join() === aCases[11].number && cards[11] === aCases[11].number
    && (await a.getByRole("heading", { level: 3, name: "Closed cases" }).count()) === 1, { cards, closedCards });
  const first = a.locator(`[data-portal-case="${aCases[0].number}"]`), plain = a.locator(`[data-portal-case="${aCases[2].number}"]`);
  ok("PF-4ps b3 BR-1 pass: a card shows its title, number, \"Stage: <client name>\" (or \"Stage: not shown yet\") and Open/Closed in words",
    (await first.locator("[data-case-stage]").textContent()) === "Stage: Biometrics" && (await first.locator("[data-case-title]").textContent()) === "Sample work permit" && (await first.locator("[data-case-status]").textContent()) === "Open"
    && (await plain.locator("[data-case-stage]").textContent()) === "Stage: not shown yet" && (await a.locator(`[data-portal-case="${aCases[11].number}"] [data-case-status]`).textContent()) === "Closed");
  ok("PF-4ps b3 BR-1 fail: Client B's case is not on Client A's Home", (await a.locator(`[data-portal-case="${bCase.number}"]`).count()) === 0 && !(await a.locator("main").textContent())?.includes(bCase.number));
  const box = await first.boundingBox();
  ok("PF-4ps b3 UXL-09: a case card is one link at least 44 px high", (await first.evaluate((e) => e.tagName)) === "A" && (box?.height ?? 0) >= 44, box);

  // keyboard: from the heading, Tab reaches the first case, Enter opens it
  await a.locator("h1").focus(); await a.keyboard.press("Tab");
  ok("PF-4ps b3 keyboard: from Home's heading Tab reaches the first case card", await a.evaluate(() => (document.activeElement as HTMLElement).dataset.portalCase) === aCases[0].number);
  await a.keyboard.press("Enter");
  await a.waitForURL(`${home}/cases/${aCases[0].id}`, { timeout: 15_000 });
  ok("PF-4ps b3 BR-1 pass: Enter on the card opens its Case page: title, number, stage, opened day",
    await heading(a, "Sample work permit") && (await a.locator("[data-case-number]").textContent()) === aCases[0].number && (await a.locator("[data-case-stage]").textContent()) === "Biometrics"
    && (await a.locator("[data-case-status]").textContent()) !== "");
  await a.locator("[data-portal-stream]:not([data-portal-stream=loading])").waitFor({ timeout: 15_000 });
  ok("PF-4ps b3 Case: with no update, \"No updates on this case yet.\"", (await a.locator("[data-portal-no-updates]").textContent()) === "No updates on this case yet.");
  await a.locator("[data-portal-back]").click();
  ok("PF-4ps b3 Case: the back link returns to Home", await heading(a, "Welcome, Client A (Sample)") && a.url() === home);

  // BR-1 fail: four wrong ids draw one identical page, each a 404 from the API
  const wrong = [["Client B's case", bCase.id], ["another firm's case", cCase.id], ["a random UUID", randomUUID()], ["abc", "abc"]] as const;
  const drawn: { what: string; h1: string; words: string; title: string; status: number }[] = [];
  for (const [what, id] of wrong) {
    const res = a.waitForResponse((r) => r.url().includes(`/api/portal/cases/${id}`));
    await a.goto(`${home}/cases/${id}`);
    await heading(a, "We can't find that case");
    drawn.push({ what, h1: await a.locator("h1").innerText(), words: await a.locator("main").innerText(), title: await a.title(), status: (await res).status() });
  }
  ok("PF-4ps b3 BR-1 fail: Client B's id, another firm's, a random UUID and \"abc\" each draw \"We can't find that case\" (API 404 each)", drawn.every((d) => d.h1 === "We can't find that case" && d.status === 404), drawn);
  ok("PF-4ps b3 BR-1 fail: the four pages are identical (heading, words, tab title): nothing from the address", drawn.every((d) => d.words === drawn[0].words && d.title === drawn[0].title) && !drawn.some((d) => d.words.includes("abc")), drawn);
  ok("PF-4ps b3 Not found (review b3 N1, WCAG 2.4.2): the tab says \"We can't find that case · <firm>\", as the heading", drawn[0].title === `We can't find that case · ${FIRM}`, drawn[0].title);
  await sizes(a, "Not found", "not-found");
  await a.locator("h1").focus(); await a.keyboard.press("Tab");
  ok("PF-4ps b3 keyboard: Not found: Tab reaches \"Go to your cases\" and Enter goes Home", await a.evaluate(() => (document.activeElement as HTMLElement).dataset.portalGoCases !== undefined) && (await a.keyboard.press("Enter"), await heading(a, "Welcome, Client A (Sample)")));

  // BR-7: a delivered update moves Last update; a refused one and a sign-in do not; the firm-zone day
  const t1 = await tell(PA.id, "Your biometrics letter arrived");
  const s1 = await delivered(1);
  await a.goto(home); await settledHome(a);
  const firstLine = await a.locator("[data-portal-update]").first().locator("[data-update-text]").textContent();
  ok("PF-4ps b3 BR-7 pass: a delivered update is first on Home and \"Last update\" is its firm-zone day (today)",
    t1.status === 201 && firstLine === "Your biometrics letter arrived" && (await a.locator("[data-portal-last-update]").textContent()) === `Last update: ${words(today())}` && s1.body?.updates?.[0]?.date === today(), { t1: t1.body, s1: s1.body, line: firstLine });
  ok("PF-4ps b3 BR-7 pass: a general update reads \"General\" in place of a case number", (await a.locator("[data-portal-update]").first().locator("[data-update-case]").textContent()) === "General");
  // 23:30 firm time is the next day in UTC: the page shows the firm's day
  sql(`set session_replication_role = replica; update fo_client_update set created_at = '2026-03-10 23:30:00 America/Toronto' where id = '${t1.body.id}'; set session_replication_role = origin;`);
  await a.reload(); await settledHome(a);
  ok("PF-4ps b3 BR-7 pass: an update at 23:30 firm time shows the firm's day (10 Mar 2026), never the UTC day (11 Mar 2026)",
    (await a.locator("[data-update-date]").first().textContent()) === "10 Mar 2026" && (await a.locator("[data-portal-last-update]").textContent()) === "Last update: 10 Mar 2026" && !(await a.locator("main").textContent())?.includes("11 Mar 2026"));
  sql(`insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${FA}', 'EMAIL', '${PA.email}', 'HARD_BOUNCE', 'seed:pf4ps')`);
  const refused = await tell(PA.id, "Words that were never sent");
  sql(`alter table msg_suppression disable trigger user; delete from msg_suppression where firm_id = '${FA}' and address = '${PA.email}'; alter table msg_suppression enable trigger user`);
  await api(null, "POST", "/portal/session/sign-in", { firmKey: "sample-firm", email: PA.email, password: PW });   // a sign-in (an activity event); its own token is not used
  await wait(1500); await a.reload(); await settledHome(a);
  ok("PF-4ps b3 BR-7 fail: a refused (suppressed) update and a sign-in do not move \"Last update\" nor show",
    refused.body?.state === "NOT_SENT" && (await a.locator("[data-portal-last-update]").textContent()) === "Last update: 10 Mar 2026" && (await a.locator("[data-portal-update]").count()) === 1
    && !(await a.locator("main").textContent())?.includes("never sent"), refused.body);
  // the sign-in above ended A's earlier sessions? A new sign-in never ends others (PF-4p); the page still reads.
  ok("PF-4ps b3 BR-7: the stream's answer never carries `activity`", !seenA.some((b) => /"activity"/.test(b)));

  // 20 updates (one of 2,000 characters, one on a case) and 12 cases at 375 px
  const LONG = `Sample long update. ${"The firm wrote a long note about the next steps. ".repeat(60)}`.slice(0, 2000);
  const sends = [await tell(PA.id, "Your passport copy was received", aCases[0].id), await tell(PA.id, LONG)];
  for (let i = 0; i < 17; i++) sends.push(await tell(PA.id, `Sample progress note ${i + 1}`));
  await delivered(20);
  await a.reload(); await settledHome(a);
  ok("PF-4ps b3 BR-7: Home shows the 20 delivered updates, newest first", sends.every((s) => s.status === 201) && (await a.locator("[data-portal-update]").count()) === 20 && (await a.locator("[data-update-text]").first().textContent()) === "Sample progress note 17", { sends: sends.map((x) => x.status), shown: await a.locator("[data-portal-update]").count(), first: await a.locator("[data-update-text]").first().textContent() });
  const longItem = a.locator("[data-portal-update]", { hasText: "Sample long update." });
  const folded = await longItem.locator("[data-update-text]").evaluate((e) => e.scrollHeight > e.clientHeight + 1);
  await longItem.locator("[data-update-fold]").click();
  const unfolded = await longItem.locator("[data-update-text]").evaluate((e) => e.scrollHeight <= e.clientHeight + 1);
  ok("PF-4ps b3 long: a 2,000-character update folds after 6 lines; \"Show all\" (aria-expanded) shows it whole", folded && unfolded && (await longItem.locator("[data-update-fold]").getAttribute("aria-expanded")) === "true" && (await a.locator("[data-update-fold]").count()) === 1);
  await a.setViewportSize({ width: 375, height: 900 });
  ok("PF-4ps b3 UXL-10: 12 cases and 20 updates at 375 px: no sideways scroll, and the 120-character title wraps", !(await sideways(a)) && (await a.locator("[data-case-title]", { hasText: LONG_TITLE.trim() }).count()) === 1);
  await sizes(a, "Home (12 cases, 20 updates)", "home");
  ok("PF-4ps b3 BR-1 fail: Client B's case number is in no portal answer Client A's tab received, and on no page", seenA.length > 5 && !seenA.some((b) => b.includes(bCase.number) || b.includes(cCase.number)), seenA.length);

  // Case page: only that case's updates
  await a.goto(`${home}/cases/${aCases[0].id}`); await heading(a, "Sample work permit");
  await a.locator("[data-portal-stream=updates]").waitFor({ timeout: 15_000 });
  ok("PF-4ps b3 Case pass: \"Updates on this case\" lists that case's update only (no general one)",
    (await a.locator("[data-portal-update]").count()) === 1 && (await a.locator("[data-update-text]").textContent()) === "Your passport copy was received" && (await a.locator("[data-update-case]").count()) === 0);
  await sizes(a, "Case", "case");
  await a.goto(`${home}/cases/${aCases[2].id}`); await heading(a, "Sample work permit");
  await a.locator("[data-portal-stream]:not([data-portal-stream=loading])").waitFor({ timeout: 15_000 });
  ok("PF-4ps b3 Case fail: another of Client A's cases shows none of that case's or the general updates", (await a.locator("[data-portal-update]").count()) === 0 && (await a.locator("[data-portal-no-updates]").count()) === 1);

  // Home empty (Client D: no case) and error (the cases read fails)
  const d = await tab(aD.token);
  await d.goto(home); await heading(d, "Welcome, Client D (Sample)"); await settledHome(d);
  ok("PF-4ps b3 empty pass: a client with no case reads \"Your firm hasn't opened a case for you yet.\" (never before the data)", (await d.locator("[data-portal-no-cases]").textContent()) === "Your firm hasn't opened a case for you yet." && (await d.locator("[data-portal-case]").count()) === 0);
  await sizes(d, "Home (empty)", "home-empty");
  await d.route("**/api/portal/cases", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await d.reload(); await heading(d, "Welcome, Client D (Sample)"); await settledHome(d);
  ok("PF-4ps b3 error fail: a failed cases read shows \"We couldn't load this. Try again.\" and Try again, never \"no cases\"", (await d.locator('[data-portal-read-error="cases"]').innerText()).includes("We couldn't load this. Try again.") && (await d.locator("[data-portal-no-cases]").count()) === 0);
  await sizes(d, "Home (error)", "home-error");
  await d.unroute("**/api/portal/cases");
  await d.locator('[data-portal-read-error="cases"] [data-portal-retry]').click();
  await d.locator("[data-portal-no-cases]").waitFor({ timeout: 15_000 });
  ok("PF-4ps b3 error pass: Try again reads again and draws the cases' answer; the keyboard's place is the section heading, not <body> (breaker b3 Minor 3)",
    (await d.locator('[data-portal-read-error="cases"]').count()) === 0 && await d.evaluate(() => document.activeElement?.id) === "portal-cases");

  // Client B: their own case opens; Client A's case is the same not-found page
  const b = await tab(aB.token);
  await b.goto(`${home}/cases/${bCase.id}`);
  ok("PF-4ps b3 BR-1 pass: Client B opens their own case by its address", await heading(b, "Sample work permit") && (await b.locator("[data-case-number]").textContent()) === bCase.number);
  await b.goto(`${home}/cases/${aCases[0].id}`);
  ok("PF-4ps b3 BR-1 fail: Client A's case on Client B's tab is \"We can't find that case\", the same words as on A's tab", await heading(b, "We can't find that case") && (await b.locator("main").innerText()) === drawn[0].words);

  // breaker b3 Minor 1: any other address under the firm's portal is the portal's own Not found, never the Studio's shell
  const odd: { path: string; h1: string; staff: boolean }[] = [];
  for (const path of ["/cases", "/cases/", "/cases/x/y", "/nope"]) {
    await b.goto(`${home}${path}`); await heading(b, "We can't find that page");
    odd.push({ path, h1: await b.locator("h1").innerText(), staff: (await b.locator("body").innerText()).includes("Acting as") });
  }
  ok("PF-4ps b3 BR-2 fail (breaker b3 Minor 1): /cases, /cases/, /cases/x/y and /nope under the portal draw \"We can't find that page\" in the portal's frame, never the Studio's shell",
    odd.every((o) => o.h1 === "We can't find that page" && !o.staff) && (await b.locator("[data-portal-frame]").count()) === 1 && (await b.title()) === `We can't find that page · ${FIRM}`, odd);
  await b.locator("[data-portal-go-cases]").click();
  ok("PF-4ps b3 BR-2 pass (breaker b3 Minor 1): its \"Go to your cases\" goes Home", await heading(b, "Welcome, Client B (Sample)"));

  // review b3 I1 (BR-6): a pause met by moving inside the portal, with no reload, draws "Your access is paused"
  await b.goto(home); await settledHome(b);
  const susB = await api(TR, "POST", `/platform/clients/${PB.id}/portal/suspend`, { reason: "Sample: paperwork check" });
  await b.locator(`[data-portal-case="${bCase.number}"]`).click();
  ok("PF-4ps b3 BR-6 fail (review b3 I1): after Suspend, an in-app card click shows \"Your access is paused\", never \"We couldn't load this\"",
    susB.status === 200 && await heading(b, "Your access is paused") && (await b.locator("[data-portal-read-error]").count()) === 0 && (await b.locator("[data-portal-state=paused]").count()) === 1, susB.body);
  await a.goto(`${home}/cases/${aCases[0].id}`); await heading(a, "Sample work permit");
  const susA = await api(TR, "POST", `/platform/clients/${PA.id}/portal/suspend`, { reason: "Sample: paperwork check" });
  await a.locator("[data-portal-back]").click();
  ok("PF-4ps b3 BR-6 fail (review b3 I1): after Suspend, the in-app \"Your cases\" link shows \"Your access is paused\"",
    susA.status === 200 && await heading(a, "Your access is paused") && (await a.locator("[data-portal-read-error]").count()) === 0, susA.body);
} finally {
  ok("PF-4ps b3: no page error in any walk", errs.length === 0, errs);
  await browser.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
