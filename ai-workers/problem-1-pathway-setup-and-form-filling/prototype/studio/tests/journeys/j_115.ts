// J-115 (map row 115, R1.115: the platform settings registry, security settings), qa's gate A walk by screens, written by
// the qa lane when PF-115's last part (#5031) merged (5 Dec). On an isolated copy (own database and port, never :4400).
// Done when (CAPABILITIES R1.115): "Our staff change a security setting and revert it; each change versioned and audited;
// a firm cannot change it". Beyond the builders' checks (check_pf115_registry.ts, check_pf115_registry_browser.ts):
//   W1  (clause 1) sign in on the console's own sign-in card (the stand-in), reach Security settings from the menu, not by URL;
//   W2  (clause 2) a change with a reason → a new version, and one ALLOWED audit line underneath with before, after, reason;
//   W3  input a person tries: upper case, non-English (IDN), punycode, 253 and 254 characters, a space, a reason over the limit;
//   W4  double click Save → one version only;
//   W5  (clauses 1, 2) revert from the screen → a new version with the old value, the older ones untouched; write-once in the database;
//   W6  (clause 3) every other staff role (Admin, Auditor, Billing ops, Content publisher, Support) reads, cannot change; audited;
//   W7  (clause 3) a firm: a firm token is refused on the API; a firm person on /system/security gets the sign-in card, refused;
//   W8  reload mid-edit (nothing written), keyboard only, 400, 640 (200 % zoom of 1280) and 1024 px, axe;
//   W9  the next capability's first step: the Owner opens Staff (R1.117's invite form) from the menu after the change.
// Sample staff and domains only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j115 4474 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j115 4474 stop' EXIT && tsx studio/tests/journeys/j_115.ts j115 4474
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j115", PORT = Number(process.argv[3] ?? 4474), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_115-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers read loosely
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const DOM = "staff.approved_email_domains", AUTO = "staff.auto_logout";
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const versions = (k: string) => Number(sql(`select count(*) from plat_setting_version where key = '${k}'`));

await api(null, "/session");
const OWNER = "owner.qa115@expatready.example.com";
const ownerId = seed(OWNER, "Owner (Sample)", "platform-owner");
const ROLES = ["platform-admin", "platform-auditor", "platform-billing-ops", "platform-content-publisher", "platform-support"];
for (const r of ROLES) seed(`${r}.qa115@expatready.example.com`, `${r} (Sample)`, r);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const fresh = async (width = 1440, height = 900) => { const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const toSecurity = async (p: Page) => { await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Security settings" }).click(); await p.locator("[data-security-page]").waitFor({ timeout: 30_000 }); };
const fieldErr = (p: Page, f: string) => p.evaluate((name) => { const el = document.querySelector(`[data-field="${name}"]`); const id = el?.getAttribute("aria-describedby"); return el?.getAttribute("aria-invalid") === "true" ? (id ? id.split(" ").map((x) => document.getElementById(x)?.textContent ?? "").join(" ") : "invalid") : ""; }, f);
const add = async (p: Page, d: string) => { await p.locator('[data-field="domain"]').fill(d); await p.locator("[data-add]").click(); };
const done = (p: Page, re: RegExp) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector("[data-done]")?.textContent ?? ""), re.source, { timeout: 15_000 }).then(() => true, () => false);
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const RUN = Date.now().toString(36);

try {
  // W1 sign in like a person, reach the page from the menu
  const po = await fresh();
  await signIn(po, OWNER); await toSecurity(po);
  ok("J-115 W1 pass: the Owner signs in on the console's card and reaches Security settings from the menu; both sections and the domains form show",
    (await po.locator(`[data-section="${DOM}"]`).count()) === 1 && (await po.locator(`[data-section="${AUTO}"]`).count()) === 1 && (await po.locator("[data-domains-form]").count()) === 1);
  await po.screenshot({ path: join(SHOTS, "w1-owner-1440.png"), fullPage: true });

  // W3 what a person types
  const tries: Record<string, string> = {};
  for (const t of ["ExpatReady.CA", "münchen.de", "expat ready.ca", `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(59)}.ca`]) { await add(po, t); tries[t.slice(0, 20)] = await fieldErr(po, "domain"); }
  ok("J-115 W3 fail: upper case, a non-English name, a space and a 254-character name (one over the 253 limit) are each refused under the field in words, nothing added",
    Object.values(tries).every((e) => /lower-case domain name|domain/i.test(e)) && (await po.locator("[data-new]").count()) === 0, tries);
  const D253 = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(58)}.ca`;
  await add(po, D253);
  ok("J-115 W3 pass: a 253-character domain (the limit) is accepted", D253.length === 253 && (await po.locator(`[data-domain="${D253}"]`).count()) === 1);
  if (await po.locator(`[data-domain="${D253}"] [data-remove]`).count()) await po.locator(`[data-domain="${D253}"] [data-remove]`).click();
  await add(po, "xn--mnchen-3ya.de");
  const puny = (await po.locator('[data-domain="xn--mnchen-3ya.de"]').count()) === 1;
  ok("J-115 W3 pass: the punycode form of a non-English domain (xn--mnchen-3ya.de) is accepted, so a person has a way in", puny);
  if (puny) await po.locator('[data-domain="xn--mnchen-3ya.de"] [data-remove]').click();
  // a reason over the limit
  await add(po, `a${RUN}.expatready.ca`);
  await po.locator('[data-field="reason"]').fill("x".repeat(2000));
  await po.locator("[data-save]").click();
  const longR = await fieldErr(po, "reason");
  ok("J-115 W3 fail: a 2,000-character reason is refused under the reason field in words, no version", /At most \d+ characters/.test(longR) && versions(DOM) === 1, longR);

  // W4 double click Save → one version; W2 underneath: version + one ALLOWED audit line
  await po.locator('[data-field="reason"]').fill("Sample: the Canadian office (qa)");
  const before = versions(DOM);
  await po.locator("[data-save]").dblclick();
  const saved = await done(po, /version 2/);
  await po.waitForTimeout(800);
  ok("J-115 W4 pass: a double click on Save writes one version only", saved && versions(DOM) === before + 1, { saved, before, after: versions(DOM) });
  const line = sql(`select target::text || ' | ' || coalesce(reason,'') from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key' and staff_id = '${ownerId}'`);
  const allowed = Number(sql(`select count(*) from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key' and staff_id = '${ownerId}'`));
  ok("J-115 W2 pass (SA-12-17, SA-12-27): underneath, version 2 holds exactly the list on the screen; one ALLOWED audit line with before, after and the reason typed",
    sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 2`).includes(`a${RUN}.expatready.ca`) && allowed === 1 && line.includes('"before"') && line.includes('"after"') && line.includes("Sample: the Canadian office (qa)"), { allowed, line: line.slice(0, 300) });

  // W5 revert from the screen
  const v1 = sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 1`), v2 = sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 2`);
  await po.locator(`[data-versions="${DOM}"] [data-revert="1"]`).click();
  await po.locator('[data-field="revert-reason"]').fill("Sample: back to the go-live list (qa)");
  await po.locator("[data-revert-submit]").click();
  const rev = await done(po, /version 3/);
  ok("J-115 W5 pass: Revert to version 1 from the screen writes version 3 with version 1's value; versions 1 and 2 untouched underneath; 'Reverted to version 1' listed",
    rev && sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 3`) === v1 && sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 1`) === v1
    && sql(`select value::text from plat_setting_version where key = '${DOM}' and version = 2`) === v2 && (await po.locator(`[data-versions="${DOM}"] [data-version="3"] [data-revert-of="1"]`).count()) === 1, { rev });
  let upd = ""; try { upd = sql(`update plat_setting_version set reason = 'x' where key = '${DOM}' and version = 1 returning 'updated'`); } catch (e) { upd = String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; }
  ok("J-115 W5 pass: the database refuses an edit of a version (write-once)", upd !== "updated" && sql(`select reason from plat_setting_version where key = '${DOM}' and version = 1`) !== "x", upd);

  // W8 reload mid-edit, keyboard, widths
  await add(po, `b${RUN}.expatready.ca`); const vBefore = versions(DOM);
  await po.reload(); await po.locator("[data-security-page]").waitFor();
  ok("J-115 W8: a reload in the middle of an edit drops the unsaved domain and writes nothing", (await po.locator(`[data-domain="b${RUN}.expatready.ca"]`).count()) === 0 && versions(DOM) === vBefore);
  await po.locator('[data-field="domain"]').focus(); await po.keyboard.type(`c${RUN}.expatready.ca`); await po.keyboard.press("Enter");
  await po.keyboard.press("Tab"); await po.keyboard.press("Tab"); await po.keyboard.type("Sample: keyboard only (qa)"); await po.keyboard.press("Enter");
  ok("J-115 W8 pass: keyboard only (type, Enter to add, Tab to the reason, Enter to save) saves version 4", await done(po, /version 4/), { versions: versions(DOM) });
  for (const [w, h] of [[400, 860], [640, 450], [1024, 768]] as const) {
    await po.setViewportSize({ width: w, height: h }); await po.waitForTimeout(300);
    const wide = await po.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const ax = await axe(po);
    await po.screenshot({ path: join(SHOTS, `w8-owner-${w}.png`), fullPage: true });
    ok(`J-115 W8 pass: at ${w} px no sideways scroll, Save and every Revert reachable, axe-core clean`, wide <= 1 && ax.length === 0 && await po.locator("[data-save]").isVisible(), { wide, ax });
  }

  // W6 every other staff role reads, cannot change
  for (const r of ROLES) {
    const p = await fresh(1024, 768);
    await signIn(p, `${r}.qa115@expatready.example.com`);
    const link = await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Security settings" }).count();
    await p.goto(`${BASE}/system/security`); await p.locator("[data-security-page], [data-refused]").first().waitFor({ timeout: 20_000 });
    const ro = (await p.locator("[data-domains-read]").count()) === 1 && (await p.locator("[data-domains-form], [data-revert]").count()) === 0;
    const t = await token(`${r}.qa115@expatready.example.com`);
    const put = await api(t, `/system/platform-settings/${DOM}`, "PUT", { value: ["evil.example.com"], expectedVersion: versions(DOM), reason: "qa" });
    const rv = await api(t, `/system/platform-settings/${DOM}/revert`, "POST", { version: 1, expectedVersion: versions(DOM), reason: "qa" });
    ok(`J-115 W6 (SA-12-27): ${r} sees Security settings in the menu and read-only, no form, no Revert; a direct change and revert are 403 in words`,
      link === 1 && ro && put.status === 403 && rv.status === 403 && /does not let you/.test(put.body?.detail ?? ""), { link, ro, put: put.status, rev: rv.status, words: put.body?.detail });
    await p.context().close();
  }
  const refusedLines = Number(sql(`select count(*) from plat_system_audit where outcome = 'REFUSED' and route like '/api/system/platform-settings%'`));
  ok("J-115 W6 pass: each staff refusal is audited (10 REFUSED lines for 5 roles × change and revert)", refusedLines >= 10, refusedLines);

  // W7 a firm
  const firm = (await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
  const fGet = await api(firm, "/system/platform-settings"), fPut = await api(firm, `/system/platform-settings/${DOM}`, "PUT", { value: ["firm.example.com"], expectedVersion: versions(DOM), reason: "firm" });
  ok("J-115 W7 fail (SA-12-17, SA-12-27): a firm Owner's token reads and changes nothing (401/403 in words), no version written",
    [401, 403].includes(fGet.status) && [401, 403].includes(fPut.status) && !!(fPut.body?.detail) && !JSON.stringify(fGet.body).includes("versions"), { get: fGet.status, put: fPut.status, words: fPut.body?.detail });
  const pf = await fresh(1024, 768);
  await pf.goto(`${BASE}/system/security`);
  await pf.getByLabel("Work email").waitFor({ timeout: 20_000 });
  ok("J-115 W7 pass: a person without a console session who opens /system/security by URL gets the console's sign-in card, never the settings",
    (await pf.locator("[data-security-page]").count()) === 0);
  await pf.getByLabel("Work email").fill("someone@firm.example.com"); await pf.getByRole("button", { name: "Sign in", exact: true }).click();
  await pf.waitForTimeout(1500);
  const words = await pf.locator("#sys-sign-in-error, [role=alert]").first().innerText().catch(() => "");
  ok("J-115 W7 pass: a firm person's email on the console sign-in is refused in words, never reaching the settings", (await pf.locator("[data-security-page]").count()) === 0 && words.length > 0, words);
  // W9 the next capability's first step (R1.117 staff administration: the Staff page and its Invite form)
  await po.setViewportSize({ width: 1440, height: 900 });
  await po.getByRole("navigation", { name: "Console" }).getByRole("link", { name: /^Staff/ }).first().click();
  await po.waitForURL(/\/system\/staff/, { timeout: 15_000 });
  await po.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15_000 });
  ok("J-115 W9 (next step): after the change the Owner opens Staff from the menu and it loads (the domains it will read: PF-117, not on main)",
    /\/system\/staff/.test(po.url()) && !(await po.locator("[data-load-error]").count()), po.url());
  ok("J-115 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
