// PL-9 part 1 (CR-353; research G10; BACKLOG row PL-9): "?" help on the demo screens and the help centre at /help. Done when,
// word for word as the checks below:
//   H1 "a check fails when a demo-script screen has no help entry"  the demo-script screens (DEMO below: the research's 10
//      screens plus the row's trust and release pin, while DEMO-SCRIPT is not on main) each have an entry in
//      web/src/modules/platform/help/help-entries.ts and their "?" placed in their own file (mutation: remove one → fails).
//   H2 "no help text names an immigration value"  no digit, sum of money, form or program code in any entry (P-170); each
//      entry is 2 to 5 sentences and one link, and every link is an address the app routes.
//   H3 "a browser check opens each demo-script screen and finds a labelled "?" that opens its help (Escape closes, focus
//      returns)"  at 1440 px, as the person who uses that screen; axe (WCAG 2.2 A/AA) on each open help panel.
//   H4 "/help lists every entry and each link answers 200"  the help centre, public, axe clean; each link's GET answers 200.
// Sample values only; US$0, no model call, no live mail. The browser part needs an isolated copy (never :4400):
//   zsh studio/tools/isolated.sh screens_pl9 4446 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pl9_help.ts 4446 xr_studio_screens_pl9
import "reflect-metadata";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { HELP, IMMIGRATION_VALUE } from "../web/src/modules/platform/help/help-entries.ts";
import { AUTHOR, call, firms, until, OFFICER, openCase, PORT, DB, prepare, run, signInStaff, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { ok, summary } = recorder();
const WEB = join(import.meta.dirname, "..", "web", "src");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** The demo-script screens and the help each must carry: [help id, the file that places its "?", the screen in words]. */
const DEMO: [string, string, string][] = [
  ["pricing", "modules/platform/signup/pricing-page.tsx", "1 Pricing"],
  ["sign-up", "modules/platform/signup/signup-page.tsx", "2 Sign up"],
  ["home-needs-you", "modules/platform/home/home-page.tsx", "3 Home"],
  ["pipeline", "modules/front-office/sales/pipeline-page.tsx", "4 Pipeline"],
  ["conflict-check", "modules/front-office/compliance/conflict/conflict-panel.tsx", "5 Prospect, conflict check"],
  ["retainer-check", "modules/front-office/retainers/retainer-page.tsx", "6 Retainer (the Code's items)"],
  ["client-sign", "modules/front-office/public-sign/sign-page.tsx", "7 Client signs by one link"],
  ["case-overview", "runtime/case-overview.tsx", "8 Case"],
  ["questionnaire", "runtime/questionnaire.tsx", "9 Client questionnaire"],
  ["your-questions", "runtime/questionnaire.tsx", "9 The client's own link (/link)"],
  ["form-status", "runtime/forms.tsx", "10 Forms filled (form status)"],
  ["submission", "runtime/submission.tsx", "10 Submission recorded"],
  ["release-pin", "pages/combination.tsx", "Set-up: release pin"],
  ["trust", "modules/platform/trust/trust-page.tsx", "Trust"],
];

// ------------------------------------------------------------------------------------------------ H1, H2 (no server)
const ids = new Set(HELP.map((e) => e.id));
ok("PL-9 H1: the help list has no id twice", ids.size === HELP.length, HELP.map((e) => e.id));
for (const [id, file, screen] of DEMO) {
  ok(`PL-9 H1: demo screen "${screen}" has a help entry "${id}"`, ids.has(id));
  const src = readFileSync(join(WEB, file), "utf8");
  ok(`PL-9 H1: demo screen "${screen}" places its "?" (<HelpTip id="${id}" /> in ${file})`, src.includes(`<HelpTip id="${id}" />`) || new RegExp(`<HelpTip id=\\{[^}]*"${id}"[^}]*\\} />`).test(src));
}
/** Every address the app routes: App.tsx's (APP_ROUTES in modules.tsx, read as text: it uses Vite's import.meta.glob) and
 *  each module's routes.tsx, as patterns. */
const APP_ROUTES = [...(readFileSync(join(WEB, "modules.tsx"), "utf8").match(/APP_ROUTES = \[([\s\S]*?)\] as const/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
ok("PL-9 H2: App.tsx's addresses are read (APP_ROUTES)", APP_ROUTES.includes("/cases/*") && APP_ROUTES.includes("/releases"), APP_ROUTES.length);
const modulePaths = readdirSync(join(WEB, "modules"), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_"))
  .flatMap((d) => { try { return [...readFileSync(join(WEB, "modules", d.name, "routes.tsx"), "utf8").matchAll(/path: "([^"]+)"/g)].map((m) => m[1]); } catch { return []; } });
const routed = (to: string) => [...APP_ROUTES, ...modulePaths].some((p) => new RegExp(`^${p.replace(/\/\*$/, "(/.*)?").replace(/:[^/]+/g, "[^/]+")}$`, "i").test(to.split(/[?#]/)[0]));
ok("PL-9 H4: /help is an address the app routes", routed("/help"));
for (const e of HELP) {
  const all = [e.title, e.where, ...e.sentences, e.link.label].join(" ");
  ok(`PL-9 H2: "${e.id}" names no immigration value (no number, sum, form or program code)`, !IMMIGRATION_VALUE.test(all), all.match(IMMIGRATION_VALUE)?.[0]);
  ok(`PL-9 H2: "${e.id}" is 2 to 5 sentences, each one sentence ending in a full stop`, e.sentences.length >= 2 && e.sentences.length <= 5 && e.sentences.every((s) => /^[A-Z].*\.$/.test(s) && !/\.\s+[A-Z]/.test(s)), e.sentences);
  ok(`PL-9 H2: "${e.id}" has one link, in the app, to an address it routes (${e.link.to})`, e.link.to.startsWith("/") && !e.link.to.startsWith("//") && routed(e.link.to));
}
// The mutation itself (remove one entry from HELP → H1 fails, exit 1) is run by hand and its output is in the PR body.

if (process.argv[2] === undefined) { console.log("(no port given: the browser part H3, H4 is skipped)"); process.exit(summary()); }
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }

// ------------------------------------------------------------------------------------------------ setup (Sample)
const BASE = `http://localhost:${PORT}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const one = (q: string) => (sql(q) ?? "").split("\n")[0].trim();
const firmId = one(`select id from platform_firm where key = 'sample-firm'`);
const ownerId = one(`select id from platform_staff where actor_id = 'user-R'`);
ok("PL-9 setup: the Sample firm and its front office are seeded", !!firmId && !!ownerId && fo.failed.length === 0, fo.failed);
// A prospect (Sample), as J-61 writes one: an engaged lead, a prospect in its first stage.
const pid = one(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmId}', 'ClientPl${run}', 'Sample', 'pl9.${run}@example.com', 'test', now()) returning id`);
one(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
const prospectId = one(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
  select gen_random_uuid(), '${firmId}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmId}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
one(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${prospectId}'`);
ok("PL-9 setup: a Sample prospect", /^[0-9a-f-]{36}$/.test(prospectId), prospectId);
one(`update fo_retainer_template set active = false where firm_id = '${firmId}'`);   // re-runnable: one active template
// A case (Sample) on the configured checkpoint, prepared so it holds its forms and a filing.
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const vv = comboId("vv.single")!;
const f = await firms(), officer = f.officer ?? OFFICER;
const kase = await openCase(vv, [{ role: "principal", name: `Sample Help ${run}`, dob: yearsAgo(40) }], f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined, `PL9-${run}`);
await prepare(kase.id, officer);
ok("PL-9 setup: a Sample case, prepared", !!kase.id, kase.id);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const context = async (opts: { staff?: boolean; actor?: string } = {}): Promise<{ ctx: BrowserContext; p: Page }> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());   // no processor or vendor call
  if (opts.staff && !(await signInStaff(ctx, BASE, "user-R"))) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  if (opts.actor) await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), opts.actor);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return { ctx, p };
};

/** H3 on one screen: the labelled "?" is there, opens its help, Escape closes it and focus is back on the "?". */
async function tip(p: Page, id: string, screen: string) {
  const e = HELP.find((h) => h.id === id)!;
  const btn = p.getByRole("button", { name: `Help: ${e.title}`, exact: true });
  const found = await btn.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok(`PL-9 H3: ${screen} shows a "?" labelled "Help: ${e.title}"`, found && (await btn.getAttribute("data-help-tip")) === id);
  if (!found) return;
  await btn.click();
  const panel = p.getByRole("dialog", { name: e.title });
  const opened = await panel.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const text = opened ? (await panel.innerText()).replace(/\s+/g, " ") : "";
  ok(`PL-9 H3: ${screen}: the "?" opens its help (every sentence, its link, All help topics)`, opened && e.sentences.every((s) => text.includes(s)) && (await panel.getByRole("link", { name: e.link.label }).count()) === 1 && (await panel.getByRole("link", { name: "All help topics" }).getAttribute("href")) === `/help#${id}`);
  const links = opened ? await panel.locator("a[target]").count() : -1;
  ok(`PL-9 H3: ${screen}: the help's links open in the same tab (P-993 (1))`, links === 0, links);
  if (opened) {
    const r = await new AxeBuilder({ page: p }).include('[role="dialog"]').withTags(TAGS).analyze();
    ok(`PL-9 H3: ${screen}: axe finds no WCAG A/AA violation in the open help`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
  }
  await p.keyboard.press("Escape");
  const closed = await panel.waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const back = await btn.evaluate((b) => b === document.activeElement);
  ok(`PL-9 H3: ${screen}: Escape closes the help and focus returns to its "?"`, closed && back, { closed, back });
}

try {
  // ---------------------------------------------------------------------------------------------- public screens
  const pub = await context();
  await pub.p.goto(`${BASE}/pricing`); await tip(pub.p, "pricing", "Pricing");
  await pub.p.goto(`${BASE}/sign-up`); await tip(pub.p, "sign-up", "Sign up");

  // ---------------------------------------------------------------------------------------------- the firm's screens (the Owner)
  const st = await context({ staff: true }); const p = st.p;
  await p.goto(`${BASE}/home`); await tip(p, "home-needs-you", "Home");
  await p.goto(`${BASE}/front-office/pipeline`); await tip(p, "pipeline", "Pipeline");
  await p.goto(`${BASE}/platform/trust`); await tip(p, "trust", "Trust");
  // A retainer, by screens as J-61 makes one: a template, a cleared conflict check, Prepare, Send.
  await p.goto(`${BASE}/front-office/settings/retainer-templates`);
  await p.getByRole("heading", { name: "Retainer templates" }).waitFor({ timeout: 30_000 });
  const dl = p.waitForEvent("download"); await p.getByRole("button", { name: "Download a starter template" }).click();
  const starter = await (await dl).path();
  await p.getByRole("button", { name: "Upload template" }).click();
  const up = p.getByRole("dialog", { name: "Upload template" });
  await up.getByLabel("Name").fill(`Help retainer ${run}`); await up.getByLabel("Template file (.docx)").setInputFiles(starter);
  await up.getByRole("button", { name: "Upload template" }).click(); await up.waitFor({ state: "detached", timeout: 15_000 });
  await p.goto(`${BASE}/front-office/prospects/${prospectId}`);
  await tip(p, "conflict-check", "Prospect, conflict check");
  await p.locator("[data-conflict-panel]").getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
  const check = p.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 });
  await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
  await p.locator("[data-retainer-card]").getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
  const prep = p.getByRole("dialog", { name: "Prepare retainer" });
  await prep.getByLabel("Template").locator("option", { hasText: `Help retainer ${run}` }).waitFor({ state: "attached", timeout: 10_000 });
  await prep.getByLabel("Template").selectOption({ label: `Help retainer ${run} (version 1)` });   // the firm may hold other templates (the demo seed's "Standard retainer", QA-1082): choose this one
  await prep.getByRole("button", { name: "Prepare retainer" }).click();
  await p.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await p.locator("[data-retainer-status]").waitFor({ timeout: 15_000 });
  await tip(p, "retainer-check", "Retainer");
  await p.getByLabel("Fee 1: amount").fill("1500");
  await p.getByRole("button", { name: /^Save as version \d+$/ }).click();
  await p.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
  await p.locator("[data-check-and-send]").click(); const s = p.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor();
  await s.getByRole("button", { name: /^Send to / }).click(); await p.locator("[data-retainer-status]").filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 });

  // ---------------------------------------------------------------------------------------------- the client's signing link
  // The email is written after the send answers (the outbox), so it is waited for, as J-61 does.
  let link: string | undefined;
  const mailed = await until(async () => {
    const mails = ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(`pl9.${run}@example.com`)}`)).json().catch(() => ({}))) as { messages?: { body: string }[] }).messages ?? [];
    link = mails.flatMap((m) => m.body.match(/https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/g) ?? [])[0]; return !!link;
  }, 30_000);
  ok("PL-9 setup: the client's email holds the signing link", !!mailed && !!link);
  if (link) { const c = await context(); await c.p.goto(`${BASE}${new URL(link).pathname}`); await tip(c.p, "client-sign", "Client's signing page"); }

  // ---------------------------------------------------------------------------------------------- the case and set-up screens
  const cs = await context({ actor: officer });
  await cs.p.goto(`${BASE}/cases/${kase.id}`); await tip(cs.p, "case-overview", "Case");
  await cs.p.goto(`${BASE}/cases/${kase.id}/forms`); // UI-9: Prepare application is the Forms tab
  await tip(cs.p, "form-status", "Case, Prepare application");
  await cs.p.goto(`${BASE}/cases/${kase.id}/submission`); // UI-9: Submission to IRCC is the Submission tab
  await tip(cs.p, "submission", "Case, Submission");
  // The questionnaire is the client's own page (staff are sent to the case page), so it is opened as the case's client.
  const clientActor = one(`select client_actor_id from runtime_case where id = '${kase.id}'`);
  const cl = await context({ actor: clientActor });
  await cl.p.goto(`${BASE}/cases/${kase.id}/questionnaire`); await tip(cl.p, "questionnaire", "Client questionnaire");
  // The client's own link (research §1, screen 9): a partner on the case opens their link with its code, as CP1's check does.
  const partner = (await call("POST", `/runtime/cases/${kase.id}/people`, { role: "spouse_or_partner", displayName: `Sample Partner PL9 ${run}` }, officer)).body?.subject_id as string;
  await call("PUT", `/runtime/cases/${kase.id}/answers/${partner}/person.date_of_birth`, { value: yearsAgo(38), expectedId: null }, officer);
  const ADDRESS = `partner.pl9.${run}@example.com`;
  await call("POST", `/runtime/cases/${kase.id}/people/${partner}/link`, { address: ADDRESS }, clientActor);
  const linkInbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(ADDRESS)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const ltok = /#t=([A-Za-z0-9_-]{43})/.exec((await linkInbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: ltok }, null);
  const lcode = (/code is (\d{3}) (\d{3})/.exec((await linkInbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const lsession = ((await call("POST", "/link/code", { token: ltok, code: lcode }, null)).body?.session as string) ?? "";
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${lsession}` } });
  ok("PL-9 setup: the partner's own link, opened with its code", !!partner && !!lsession, { partner, session: !!lsession });
  const lk = await context();
  await lk.ctx.addInitScript((v) => { try { sessionStorage.setItem("xr-link-session", v); } catch { /* private window */ } }, JSON.stringify({ session: lsession, case_id: kase.id, subject_id: partner }));
  await lk.p.goto(`${BASE}/link`); await tip(lk.p, "your-questions", "The client's own link (/link)");
  const staffWords = await lk.p.getByRole("button", { name: "Help: The client questionnaire", exact: true }).count();
  ok("PL-9 H3: the client's own link shows its own help, never the staff questionnaire's", staffWords === 0, staffWords);
  const au = await context({ actor: AUTHOR });
  await au.p.goto(`${BASE}/c/${vv}`); await tip(au.p, "release-pin", "Combination (release pin)");

  // ---------------------------------------------------------------------------------------------- H4: the help centre
  await pub.p.goto(`${BASE}/help`);
  await pub.p.getByRole("heading", { level: 1, name: "Help" }).waitFor({ timeout: 30_000 });
  const listed = await pub.p.locator("[data-help-entry]").evaluateAll((els) => els.map((x) => x.getAttribute("data-help-entry")));
  ok("PL-9 H4: /help lists every entry, in the list's order", JSON.stringify(listed) === JSON.stringify(HELP.map((e) => e.id)), listed);
  const r = await new AxeBuilder({ page: pub.p }).include("[data-help-centre]").withTags(TAGS).analyze();
  ok("PL-9 H4: axe finds no WCAG A/AA violation on /help", r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
  const newTab = await pub.p.locator("[data-help-centre] a[target]").count();
  ok("PL-9 H4: /help's links open in the same tab (P-993 (1))", newTab === 0, newTab);
  for (const to of [...new Set(["/help", ...HELP.map((e) => e.link.to)])]) {
    const st2 = (await fetch(`${BASE}${to}`)).status;
    ok(`PL-9 H4: ${to} answers 200`, st2 === 200, st2);
  }
  // Break m1: a malformed address after "#" draws the page and throws nothing.
  const odd = await context(); await odd.p.goto(`${BASE}/help#%E0%A4%A`);
  await odd.p.getByRole("heading", { level: 1, name: "Help" }).waitFor({ timeout: 30_000 }); await odd.p.waitForTimeout(300);
  // A "?" panel's All help topics lands on its entry in the same tab, its heading focused; and so does the address typed.
  await pub.p.goto(`${BASE}/pricing`);
  await pub.p.getByRole("button", { name: "Help: Choosing a plan", exact: true }).click();
  await pub.p.getByRole("dialog", { name: "Choosing a plan" }).getByRole("link", { name: "All help topics" }).click();
  const landed = await pub.p.waitForFunction(() => location.pathname === "/help" && location.hash === "#pricing" && document.activeElement?.id === "pricing-h", undefined, { timeout: 10_000 }).then(() => true, () => false);
  ok("PL-9 H4: a panel's All help topics opens /help#<id> in the same tab, that entry's heading focused", landed && pub.ctx.pages().length === 1, await pub.p.evaluate(() => [location.href, document.activeElement?.id]));
  const typed = await context(); await typed.p.goto(`${BASE}/help#retainer-check`);
  const focused = await typed.p.waitForFunction(() => document.activeElement?.id === "retainer-check-h", undefined, { timeout: 10_000 }).then(() => true, () => false);
  ok("PL-9 H4: /help#<id> opened from its address focuses that entry's heading", focused, await typed.p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  ok("PL-9: no page error in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary());
