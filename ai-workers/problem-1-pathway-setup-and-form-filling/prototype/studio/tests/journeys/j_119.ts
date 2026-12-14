// J-119 (map row 119, R1.119: the read-only Integrations status page), qa's gate A walk by screens, written by the qa lane
// when PF-119's last part (#5204, part 2) merged (5 Dec). On an isolated copy (own database and port, never :4400).
// Done when (CAPABILITIES R1.119): "Each outside service shows its state and last error, and each red item has a what-to-do
// line; nothing on the page changes a setting". Beyond the builders' checks (check_pf119_integrations.ts,
// check_pf119_integrations_browser.ts, which write every state into the store and open the page with an injected token):
//   W1  (clause 1) the Owner signs in on the console's own sign-in card and reaches Integrations from the menu, not by URL;
//       before the job's first round every service reads "Not checked yet" with what to do;
//   W2  (clause 1) the job's own first round (no row written by the test): Refresh shows each service's real state in the
//       API's words with an icon, its adapter, last checked and last success; every line that is not Working has what to do;
//       underneath, the API's states are the store's rows;
//   W3  (clause 1) a red line (Sample, written to the store: no screen makes a service fail) with a long error in French and
//       English shows its error time and words, its last success and what to do, wrapped at 400 px; an out-of-date line
//       (the checks stopped) reads Not working with the out-of-date words;
//   W4  (clause 2) nothing changes a setting: no field, switch or form, one button (Refresh); the page sends only GETs;
//       POST, PUT, PATCH and DELETE on the route answer 404 and change no row; a double click on Refresh runs no check;
//   W5  (clause 2, SA8-D15) roles: Admin and Support find it in the menu and read it; Auditor, Billing ops and Content
//       publisher have no menu link, get the no-key words by URL and a 403 Problem Details from the API; a firm token is
//       refused; no session by URL gets the sign-in card;
//   W6  a person: reload, Back and Forward, two tabs, keyboard only (Tab to Refresh, Enter), 400, 640 (200 % zoom of 1280),
//       1024 and 1440 px with no sideways scroll, axe-core clean;
//   W7  the next capability's first step: the Owner opens Templates (R1.120) from the menu and it loads.
// Sample staff only; US$0, no model call, live AI off. The walk waits for the 5-minute job (at most about 6 minutes).
// Run from prototype/:
//   zsh studio/tools/isolated.sh j119 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j119 4475 stop' EXIT && tsx studio/tests/journeys/j_119.ts j119 4475
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j119", PORT = Number(process.argv[3] ?? 4475), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_119-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; type: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers read loosely
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, type: r.headers.get("content-type") ?? "" };
};
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
type Item = { service: string; label: string; state: string | null; stateWords: string; stale: boolean; facts: Record<string, string>; lastError: { at: string; words: string } | null; whatToDo: string | null };
const I = "/system/integrations";
const NOT_YOURS = "Your roles do not include the permission this page needs.";   // placeholders/sections.tsx
const rowsUnder = () => sql(`select coalesce(string_agg(service || ':' || state || ':' || checked_at::text, ',' order by service), '') from plat_system_integration`);

await api(null, "/session");
const OWNER = "owner.qa119@expatready.example.com";
seed(OWNER, "Owner (Sample)", "platform-owner");
const VIEW = ["platform-admin", "platform-support"], NO_KEY = ["platform-auditor", "platform-billing-ops", "platform-content-publisher"];
for (const r of [...VIEW, ...NO_KEY]) seed(`${r}.qa119@expatready.example.com`, `${r} (Sample)`, r);
const tOwner = await token(OWNER);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = (width = 1440, height = 900) => browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB", timezoneId: "UTC" });
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const menu = (p: Page) => p.getByRole("navigation", { name: "Console" });
const row = (p: Page, s: string) => p.locator(`[data-int-row="${s}"]`);
const words = (p: Page, s: string) => row(p, s).locator("[data-int-state-words]").innerText().catch(() => "");
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
  // W1 sign in like a person, reach Integrations from the menu; before the first round: Not checked yet
  const c = await ctx(), p = await pageIn(c);
  const sent: { method: string; url: string }[] = [];
  p.on("request", (r) => { if (r.url().includes("/api/")) sent.push({ method: r.method(), url: new URL(r.url()).pathname }); });
  await signIn(p, OWNER);
  await menu(p).getByRole("link", { name: "Integrations", exact: true }).click();
  await p.locator("[data-int-list]").waitFor({ timeout: 20_000 });
  const first = (await api(tOwner, I)).body?.items as Item[];
  const h1 = await p.getByRole("heading", { level: 1 }).innerText();
  const beforeRound = first.every((x) => x.state !== null) ? "already checked"
    : (await p.locator('[data-int-row][data-int-state="CHECKING"]').evaluateAll((els) => els.every((e) => e.querySelector("[data-int-state-words]")?.textContent === "Not checked yet" && !!e.querySelector("[data-int-todo]")))) ? "Not checked yet, with what to do" : "wrong";
  ok("J-119 W1 pass: the Owner signs in on the console's card and opens Integrations from the menu; one row per service; before the job's first round each line reads Not checked yet with what to do",
    /\/system\/integrations$/.test(p.url()) && h1 === "Integrations" && (await p.locator("[data-int-row]").count()) === first.length && first.length >= 9 && beforeRound !== "wrong", { url: p.url(), h1, n: first.length, beforeRound });
  await p.screenshot({ path: join(SHOTS, "w1-owner-arrival-1440.png"), fullPage: true });

  // W2 the job's own first round (every 5 minutes, Sample): wait, then Refresh, as a person would
  const t0 = Date.now(); let items = first;
  while (items.some((x) => x.state === null) && Date.now() - t0 < 400_000) { await new Promise((r) => setTimeout(r, 10_000)); items = (await api(tOwner, I)).body?.items as Item[]; }
  ok("J-119 W2: the job's first round ran on its own (no row written by the walk)", items.every((x) => x.state !== null), { waited: Math.round((Date.now() - t0) / 1000), states: items.map((x) => `${x.service}:${x.state}`) });
  await p.locator("[data-int-refresh]").click();
  await p.locator('[data-int-row][data-int-state="CHECKING"]').first().waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  const shown = Object.fromEntries(await Promise.all(items.map(async (x) => [x.service, await words(p, x.service)] as const)));
  const icons = await p.locator("[data-int-row] [data-int-state-words]").evaluateAll((els) => els.filter((e) => e.previousElementSibling?.tagName.toLowerCase() === "svg").length);
  // QA-N6 (nightly 47594909044): PF-118 part 2 added the Business numbers line, our own nightly job with no outside adapter
  // (its fact is its last run). Each row shows the facts the API gives it: an Adapter line exactly where the API names one,
  // and last checked and last success on every row; the rows the API gives no adapter are named in the evidence.
  const rowFacts = Object.fromEntries(await p.locator("[data-int-row]").evaluateAll((els) => els.map((e) => {
    const t = e.querySelector("[data-int-facts]")?.textContent ?? "";
    return [e.getAttribute("data-int-row") ?? "", { adapter: /Adapter/.test(t), checked: /Last checked/.test(t) && /Last success/.test(t) }] as const;
  })));
  const factsDiffer = items.filter((x) => !rowFacts[x.service]?.checked || rowFacts[x.service]?.adapter !== (typeof x.facts?.adapter === "string")).map((x) => ({ service: x.service, shown: rowFacts[x.service], apiFacts: x.facts }));
  const adapters = items.filter((x) => rowFacts[x.service]?.adapter).length, noAdapter = items.filter((x) => typeof x.facts?.adapter !== "string").map((x) => x.service);
  ok("J-119 W2 pass (SA-8-26): after Refresh each service shows its real state in the API's own words with an icon, and its adapter (where the API names one), last checked and last success",
    items.every((x) => shown[x.service] === x.stateWords) && icons === items.length && factsDiffer.length === 0 && noAdapter.every((x) => x === "business-numbers"),
    { n: items.length, icons, adapters, noAdapter, factsDiffer, differ: items.filter((x) => shown[x.service] !== x.stateWords).map((x) => ({ service: x.service, shown: shown[x.service], api: x.stateWords, state: x.state })) });
  const noTodo = await p.locator('[data-int-row]:not([data-int-state="WORKING"])').evaluateAll((els) => els.filter((e) => !e.querySelector("[data-int-todo]")).length);
  const todoOnWorking = await p.locator('[data-int-row][data-int-state="WORKING"] [data-int-todo]').count();
  ok("J-119 W2 pass: every line that is not Working says what to do; a Working line does not", noTodo === 0 && todoOnWorking === 0 && items.some((x) => x.state === "WORKING"), { noTodo, todoOnWorking });
  const under = sql(`select string_agg(service || ':' || state, ',' order by service) from plat_system_integration`);
  ok("J-119 W2 pass: underneath, the API's states are the store's rows, one per service", under === items.map((x) => `${x.service}:${x.state}`).sort().join(","), { under });
  await p.screenshot({ path: join(SHOTS, "w2-owner-first-round-1440.png"), fullPage: true });

  // W3 a red line and an out-of-date line (Sample; stamped ahead so the job leaves the red line alone)
  const LONG = `NoSuchBucket (HTTP 404): le compartiment « fichiers-clients-montréal » est introuvable; the bucket name in the deploy settings does not exist (Sample) ${"x".repeat(220)}`;
  sql(`insert into plat_system_integration (service, state, facts, checked_at, last_success_at, last_error_at, last_error) values ('files', 'NOT_WORKING', '{"adapter":"Amazon S3","region":"ca-central-1"}'::jsonb, now() + interval '3 minutes', now() - interval '2 hours', now() + interval '3 minutes', '${LONG}')
    on conflict (service) do update set state = excluded.state, facts = excluded.facts, checked_at = excluded.checked_at, last_success_at = excluded.last_success_at, last_error_at = excluded.last_error_at, last_error = excluded.last_error returning service`);
  sql(`update plat_system_integration set checked_at = now() - interval '20 minutes' where service = 'virus-scan' returning service`);
  await p.locator("[data-int-refresh]").click();
  await p.locator('[data-int-row="files"][data-int-state="NOT_WORKING"]').waitFor({ timeout: 15_000 });
  const red = (await api(tOwner, I)).body?.items as Item[]; const files = red.find((x) => x.service === "files")!, scan = red.find((x) => x.service === "virus-scan")!;
  const err = await row(p, "files").locator("[data-int-error]").innerText().catch(() => "");
  const todo = await row(p, "files").locator("[data-int-todo]").innerText().catch(() => "");
  const lastOk = await row(p, "files").locator("[data-int-last-success]").innerText().catch(() => "");
  ok("J-119 W3 pass (SA-8-26, SA-08 §3.2 'each red line states what to do'): the red line shows Not working, its error time and words (French kept), its last success and what to do",
    (await words(p, "files")) === "Not working" && err.includes("« fichiers-clients-montréal »") && /UTC/.test(err) && /UTC/.test(lastOk) && todo.includes(files.whatToDo ?? "∅") && /engineer/i.test(todo), { err: err.slice(0, 120), lastOk, todo });
  ok("J-119 W3 pass: a line whose checks stopped (last checked 20 minutes ago) reads Not working with the out-of-date words",
    scan.stale && (await words(p, "virus-scan")) === "Not working" && (await row(p, "virus-scan").locator("[data-int-todo]").innerText().catch(() => "")).includes("out of date"), { stale: scan.stale });

  // W4 read-only
  const inputs = await p.locator("main input, main textarea, main select, main form, main [contenteditable=true], main [role=switch], main [role=checkbox]").count();
  const buttons = (await p.locator("main button").allInnerTexts()).map((b) => b.trim());
  ok("J-119 W4 pass (clause 2): no field, switch or form on the page; its one button is Refresh", inputs === 0 && buttons.length === 1 && buttons[0] === "Refresh", { inputs, buttons });
  const snap = rowsUnder();
  const verbs: Record<string, number> = {};
  for (const v of ["POST", "PUT", "PATCH", "DELETE"]) verbs[v] = (await api(tOwner, I, v, { state: "WORKING" })).status;
  for (const v of ["PUT", "DELETE"]) verbs[`${v} /files`] = (await api(tOwner, `${I}/files`, v, { state: "WORKING" })).status;
  ok("J-119 W4 fail (clause 2): POST, PUT, PATCH and DELETE on the route and on one service answer 404 and change no row underneath",
    Object.values(verbs).every((s) => s === 404) && rowsUnder() === snap, verbs);
  const g0 = sent.filter((r) => r.url === `/api${I}`).length;
  await p.locator("[data-int-refresh]").dblclick(); await p.waitForTimeout(1500);
  const g1 = sent.filter((r) => r.url === `/api${I}`).length;
  ok("J-119 W4 pass: a double click on Refresh only reads the list (one or two GETs), runs no check (no row moved) and the page never sent anything but GETs",
    g1 > g0 && g1 - g0 <= 2 && rowsUnder() === snap && sent.every((r) => r.method === "GET" || r.url.startsWith("/api/system/session")), { reads: g1 - g0, other: sent.filter((r) => r.method !== "GET") });

  // W6 a person: reload, Back and Forward, two tabs, keyboard, widths, axe
  await p.reload(); await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  const afterReload = await words(p, "files");
  await menu(p).getByRole("link", { name: /^Firms/ }).first().click(); await p.waitForURL(/\/system\/firms/);
  await p.goBack(); await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  const back = /\/system\/integrations$/.test(p.url());
  await p.goForward(); await p.waitForURL(/\/system\/firms/); await p.goBack(); await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  ok("J-119 W6 pass: a reload keeps the page and its lines; Back and Forward return to the list", afterReload === "Not working" && back && (await p.locator("[data-int-row]").count()) === items.length, { afterReload, back });
  // The console keeps its session per tab (sessionStorage), so a second tab asks to sign in first (console-wide, not this row's).
  const p2 = await pageIn(c); await p2.goto(`${BASE}${I}`);
  const askedAgain = await p2.getByLabel("Work email").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  if (askedAgain) { await p2.getByLabel("Work email").fill(OWNER); await p2.getByRole("button", { name: "Sign in", exact: true }).click(); await menu(p2).waitFor({ timeout: 30_000 }); }
  if (!(await p2.locator("[data-int-list]").count())) await menu(p2).getByRole("link", { name: "Integrations", exact: true }).click();
  await p2.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  await p2.locator("[data-int-refresh]").click(); await p2.waitForTimeout(800);
  await p.locator("[data-int-refresh]").click(); await p.waitForTimeout(800);
  ok("J-119 W6 pass: a second tab (after its own sign-in) reads the same lines; Refresh in either leaves both working and moves no row", (await words(p2, "files")) === "Not working" && (await words(p, "files")) === "Not working" && rowsUnder() === snap, { askedAgain });
  await p2.close();
  await p.goto(`${BASE}${I}`); await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  let reached = false;
  for (let n = 0; n < 40 && !reached; n++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.hasAttribute("data-int-refresh") ?? false); }
  const k0 = sent.filter((r) => r.url === `/api${I}`).length;
  if (reached) await p.keyboard.press("Enter");
  await p.waitForTimeout(1000);
  ok("J-119 W6 pass: keyboard only: Tab reaches Refresh, Enter reads the list again", reached && sent.filter((r) => r.url === `/api${I}`).length === k0 + 1, { reached });
  for (const [w, h] of [[400, 860], [640, 450], [1024, 768], [1440, 900]] as const) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
    const wide = await sideways(p), ax = await axe(p);
    const errVisible = await row(p, "files").locator("[data-int-error]").isVisible();
    await p.screenshot({ path: join(SHOTS, `w6-owner-${w}.png`), fullPage: true });
    ok(`J-119 W6 pass: at ${w} px no sideways scroll (the long error wraps), Refresh and the red line's error visible, axe-core clean`,
      wide <= 1 && ax.length === 0 && errVisible && await p.locator("[data-int-refresh]").isVisible(), { wide, ax });
  }

  // W5 roles (SA8-D15: Owner, Admin, Support view; nobody edits)
  for (const r of VIEW) {
    const cr = await ctx(1024, 768), pr = await pageIn(cr);
    await signIn(pr, `${r}.qa119@expatready.example.com`);
    await menu(pr).getByRole("link", { name: "Integrations", exact: true }).click();
    const sees = await pr.locator("[data-int-list]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
    const ins = await pr.locator("main input, main textarea, main select, main form, main [role=switch]").count();
    const t = await token(`${r}.qa119@expatready.example.com`);
    const put = await api(t, I, "PUT", { state: "WORKING" });
    ok(`J-119 W5 pass (SA8-D15): ${r} finds Integrations in the menu and reads every line, read-only; a write answers 404`, sees && ins === 0 && (await pr.locator("[data-int-row]").count()) === items.length && put.status === 404, { sees, ins, put: put.status });
    await cr.close();
  }
  for (const r of NO_KEY) {
    const cr = await ctx(1024, 768), pr = await pageIn(cr);
    await signIn(pr, `${r}.qa119@expatready.example.com`);
    const link = await menu(pr).getByRole("link", { name: "Integrations", exact: true }).count();
    await pr.goto(`${BASE}${I}`);
    const refused = await pr.locator("[data-int-refused]").innerText({ timeout: 15_000 }).catch(() => "");
    const a = await api(await token(`${r}.qa119@expatready.example.com`), I);
    ok(`J-119 W5 fail (SA8-D15): ${r} has no Integrations link, gets the no-key words and no list by URL, and the API answers a 403 Problem Details in words`,
      link === 0 && refused === NOT_YOURS && (await pr.locator("[data-int-list]").count()) === 0 && a.status === 403 && /problem\+json/.test(a.type) && a.body?.status === 403 && /does not let you/.test(a.body?.detail ?? ""), { link, refused, status: a.status, type: a.type, detail: a.body?.detail });
    await cr.close();
  }
  const firm = (await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
  const fa = await api(firm, I);
  ok("J-119 W5 fail: a firm Owner's token is refused (401/403, in words) and sees no service", !!firm && [401, 403].includes(fa.status) && !!fa.body?.detail && !JSON.stringify(fa.body).includes("adapter"), { status: fa.status, detail: fa.body?.detail });
  const cn = await ctx(1024, 768), pn = await pageIn(cn);
  await pn.goto(`${BASE}${I}`);
  const card = await pn.getByLabel("Work email").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("J-119 W5 pass: a person with no console session who opens /system/integrations by URL gets the sign-in card, never the list", card && (await pn.locator("[data-int-list]").count()) === 0);
  await cn.close();

  // W7 the next capability's first step (R1.120: our global templates; its screen is a placeholder on main)
  // Its menu entry shows only once PF-120 part 1 seeds system/template:list (sections.tsx); until then, by its address.
  const tLink = await menu(p).getByRole("link", { name: "Templates", exact: true }).count();
  if (tLink) await menu(p).getByRole("link", { name: "Templates", exact: true }).click(); else await p.goto(`${BASE}/system/templates`);
  await p.waitForURL(/\/system\/templates/, { timeout: 15_000 });
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15_000 });
  const tWords = await p.locator("main").innerText();
  ok("J-119 W7 (next step): the Owner reaches Templates (R1.120) and it loads (from the menu once PF-120 part 1 seeds its key; a placeholder or the no-key words on main until PF-120)",
    /\/system\/templates/.test(p.url()) && (tLink > 0 || /Coming soon|Your roles do not include/.test(tWords)), { url: p.url(), fromMenu: tLink > 0, words: tWords.slice(0, 160) });
  ok("J-119 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
  await c.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
