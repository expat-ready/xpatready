// PL-11 (CR-355; research G8, A11Y-22; BACKLOG row PL-11): WCAG 2.2 AA on the demo screens and the client pages, and the
// accessibility statement. Done when, word for word as the checks below:
//   A1 "the journey shows 0 serious or critical axe issues on every demo-script screen and client page at both widths"
//      each page in PAGES is opened at 1440 and at 375 px, as the person who uses it, and axe-core (WCAG 2.0/2.1/2.2 A and
//      AA tags, so 2.5.8 target size too) finds no serious or critical violation; the minor and moderate ones are printed.
//   A2 "focus is never hidden under the ribbon (a check per screen)"  2.4.11: on each page at both widths the keyboard walks
//      every tab stop (up to MAX_STOPS) and no focused element is entirely covered by a fixed or sticky element (the
//      "Sample data" ribbon, the staff header, the portal header).
//   A3 "a keyboard-only walk of the demo path is recorded"  each page's tab stops, in order, by their accessible names,
//      are written to the file given as KEYS=<path> (the PR quotes it); every stop is a visible element.
//   A4 3.3.8: the codes and passwords a client types can be pasted (no paste handler cancels it, no autocomplete="off").
//   A5 "`/accessibility` is live with its date and exceptions"  public, no sign-in, its h1, its "As of" date, at least one
//      known exception, and the public footer links to it.
//   A6 "mutation: remove one label → the journey fails"  the same axe pass on the portal sign-in with its email field's
//      label removed in the page finds a critical "label" violation (run inside the check, so the mutation is proven
//      every run); the mutation in source (a label removed from copy) is run by hand and quoted in the PR.
// Sample values only; US$0, no model call, live AI off, no live mail. Needs an isolated copy (never :4400):
//   zsh studio/tools/isolated.sh screens_pl11 4447 start AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_pl11_a11y.ts 4447 xr_studio_screens_pl11
import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { AUTHOR, call, firms, until, OFFICER, openCase, PORT, DB, prepare, run, signInStaff, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import caseDetails from "./lib/case-details.cjs"; // PL-22-K5: the header's IDs and links are in Details

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { ok, summary } = recorder();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [1440, 375] as const;
const MAX_STOPS = 300;   // a whole page: the walk ends when focus comes back to a stop already walked
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;   // a debugging aid: one page by name
/** Every page the journey opens (each at both widths); the last check fails when one was not reached. */
const PAGES_WALKED = [
  "Pricing (/pricing)",
  "Sign up (/sign-up)",
  "Trust, public (/trust)",
  "Accessibility statement (/accessibility)",
  "Home (/home)",
  "Pipeline (/front-office/pipeline)",
  "My account › Trust (/platform/trust)",
  "Prospect (/front-office/prospects/:id)",
  "Retainer (/front-office/retainers/:id)",
  "Client record (/clients/:id)",
  "Client signs, step 1 (/sign/:token)",
  "Client signs, the code (/sign/:token)",
  "Client signs, agree to sign electronically (/sign/:token)",
  "Case (/cases/:id)",
  "Case, People tab (/cases/:id/people)", "Case, Documents tab (/cases/:id/documents)", "Case, Forms tab (/cases/:id/forms)",
  "Case, Review tab (/cases/:id/findings)", "Case, Submission and fees tab (/cases/:id/submission)", "Case, Notes tab (/cases/:id/notes)",
  "Client questionnaire (/cases/:id/questionnaire)",
  "Combination, release pin (/c/:id)",
  "The client's link, before the code (/link)",
  "The client's link, type the code (/link)",
  "The client's link, their questions (/link)",
  "Portal: Set up your portal (/portal/:firm/activate/:token)",
  "Portal: Home (/portal/:firm)",
  "Portal: the case (/portal/:firm/cases/:id)",
  "Portal: page not found (/portal/:firm/*)",
  "Portal: Sign in (/portal/:firm/sign-in)",
  "Portal: Forgot password (/portal/:firm/forgot-password)",
] as const;

if (process.argv[2] === undefined) { console.log("usage: check_pl11_a11y.ts <port> <database> (an isolated copy)"); process.exit(2); }
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
const one = (q: string) => (sql(q) ?? "").split("\n")[0].trim();
const keysOut: string[] = [`# PL-11 keyboard walk (tab stops in order), ${new Date().toISOString().slice(0, 10)}, ${BASE}`];

// ------------------------------------------------------------------------------------------------ the checks on one page
type Axe = Awaited<ReturnType<InstanceType<typeof AxeBuilder>["analyze"]>>;
const fmt = (r: Axe, impacts: string[]) => r.violations.filter((v) => impacts.includes(v.impact ?? "")).map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" , ")}`);

/** The focused element, read in the page: written as a string so the bundler adds no helper names inside it. */
const STOP_JS = String.raw`(() => {
  var el = document.activeElement;
  if (!el || el === document.body) return null;
  if (el.hasAttribute("data-pl11-stop")) return { wrapped: true };
  el.setAttribute("data-pl11-stop", "");
  var lab = el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null;
  var name = (el.getAttribute("aria-label") || (lab && lab.textContent) || el.innerText || el.getAttribute("placeholder") || el.getAttribute("title") || el.getAttribute("name") || "").replace(/\s+/g, " ").trim().slice(0, 60);
  var tag = el.tagName.toLowerCase() + (el.getAttribute("role") ? "[" + el.getAttribute("role") + "]" : "");
  var r = el.getBoundingClientRect();
  var visible = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  /* Five points of the focused box; each covered when the topmost element there is inside a fixed or sticky box that
     does not hold the focused element. */
  var coverer = function (x, y) {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return "off-screen";
    var top = document.elementFromPoint(x, y);
    if (!top || el.contains(top) || top.contains(el)) return null;
    for (var n = top; n && n !== document.body; n = n.parentElement) {
      var pos = getComputedStyle(n).position;
      if ((pos === "fixed" || pos === "sticky") && !n.contains(el)) return n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (n.className && typeof n.className === "string" ? "." + n.className.split(" ").slice(0, 2).join(".") : "");
    }
    return null;
  };
  var pts = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [r.left + r.width / 2, r.top + r.height / 2]];
  var covers = pts.map(function (q) { return coverer(q[0], q[1]); });
  var hiddenBy = visible && covers.every(function (c) { return c && c !== "off-screen"; }) ? covers[4] : null;
  return { label: tag + ' "' + name + '"', visible: visible, hiddenBy: hiddenBy };
})()`;

/** The keyboard walk: Tab from the top; each stop's name, whether it is visible, and whether a fixed or sticky element
 *  that does not hold it covers it entirely (2.4.11, "not entirely hidden"). */
async function walk(p: Page): Promise<{ stops: string[]; hidden: string[]; invisible: string[] }> {
  await p.evaluate(() => { document.querySelectorAll("[data-pl11-stop]").forEach((e) => e.removeAttribute("data-pl11-stop")); (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
  // The walk starts at the top of the page: a stand-in start point, first in <body>, focused then removed (Chrome otherwise
  // starts Tab from the last element focused, mid-page).
  await p.evaluate(() => { const m = document.createElement("span"); m.id = "pl11-start"; m.tabIndex = -1; document.body.prepend(m); m.focus(); });
  const stops: string[] = [], hidden: string[] = [], invisible: string[] = [];
  for (let i = 0; i < MAX_STOPS; i++) {
    await p.keyboard.press("Tab");
    if (i === 0) await p.evaluate(() => document.getElementById("pl11-start")?.remove());
    const s = await p.evaluate(STOP_JS) as { wrapped?: true; label: string; visible: boolean; hiddenBy: string | null } | null;
    if (!s) continue;
    if (s.wrapped) break;   // focus came back to a stop already walked: the whole page is done
    stops.push(s.label);
    if (!s.visible) invisible.push(s.label);
    if (s.hiddenBy) hidden.push(`${s.label} under ${s.hiddenBy}`);
  }
  return { stops, hidden, invisible };
}

/** One page at both widths: axe (A1), the keyboard walk (A2, A3). `ready` waits until the page has drawn its content. */
const walked = new Set<string>();
async function page(p: Page, name: string, ready: (p: Page) => Promise<unknown>) {
  if (ONLY && !ONLY.test(name)) return;
  walked.add(name);
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: w === 375 ? 812 : 900 });
    await ready(p);
    await p.waitForTimeout(300);
    // Review r1 nit: the page drew its own content, not the app's Not found or an error (only the portal's own Not found
    // page is meant to show one).
    if (w === WIDTHS[0]) {
      const wrong = await p.evaluate(() => !!document.querySelector("[data-not-found], [data-route-error], [data-error-page]"));
      ok(`PL-11 setup: ${name} shows its own content, not Not found or an error`, !wrong || /not found/i.test(name));
    }
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    const bad = fmt(r, ["serious", "critical"]);
    ok(`PL-11 A1: ${name} at ${w} px: axe finds no serious or critical WCAG 2.2 A/AA violation`, bad.length === 0, bad.join(" | ") || undefined);
    const minor = fmt(r, ["minor", "moderate"]);
    if (minor.length) console.log(`      note ${name} at ${w} px (minor/moderate, listed, not failing): ${minor.join(" | ")}`);
    // Breaker r1 M1: dark mode comes on by itself for anyone whose system asks for it (index.html sets data-theme), so
    // the same axe pass runs on the dark theme too.
    const was = await p.evaluate(() => { const t = document.documentElement.dataset.theme ?? "light"; document.documentElement.dataset.theme = "dark"; return t; });
    await p.waitForTimeout(200);
    const rd = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, was);
    const badDark = fmt(rd, ["serious", "critical"]);
    ok(`PL-11 A1: ${name} at ${w} px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation`, badDark.length === 0, badDark.join(" | ") || undefined);
    // A toast (bottom corner, gone after 4.5 s, 9 s for an error) can sit over a control for those seconds: listed as a
    // known exception on /accessibility; the walk starts once the stack is empty (a timeout here throws).
    await p.waitForFunction(() => (document.querySelector("[data-toaster]")?.children.length ?? 0) === 0, undefined, { timeout: 15_000 });
    const k = await walk(p);
    ok(`PL-11 A2: ${name} at ${w} px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), ${k.stops.length} tab stops`, k.hidden.length === 0 && k.stops.length > 0, k.hidden.join(" | ") || (k.stops.length ? undefined : "no tab stop at all"));
    ok(`PL-11 A3: ${name} at ${w} px: every tab stop is a visible element`, k.invisible.length === 0, k.invisible.join(" | ") || undefined);
    keysOut.push(`\n## ${name} (${w} px): ${k.stops.length} stops`, ...k.stops.map((s, i) => `${i + 1}. ${s}`));
  }
  await p.setViewportSize({ width: 1440, height: 900 });
}

/** A4: a field a client types a code or password into accepts a paste. */
async function pasteable(p: Page, selector: string, what: string) {
  const r = await p.locator(selector).first().evaluate((el) => {
    const dt = new DataTransfer(); dt.setData("text/plain", "123456");
    const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return { prevented: ev.defaultPrevented, autocomplete: el.getAttribute("autocomplete") };
  }).catch((e) => ({ prevented: true, autocomplete: `not found: ${String(e).slice(0, 80)}` }));
  ok(`PL-11 A4: ${what} accepts a paste (3.3.8): no paste handler cancels it, autocomplete is not "off"`, !r.prevented && r.autocomplete !== "off", r);
}

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = one(`select id from platform_firm where key = 'sample-firm'`);
const ownerId = one(`select id from platform_staff where actor_id = 'user-R'`);
ok("PL-11 setup: the Sample firm and its front office are seeded", !!firmId && !!ownerId && fo.failed.length === 0, fo.failed);
// A prospect (Sample), as J-61 writes one: an engaged lead, a prospect in its first stage.
const pid = one(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmId}', 'ClientPl${run}', 'Sample', 'pl11.${run}@example.com', 'test', now()) returning id`);
one(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
const prospectId = one(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
  select gen_random_uuid(), '${firmId}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmId}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
one(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${prospectId}'`);
ok("PL-11 setup: a Sample prospect", /^[0-9a-f-]{36}$/.test(prospectId), prospectId);
one(`update fo_retainer_template set active = false where firm_id = '${firmId}'`);   // re-runnable: one active template
// A case (Sample) on the configured checkpoint, prepared so it holds its forms and a filing.
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const vv = comboId("vv.single")!;
const f = await firms(), officer = f.officer ?? OFFICER;
const kase = await openCase(vv, [{ role: "principal", name: `Sample Access ${run}`, dob: yearsAgo(40) }], f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined, `PL11-${run}`);
await prepare(kase.id, officer);
ok("PL-11 setup: a Sample case, prepared", !!kase.id, kase.id);
// A won client with a case (J-62's fixture, by the API): engaged, conflict-checked, converted; the client appears by itself.
const staffToken = async (actorId: string) => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const t = ((await r.json().catch(() => ({}))) as { token?: string }).token;
  if (!t) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  return t;
};
const OWNER = await staffToken("user-R");
const api = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${OWNER}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: any = null; try { j = JSON.parse(text); } catch { /* not JSON */ }   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
  return { status: r.status, body: j, text };
};
const service = one(`select id from fo_service where firm_id = '${firmId}' and combination_id = '${vv}'`)
  || one(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${firmId}', 'Sample service', '${vv}', 900, 'seed:pl11') returning id`);
one(`insert into msg_firm (firm_id) values ('${firmId}') on conflict do nothing`);
const portalEmail = `pl11.portal.${run}@example.org`;
const pp = one(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmId}', 'Portal', 'Sample', '${portalEmail}', 'seed:pl11', now()) returning id`);
const plead = one(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${pp}', 'MANUAL', 'Phone call', '${ownerId}', '${service}', 'seed:pl11', now()) returning id`);
const pprospect = (await api("POST", `/front-office/leads/${plead}/engage`)).body?.id as string;
await api("POST", "/front-office/conflict-checks", { prospectId: pprospect, requestId: crypto.randomUUID(), result: "NO_CONFLICT" });
await api("POST", `/front-office/prospects/${pprospect}/convert`, {});
let portalClient = "";
await until(async () => !!(portalClient = one(`select id from case_client where prospect_id = '${pprospect}'`)), 20_000);
ok("PL-11 setup: a won client for the portal (engaged, checked, converted)", !!portalClient, { pprospect, portalClient });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const context = async (opts: { staff?: string; actor?: string } = {}): Promise<{ ctx: BrowserContext; p: Page }> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());   // no processor or vendor call
  if (opts.staff && !(await signInStaff(ctx, BASE, opts.staff))) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  if (opts.actor) await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), opts.actor);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return { ctx, p };
};
const h1 = (name?: string | RegExp) => (p: Page) => p.getByRole("heading", { level: 1, ...(name ? { name } : {}) }).first().waitFor({ timeout: 30_000 });
const sel = (s: string) => (p: Page) => p.locator(s).first().waitFor({ timeout: 30_000 });

try {
  // ---------------------------------------------------------------------------------------------- public pages
  const pub = await context();
  await pub.p.goto(`${BASE}/pricing`); await page(pub.p, "Pricing (/pricing)", h1());
  await pub.p.goto(`${BASE}/sign-up`); await page(pub.p, "Sign up (/sign-up)", h1());
  await pub.p.goto(`${BASE}/trust`); await page(pub.p, "Trust, public (/trust)", h1());
  // A5: the statement.
  await pub.p.goto(`${BASE}/accessibility`);
  const stmt = await pub.p.locator("[data-a11y-statement]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const asOf = stmt ? await pub.p.locator("[data-a11y-asof]").innerText() : "";
  const exceptions = stmt ? await pub.p.locator("[data-a11y-exception]").count() : 0;
  ok("PL-11 A5: /accessibility is public: its h1 \"Accessibility statement\", its \"As of\" date and at least one known exception",
    stmt && (await pub.p.getByRole("heading", { level: 1, name: "Accessibility statement" }).count()) === 1 && /As of \d{1,2} [A-Z][a-z]+ \d{4}/.test(asOf) && exceptions >= 1, { asOf, exceptions });
  await page(pub.p, "Accessibility statement (/accessibility)", h1("Accessibility statement"));
  await pub.p.goto(`${BASE}/pricing`); await pub.p.locator('[data-footer-link="/accessibility"]').click();
  ok("PL-11 A5: the public footer links to /accessibility, in the same tab", await pub.p.waitForURL(/\/accessibility$/, { timeout: 15_000 }).then(() => true, () => false) && pub.ctx.pages().length === 1);
  // Breaker r1 m2: from the footer at the end of a long page, on a phone, the statement opens at its top.
  await pub.p.setViewportSize({ width: 375, height: 812 });
  await pub.p.goto(`${BASE}/pricing`); await pub.p.locator('[data-footer-link="/accessibility"]').scrollIntoViewIfNeeded(); await pub.p.locator('[data-footer-link="/accessibility"]').click();
  await pub.p.getByRole("heading", { level: 1, name: "Accessibility statement" }).waitFor({ timeout: 15_000 }); await pub.p.waitForTimeout(300);
  const topY = await pub.p.evaluate(() => [window.scrollY, document.getElementById("a11y-h")!.getBoundingClientRect().top]);
  ok("PL-11 A5: at 375 px, the footer's link opens the statement at its top, its heading on screen", topY[0] === 0 && topY[1] >= 0 && topY[1] < 812, topY);
  await pub.p.goto(`${BASE}/accessibility#a11y-known`); await pub.p.locator("[data-a11y-exception]").first().waitFor({ timeout: 15_000 }); await pub.p.waitForTimeout(300);
  const knownTop = await pub.p.evaluate(() => document.getElementById("a11y-known")!.getBoundingClientRect().top);
  ok("PL-11 A5: /accessibility#a11y-known opens at its Known exceptions", knownTop >= 0 && knownTop < 812, knownTop);
  await pub.p.setViewportSize({ width: 1440, height: 900 });
  const st200 = (await fetch(`${BASE}/accessibility`)).status;
  ok("PL-11 A5: GET /accessibility answers 200", st200 === 200, st200);

  // ---------------------------------------------------------------------------------------------- the firm's screens (the Owner)
  const st = await context({ staff: "user-R" }); const p = st.p;
  await p.goto(`${BASE}/home`); await page(p, "Home (/home)", h1());
  await p.goto(`${BASE}/front-office/pipeline`); await page(p, "Pipeline (/front-office/pipeline)", h1());
  await p.goto(`${BASE}/platform/trust`); await page(p, "My account › Trust (/platform/trust)", h1());
  // A retainer, by screens as J-61 makes one: a template, a cleared conflict check, Prepare, Send.
  await p.goto(`${BASE}/front-office/settings/retainer-templates`);
  await p.getByRole("heading", { name: "Retainer templates" }).waitFor({ timeout: 30_000 });
  const dl = p.waitForEvent("download"); await p.getByRole("button", { name: "Download a starter template" }).click();
  const starter = await (await dl).path();
  await p.getByRole("button", { name: "Upload template" }).click();
  const up = p.getByRole("dialog", { name: "Upload template" });
  await up.getByLabel("Name").fill(`Access retainer ${run}`); await up.getByLabel("Template file (.docx)").setInputFiles(starter);
  await up.getByRole("button", { name: "Upload template" }).click(); await up.waitFor({ state: "detached", timeout: 15_000 });
  await p.goto(`${BASE}/front-office/prospects/${prospectId}`);
  await page(p, "Prospect (/front-office/prospects/:id)", sel("[data-conflict-panel]"));
  await p.locator("[data-conflict-panel]").getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
  const check = p.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 });
  await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
  await p.locator("[data-retainer-card]").getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
  const prep = p.getByRole("dialog", { name: "Prepare retainer" });
  await prep.getByLabel("Template").locator("option", { hasText: `Access retainer ${run}` }).waitFor({ state: "attached", timeout: 10_000 });
  await prep.getByLabel("Template").selectOption({ label: `Access retainer ${run} (version 1)` });   // the firm may hold other templates (the demo seed's "Standard retainer", QA-1082): choose this one
  await prep.getByRole("button", { name: "Prepare retainer" }).click();
  await p.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await p.locator("[data-retainer-status]").waitFor({ timeout: 15_000 });
  await page(p, "Retainer (/front-office/retainers/:id)", sel("[data-retainer-status]"));
  await p.getByLabel("Fee 1: amount").fill("1500");
  await p.getByRole("button", { name: /^Save as version \d+$/ }).click();
  await p.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
  await p.locator("[data-check-and-send]").click(); const s = p.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor();
  await s.getByRole("button", { name: /^Send to / }).click(); await p.locator("[data-retainer-status]").filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 });
  // The portal client's record (the Owner invites them from Portal access, as J-62).
  await p.goto(`${BASE}/clients/${portalClient}`);
  await page(p, "Client record (/clients/:id)", sel("[data-portal-access]"));
  await p.locator("[data-offer-card]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  if (await p.locator("[data-open-case]").count()) await p.locator("[data-open-case]").click();
  await until(async () => one(`select count(*) from runtime_case where client_id = '${portalClient}'`) === "1", 30_000);
  const portalCase = one(`select id from runtime_case where client_id = '${portalClient}'`);
  await p.goto(`${BASE}/clients/${portalClient}`);
  await p.waitForFunction(() => document.querySelector("[data-portal-access]")?.getAttribute("data-portal-access") === "NOT_INVITED", undefined, { timeout: 30_000 });
  await p.locator('[data-portal-access] [data-action="invite"]').click({ timeout: 30_000 });
  await p.waitForFunction(() => document.querySelector("[data-portal-access]")?.getAttribute("data-portal-access") === "PENDING_ACTIVATION", undefined, { timeout: 20_000 });

  // ---------------------------------------------------------------------------------------------- the client's signing link
  const inboxLink = async (address: string, re: RegExp) => {
    let link: string | undefined;
    await until(async () => {
      const mails = ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: { body: string }[] }).messages ?? [];
      link = mails.flatMap((m) => m.body.match(re) ?? [])[0]; return !!link;
    }, 30_000);
    return link;
  };
  const signLink = await inboxLink(`pl11.${run}@example.com`, /https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/g);
  ok("PL-11 setup: the client's email holds the signing link", !!signLink);
  if (signLink) {
    // All three steps of the signing page (review r1 I1): send a code, type it (paste), agree to sign electronically.
    const c = await context(); await c.p.goto(`${BASE}${new URL(signLink).pathname}`);
    await page(c.p, "Client signs, step 1 (/sign/:token)", sel('[data-sign-state="waiting"]'));
    const signAddress = `pl11.${run}@example.com`;
    const mailsBefore = ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(signAddress)}`)).json().catch(() => ({}))) as { messages?: unknown[] }).messages?.length ?? 0;
    await c.p.getByRole("button", { name: "Send me a code" }).click({ timeout: 30_000 });
    const codeShown = await c.p.getByLabel("Code from the email").waitFor({ timeout: 15_000 }).then(() => true, () => false);
    ok("PL-11 setup: the signing page asks for the code from the email after \"Send me a code\"", codeShown);
    if (codeShown) {
      await page(c.p, "Client signs, the code (/sign/:token)", (p) => p.getByLabel("Code from the email").waitFor({ timeout: 30_000 }));
      await pasteable(c.p, 'input[autocomplete="one-time-code"]', "The signing page: the code field");
      let code = "";
      await until(async () => {
        const all = ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(signAddress)}`)).json().catch(() => ({}))) as { messages?: { subject?: string; body: string }[] }).messages ?? [];
        const m = all.slice(0, Math.max(0, all.length - mailsBefore)).find((x) => /code/i.test(`${x.subject ?? ""} ${x.body}`));
        code = m?.body.match(/\b(\d{6})\b/)?.[1] ?? ""; return !!code;
      }, 15_000);
      await c.p.getByLabel("Code from the email").fill(code); await c.p.getByRole("button", { name: "Confirm code" }).click();
      const consent = await c.p.getByRole("checkbox").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
      ok("PL-11 setup: the emailed code opens the consent step", !!code && consent, { code: !!code, consent });
      if (consent) await page(c.p, "Client signs, agree to sign electronically (/sign/:token)", (p) => p.getByRole("checkbox").first().waitFor({ timeout: 30_000 }));
    }
  }

  // ---------------------------------------------------------------------------------------------- the case and set-up screens
  const cs = await context({ actor: officer });
  await cs.p.goto(`${BASE}/cases/${kase.id}`); await page(cs.p, "Case (/cases/:id)", h1());
  // Breaker r1 m1 (2.4.3): closing the Case team dialog puts focus back on "Case team", so the next Tab goes on from there.
  await caseDetails.openCaseDetails(cs.p);
  await cs.p.locator("[data-case-team-open]").first().click();
  const team = cs.p.getByRole("dialog", { name: "Case team" }); await team.waitFor({ timeout: 15_000 });
  await cs.p.keyboard.press("Escape"); await team.waitFor({ state: "detached", timeout: 10_000 });
  const back = await cs.p.waitForFunction(() => document.activeElement?.hasAttribute("data-case-team-open") === true, undefined, { timeout: 5_000 }).then(() => true, () => false);
  ok("PL-11 A2: the case's Case team dialog, closed with Escape, puts focus back on \"Case team\" (2.4.3)", back, await cs.p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  await cs.p.locator("[data-case-team-open]").first().click(); await team.waitFor({ timeout: 15_000 });
  await team.getByRole("button", { name: "Close", exact: true }).last().click(); await team.waitFor({ state: "detached", timeout: 10_000 });
  const back2 = await cs.p.waitForFunction(() => document.activeElement?.hasAttribute("data-case-team-open") === true, undefined, { timeout: 5_000 }).then(() => true, () => false);
  ok("PL-11 A2: the Case team dialog, closed with its Close button, puts focus back on \"Case team\" (2.4.3)", back2, await cs.p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  // UI-9 (review I2): the case page is tabs now, each its own address and only its own panels drawn: each tab is walked
  // (axe light and dark, 2.4.11, at 1440 and 375) as main's one long page was.
  for (const [slug, label] of [["people", "People"], ["documents", "Documents"], ["forms", "Forms"], ["findings", "Review"], ["submission", "Submission and fees"], ["notes", "Notes"]] as const) {
    await cs.p.goto(`${BASE}/cases/${kase.id}/${slug}`);
    await page(cs.p, `Case, ${label} tab (/cases/:id/${slug})`, (p) => p.locator("[data-case-tab-panel]:not([hidden]) h2").first().waitFor({ timeout: 60_000 }));
  }
  const clientActor = one(`select client_actor_id from runtime_case where id = '${kase.id}'`);
  const cl = await context({ actor: clientActor });
  await cl.p.goto(`${BASE}/cases/${kase.id}/questionnaire`); await page(cl.p, "Client questionnaire (/cases/:id/questionnaire)", h1());
  const au = await context({ actor: AUTHOR });
  await au.p.goto(`${BASE}/c/${vv}`); await page(au.p, "Combination, release pin (/c/:id)", h1());

  // ---------------------------------------------------------------------------------------------- the client's own link (/link)
  const partner = (await call("POST", `/runtime/cases/${kase.id}/people`, { role: "spouse_or_partner", displayName: `Sample Partner PL11 ${run}` }, officer)).body?.subject_id as string;
  await call("PUT", `/runtime/cases/${kase.id}/answers/${partner}/person.date_of_birth`, { value: yearsAgo(38), expectedId: null }, officer);
  const ADDRESS = `partner.pl11.${run}@example.com`;
  await call("POST", `/runtime/cases/${kase.id}/people/${partner}/link`, { address: ADDRESS }, clientActor);
  const linkInbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(ADDRESS)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const linkUrl = (await linkInbox()).find((x) => x.kind === "link")?.link ?? "";
  const ltok = /#t=([A-Za-z0-9_-]{43})/.exec(linkUrl)?.[1] ?? "";
  ok("PL-11 setup: the partner's own link is sent", !!ltok, linkUrl);
  // The link's first page (send me a code, then type it), opened from the email as the person would.
  const lc = await context();
  await lc.p.goto(`${BASE}/link#t=${ltok}`);
  await page(lc.p, "The client's link, before the code (/link)", h1());
  const sendCode = lc.p.getByRole("button", { name: /code/i }).first();
  if (await sendCode.waitFor({ timeout: 30_000 }).then(() => true, () => false)) {
    await sendCode.click();
    const codeField = lc.p.locator('input[autocomplete="one-time-code"], input[inputmode="numeric"]').first();
    if (await codeField.waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
      await page(lc.p, "The client's link, type the code (/link)", h1());
      await pasteable(lc.p, 'input[autocomplete="one-time-code"], input[inputmode="numeric"]', "The client's link: the code field");
    } else ok("PL-11 A4: the client's link shows a code field after \"send the code\"", false);
  } else ok("PL-11 setup: the client's link offers to send a code (review r1 I2: never skipped in silence)", false);
  await call("POST", "/link/code/send", { token: ltok }, null);
  const lcode = (/code is (\d{3}) (\d{3})/.exec((await linkInbox()).filter((x) => x.kind === "code").at(-1)?.body ?? "") ?? []).slice(1).join("");
  const lsession = ((await call("POST", "/link/code", { token: ltok, code: lcode }, null)).body?.session as string) ?? "";
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${lsession}` } });
  ok("PL-11 setup: the partner's own link, opened with its code", !!partner && !!lsession, { partner, session: !!lsession });
  const lk = await context();
  await lk.ctx.addInitScript((v) => { try { sessionStorage.setItem("xr-link-session", v); } catch { /* private window */ } }, JSON.stringify({ session: lsession, case_id: kase.id, subject_id: partner }));
  await lk.p.goto(`${BASE}/link`); await page(lk.p, "The client's link, their questions (/link)", h1());

  // ---------------------------------------------------------------------------------------------- the client portal
  const activate = await inboxLink(portalEmail, /\/portal\/sample-firm\/activate\/[A-Za-z0-9_-]{20,}/g);
  ok("PL-11 setup: the portal invitation holds its activation link", !!activate, activate);
  const pc = await context();
  if (activate) {
    await pc.p.goto(`${BASE}${activate}`);
    await page(pc.p, "Portal: Set up your portal (/portal/:firm/activate/:token)", h1("Set up your portal"));
    await pasteable(pc.p, "[data-password-field]", "Portal set-up: the password field");
    await pc.p.locator("[data-password-field]").fill("a sample twelve chars"); await pc.p.locator("[data-portal-submit]").click();
    await page(pc.p, "Portal: Home (/portal/:firm)", sel('[data-portal-cases]:not([data-portal-cases="loading"])'));
    ok("PL-11 setup: the portal client's case is open (review r1 I2: never skipped in silence)", !!portalCase, portalCase);
    if (portalCase) { await pc.p.goto(`${BASE}/portal/sample-firm/cases/${portalCase}`); await page(pc.p, "Portal: the case (/portal/:firm/cases/:id)", h1()); }
    await pc.p.goto(`${BASE}/portal/sample-firm/nope`); await page(pc.p, "Portal: page not found (/portal/:firm/*)", h1());
  }
  const ps = await context();
  await ps.p.goto(`${BASE}/portal/sample-firm/sign-in`); await page(ps.p, "Portal: Sign in (/portal/:firm/sign-in)", h1("Sign in to your portal"));
  await pasteable(ps.p, "[data-password-field]", "Portal sign-in: the password field");
  await ps.p.goto(`${BASE}/portal/sample-firm/forgot-password`); await page(ps.p, "Portal: Forgot password (/portal/:firm/forgot-password)", h1());

  // ---------------------------------------------------------------------------------------------- A6: the mutation, every run
  await ps.p.goto(`${BASE}/portal/sample-firm/sign-in`); await h1("Sign in to your portal")(ps.p);
  await ps.p.evaluate(() => {
    const el = document.querySelector("[data-portal-email]") as HTMLElement | null;
    if (!el) return;
    el.removeAttribute("aria-label"); el.removeAttribute("aria-labelledby"); el.removeAttribute("title"); el.removeAttribute("placeholder");
    document.querySelectorAll(`label[for="${el.id}"]`).forEach((l) => l.remove());
    el.closest("label")?.replaceWith(el);
  });
  const mut = await new AxeBuilder({ page: ps.p }).withTags(TAGS).analyze();
  ok("PL-11 A6: mutation: the sign-in's email field with its label removed → the same axe pass finds a critical \"label\" violation (the journey fails)",
    mut.violations.some((v) => v.id === "label" && v.impact === "critical"), fmt(mut, ["serious", "critical"]));

  ok("PL-11: no page error in the browser", errors.length === 0, errors.slice(0, 3));
  // Review r1 I2: every page was walked: PAGES_WALKED names each, at both widths (a skipped page fails here).
  ok(`PL-11: all ${PAGES_WALKED.length} pages were opened and checked at both widths`, ONLY !== null || (PAGES_WALKED.every((n) => walked.has(n)) && walked.size === PAGES_WALKED.length), PAGES_WALKED.filter((n) => !walked.has(n)));
} finally {
  if (process.env.KEYS) writeFileSync(process.env.KEYS, keysOut.join("\n") + "\n");
  await browser.close(); await db.$disconnect();
}
process.exit(summary());
