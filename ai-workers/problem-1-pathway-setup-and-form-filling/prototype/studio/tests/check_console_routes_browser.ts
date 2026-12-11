// Console routes (Lead 14, 4 Dec, P-900/P-905): every console page planned for R1.113 to R1.120 is registered now, a
// "Coming soon" placeholder behind the console's staff guard, walked in a browser on an isolated copy (never :4400):
//   C1  pass: each new route shows its placeholder (heading and words) to the Sample Platform Owner, where the Owner holds
//       its key (a key not seeded yet: the no-key words, BR-1);
//   C2  fail: a firm user's token is refused on each route: in our session key → "Not available" with /api/system/me's
//       403 words, no placeholder; in the firm's own key only → our sign-in card;
//   C3  the menu: the Platform group in its planned order, Maintenance last; each entry shown only to a key holder
//       (the Support member sees no Staff, and typing its address reads the no-key words); every visible entry opens its page;
//   C4  axe-core WCAG 2.2 A/AA finds nothing on a placeholder at 1440 px; no page error.
// Sample staff and a Sample firm only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh conroutes 4440 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_console_routes_browser.ts 4440 xr_studio_conroutes
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh conroutes 4440 stop)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { COPY, SESSION_KEY } from "../web/src/modules/system/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

// A typed copy of placeholders/sections.tsx (the api type check does not read .tsx, TS6142); check S below proves it matches.
type Section = { path: string; label: string; key: string | null };
const PLATFORM_SECTIONS: Section[] = [
  { path: "/system/staff", label: "Staff", key: "system/platform-user:list" },
  { path: "/system/analytics", label: "Analytics", key: "system/analytics:view" },
  { path: "/system/integrations", label: "Integrations", key: "system/integration:view" },
  { path: "/system/templates", label: "Templates", key: "system/template:list" },
  { path: "/system/banner", label: "Banner", key: "system/platform-config:manage" },
  { path: "/system/countries", label: "Country settings", key: "system/country:view" },
  { path: "/system/security", label: "Security settings", key: "system/platform-config:view" },
  { path: "/system/maintenance", label: "Maintenance", key: "system/maintenance-mode:toggle" },
];
// A page whose screen PR has merged replaces its placeholder: its own marker instead of the "Coming soon" words, and its
// heading starts with the label (R1.113, PF-113 part 2: the heading also carries the ON/OFF pill).
// PF-114 part 2: a built page whose heading is not its menu label names its heading (Banner → "Platform banner").
const BUILT: Record<string, { mark: string; h1?: string }> = { "/system/maintenance": { mark: "[data-mm-main]" }, "/system/banner": { h1: "Platform banner", mark: "[data-banner-none], [data-banner]" }, "/system/security": { mark: "[data-security-page]" }, "/system/integrations": { mark: "[data-int-refresh]" }, "/system/staff": { mark: "[data-staff-page] table" }, "/system/analytics": { mark: "[data-biz-page]" }, "/system/templates": { mark: "[data-templates-page] table, [data-templates-empty]" }, "/system/countries": { mark: "[data-countries-page]" } };   // R1.115: PF-115 part 2; R1.119: PF-119 part 2; R1.117: PF-117 part 3; R1.118: PF-118 part 3; R1.120: PF-120 part 3b
const COMING_SOON = "Coming soon. This page is not built yet.";
const NOT_YOURS = "Your roles do not include the permission this page needs.";
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4440), process.argv[3] ?? "xr_studio_conroutes"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const post = async (path: string, body: unknown) => (await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => null);
const me = async (t: string) => { const r = await fetch(`${BASE}/api/system/me`, { headers: { authorization: `Bearer ${t}` } }); return { status: r.status, body: await r.json().catch(() => null) }; };
const ourToken = async (email: string) => {
  const b = await post("/system/session/local", { email, secondStep: true });
  if (!b?.token) { console.error(`STOP  our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(b).slice(0, 300)}`); process.exit(2); }
  return b.token as string;
};
const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
const fb = await post("/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
if (!fb?.token) { console.error(`STOP  firm sign-in refused (PLATFORM_IDENTITY=local): ${JSON.stringify(fb).slice(0, 300)}`); process.exit(2); }
const tFirm = fb.token as string, tOwner = await ourToken("ops.sample@expatready.example.com"), tSupport = await ourToken("support.sample@expatready.example.com");

{
  const src = readFileSync(join(import.meta.dirname, "..", "web", "src", "modules", "system", "placeholders", "sections.tsx"), "utf8");
  const found: Section[] = [...src.matchAll(/\{ path: "([^"]+)", label: "([^"]+)", key: (null|"[^"]+") \}/g)].map((m: RegExpExecArray) => ({ path: m[1], label: m[2], key: m[3] === "null" ? null : m[3].slice(1, -1) }));
  ok("S: the test's copy matches placeholders/sections.tsx (every path, label and key, in order) and its two sentences",
    JSON.stringify(found) === JSON.stringify(PLATFORM_SECTIONS) && src.includes(`COMING_SOON = "${COMING_SOON}"`) && src.includes(`NOT_YOURS = "${NOT_YOURS}"`), { found });
}
ok("C3 pass: the Platform group's planned order: Staff, Analytics, Integrations, Templates, Banner, Country settings (SA1-COUNTRY), Security settings, Maintenance (last, as the R1.113 branch has it)",
  PLATFORM_SECTIONS.map((s) => s.label).join(",") === "Staff,Analytics,Integrations,Templates,Banner,Country settings,Security settings,Maintenance", PLATFORM_SECTIONS.map((s) => s.label));

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const as = async (key: string, token: string): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1 });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [key, token] as const);
  return c;
};
try {
  // ---------------------------------------------------------------------------------------------- C1 each route, our staff
  const cOwner = await as(SESSION_KEY, tOwner), p = await cOwner.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  // A key not seeded on main yet (PF-118's analytics:view, PF-120's template:list) is held by nobody: that page says so (BR-1).
  const ownerKeys: string[] = (await me(tOwner)).body?.keys ?? [];
  const holds = (k: string | null) => k === null || ownerKeys.includes(k);
  const shown: string[] = [], wrong: string[] = [];
  for (const s of PLATFORM_SECTIONS) {
    await p.goto(`${BASE}${s.path}`);
    const built = BUILT[s.path];
    if (built && holds(s.key)) {
      const seen = await p.locator(built.mark).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
      const h1 = await p.getByRole("heading", { level: 1 }).innerText().catch(() => "");
      if (seen && (built.h1 ? h1 === built.h1 : h1.startsWith(s.label)) && (await p.locator("[data-coming-soon]").count()) === 0) shown.push(s.path); else wrong.push(s.path);
      continue;
    }
    const sel = holds(s.key) ? `[data-coming-soon="${s.path}"]` : `[data-not-yours="${s.path}"]`;
    const words = await p.locator(sel).innerText({ timeout: 15_000 }).catch(() => "");
    const h1 = await p.getByRole("heading", { level: 1 }).innerText().catch(() => "");
    if (words === (holds(s.key) ? COMING_SOON : NOT_YOURS) && h1 === (built?.h1 ?? s.label)) shown.push(s.path); else wrong.push(s.path);
  }
  ok("C1 pass: each new route shows its \"Coming soon\" placeholder (a built page: its own page), under its own heading, to the Sample Platform Owner where the Owner holds its key (the no-key words otherwise); at least the five whose keys are seeded",
    wrong.length === 0 && PLATFORM_SECTIONS.filter((s) => holds(s.key)).length >= 5, { shown, wrong, ownerKeys: ownerKeys.filter((k) => /platform|maintenance|analytics|template/.test(k)) });

  // ---------------------------------------------------------------------------------------------- C3 the menu
  const expect = PLATFORM_SECTIONS.filter((s) => holds(s.key)).map((s) => s.label);
  await p.goto(`${BASE}/system/firms`);
  const group = p.getByRole("group", { name: "Platform" });
  await group.getByRole("link").first().waitFor({ timeout: 15_000 }).catch(() => {});
  const menu = await group.getByRole("link").allInnerTexts().catch(() => [] as string[]);
  ok("C3 pass: the Owner's menu shows the Platform group in the planned order, only the entries whose key the Owner holds", menu.join(",") === expect.join(","), { menu, expect });
  let opened = 0;
  for (const label of menu) {
    const path = PLATFORM_SECTIONS.find((x) => x.label === label)?.path;
    await group.getByRole("link", { name: label, exact: true }).click();
    if (await p.locator(BUILT[path ?? ""]?.mark ?? `[data-coming-soon="${path}"]`).first().waitFor({ timeout: 10_000 }).then(() => true, () => false)) opened++;
  }
  ok("C3 pass: every visible Platform entry opens its placeholder (a built page: its own page)", opened === menu.length && menu.length > 0, { opened, menu });
  // A page still a placeholder that the Owner may open (the first in menu order; PF-119 part 2 built Integrations, the earlier sample).
  const stillPlaceholder = PLATFORM_SECTIONS.find((s) => holds(s.key) && !BUILT[s.path])?.path ?? "/system/firms";
  await p.goto(`${BASE}${stillPlaceholder}`); await p.locator("[data-coming-soon]").waitFor({ timeout: 10_000 }).catch(() => {});
  const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  ok("C4 pass: axe-core WCAG 2.2 A/AA finds nothing on a placeholder at 1440 px", v.length === 0, v.map((x) => x.id));
  await cOwner.close();

  const supKeys: string[] = (await me(tSupport)).body?.keys ?? [];
  const cSup = await as(SESSION_KEY, tSupport), ps = await cSup.newPage(); await ps.goto(`${BASE}/system/support`);
  await ps.getByRole("navigation", { name: "Console" }).getByRole("link").first().waitFor({ timeout: 15_000 }).catch(() => {});
  const supMenu = await ps.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts().catch(() => [] as string[]);
  ok("C3 fail (BR-1): the Support member, without system/platform-user:list, sees no Staff entry",
    !supKeys.includes("system/platform-user:list") && supMenu.length > 0 && !supMenu.includes("Staff"), { supMenu });
  await ps.goto(`${BASE}/system/staff`);
  const notYours = await ps.locator('[data-not-yours="/system/staff"]').innerText({ timeout: 15_000 }).catch(() => "");
  ok("C3 fail (BR-1): the Support member typing /system/staff reads the no-key words, never the placeholder",
    notYours === NOT_YOURS && (await ps.locator("[data-coming-soon]").count()) === 0, notYours);
  await cSup.close();

  // ---------------------------------------------------------------------------------------------- C2 a firm user, refused
  const refusedMe = await me(tFirm);
  const cFirm = await as(SESSION_KEY, tFirm), pf = await cFirm.newPage(); pf.on("pageerror", (e) => errors.push(String(e)));
  const refused: string[] = [];
  for (const s of PLATFORM_SECTIONS) {
    await pf.goto(`${BASE}${s.path}`);
    const words = await pf.locator("[data-system-me-error]").innerText({ timeout: 15_000 }).catch(() => "");
    if (words.includes(COPY.meFailed) && (await pf.locator("[data-coming-soon]").count()) === 0 && (await pf.getByRole("navigation", { name: "Console" }).count()) === 0) refused.push(s.path);
  }
  ok("C2 fail: a firm user's token in our session key is refused on every new route: /api/system/me answers 403, the page says \"Not available\", no placeholder, no menu",
    refusedMe.status === 403 && refused.length === PLATFORM_SECTIONS.length, { status: refusedMe.status, refused });
  await cFirm.close();
  const cFirm2 = await as("xr-staff-session", tFirm), pf2 = await cFirm2.newPage(); await pf2.goto(`${BASE}/system/maintenance`);
  const card = await pf2.locator("[data-system-sign-in]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("C2 fail: a firm user's own session alone opens no console page: our sign-in card, no placeholder", card && (await pf2.locator("[data-coming-soon]").count()) === 0);
  await cFirm2.close();
  ok("C4: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
