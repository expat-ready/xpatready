// ALL-SCREENS-SWEEP (evidence lane, founder's ask 13 Dec): one check over every route the router lists (App.tsx's own
// routes and every web/src/modules/*/routes.tsx), each opened in a real browser as five roles: the firm's Owner (user-R),
// our own staff (the Sample Platform Owner, console session), the firm's Case Officer (user-O), a portal client (Client A of
// CP1's Sample family) and signed out. For each route it records:
//   (a) axe-core violations of impact serious or critical (WCAG 2.0-2.2 A/AA tags), once per route, on the first role that
//       may open it (owner, staff, client, officer, signed out); a violation is keyed by rule, page and element (React's
//       useId ids made stable), so a known fault never hides the same fault on another page;
//   (b) for each role, may it open the page (tests/sweep/route-access.ts: the page's plane and permission key, the key read
//       from the role's own /api/platform/me or /api/system/me) against what it gets: the page (document 200, its content),
//       a sign-in card, the not-allowed state, not found, or a page drawn while its data call answered 401/403 with no
//       not-allowed state.
// Every finding has an id. tests/sweep/known-findings.json maps each finding already logged to its qa/BUGS.md row; the
// check FAILS on any finding not there (a new axe fault, a route opened to a role the rules refuse, a role refused a page
// the rules give it), on a route the router lists that the access table lacks, and on a table row the router does not list.
// A logged finding that no longer shows is printed as FIXED (the row's owner closes the BUGS row; not a failure).
// Mutations (PR body): a page's input label removed → a new axe finding (label) fails it; a page's key gate removed → the
// officer opens a page the rules refuse and it fails.
// Sample firms, Sample staff and CP1's Sample family only; US$0, no model call, live AI off. Nightly: the nightly workflow runs every
// suite with a usage line (run-suites.sh full set), so this one runs there every night with no workflow change. Run from prototype/:
//   zsh studio/tools/isolated.sh evsweep 4430 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_all_screens_sweep_browser.ts 4430 xr_studio_evsweep
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh evsweep 4430 stop)
// SWEEP_ONLY="/money/invoices /home" limits the routes (a quick look; the table checks still run). SWEEP_JSON=<file> writes
// every observation as JSON (the BUGS rows' evidence).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { cp1Family } from "./runtime/cp1-family.ts";
import { ACCESS, NO_ID, type Access, type Role } from "./sweep/route-access.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4430), process.argv[3] ?? "xr_studio_evsweep"];
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const WEB = join(import.meta.dirname, "..", "web", "src");
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ROLES: Role[] = ["owner", "staff", "officer", "client", "out"];

// ------------------------------------------------------------------------------------------------ 1. the router's list
// App.tsx's APP_ROUTES (modules.tsx, which check_pf1_module_routes.ts keeps equal to App.tsx) and every module's routes.tsx
// (the "_" fixtures are never built), read as text: the same paths React Router is given.
const modulesSrc = readFileSync(join(WEB, "modules.tsx"), "utf8");
const appRoutes = [...(modulesSrc.match(/export const APP_ROUTES = \[([\s\S]*?)\] as const/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const routeFiles = readdirSync(join(WEB, "modules"), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_"))
  .flatMap((d) => readdirSync(join(WEB, "modules", d.name), { recursive: true }).map(String).filter((f) => f.endsWith("routes.tsx")).map((f) => join(WEB, "modules", d.name, f)));
const moduleRoutes = routeFiles.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\bpath: "([^"]+)"/g)].map((m) => m[1]));
// Review r1 I4: the two areas with their own router inside App.tsx's "/cases/*" and "/clients/*" (runtime/cases.tsx,
// runtime/clients.tsx): each nested <Route path="x"> is "/cases/x" (the index is the "/*" row's own address; "*" is not found).
const nested = (file: string, base: string) => [...readFileSync(join(WEB, "runtime", file), "utf8").matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((x) => x !== "*").map((x) => `${base}/${x}`);
const nestedRoutes = [...nested("cases.tsx", "/cases"), ...nested("clients.tsx", "/clients")];
ok(`router read: the nested routes of runtime/cases.tsx and runtime/clients.tsx (${nestedRoutes.length})`, nestedRoutes.length >= 9, nestedRoutes);
const listed = [...new Set([...appRoutes, ...moduleRoutes, ...nestedRoutes])];
ok(`router read: App.tsx's ${appRoutes.length} routes and ${moduleRoutes.length} module routes from ${routeFiles.length} routes.tsx files`, appRoutes.length > 20 && moduleRoutes.length > 100, { appRoutes: appRoutes.length, moduleRoutes: moduleRoutes.length });
const inTable = new Set(ACCESS.map((a) => a.path));
const missing = listed.filter((p) => !inTable.has(p)), extra = ACCESS.map((a) => a.path).filter((p) => !listed.includes(p));
ok("every route the router lists has a row in tests/sweep/route-access.ts (who may open it)", missing.length === 0, missing);
ok("every row of tests/sweep/route-access.ts is a route the router lists", extra.length === 0, extra);
ok("each route has one row", ACCESS.length === inTable.size, ACCESS.length - inTable.size);

// ------------------------------------------------------------------------------------------------ 2. the five roles (Sample)
const post = async (path: string, body: unknown) => (await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => null) as Promise<{ token?: string } | null>;
const keysOf = async (path: string, token: string) => ((await (await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${token}` } })).json().catch(() => null)) as { keys?: string[] } | null)?.keys ?? [];
const fam = await cp1Family(PORT, DBNAME, "sweep");
const tOwner = (await post("/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true }))?.token ?? "";
const tOfficer = (await post("/platform/session/local", { firmKey: "sample-firm", actorId: "user-O", secondStep: true }))?.token ?? "";
const tStaff = (await post("/system/session/local", { email: "ops.sample@expatready.example.com", secondStep: true }))?.token ?? "";
const tClient = fam.A.token;
if (!tOwner || !tOfficer || !tStaff || !tClient) { console.error(`STOP  setup: a Sample sign-in was refused (start the copy with PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local): ${[tOwner, tOfficer, tStaff, tClient].map((t) => !!t)}`); process.exit(2); }
const KEYS: Record<Role, Set<string>> = {
  owner: new Set(await keysOf("/platform/me", tOwner)), officer: new Set(await keysOf("/platform/me", tOfficer)),
  staff: new Set(await keysOf("/system/me", tStaff)), client: new Set(), out: new Set(),
};
ok("setup: the Owner, the Case Officer and our staff hold keys (read from their own /me), the client a portal session", KEYS.owner.size > 50 && KEYS.officer.size > 5 && KEYS.staff.size > 5 && !!tClient, { owner: KEYS.owner.size, officer: KEYS.officer.size, staff: KEYS.staff.size });
const STORE: Record<Role, [string, string] | null> = {
  owner: ["xr-staff-session", JSON.stringify({ token: tOwner, expiresAt: Date.now() + 3_600_000 })],
  officer: ["xr-staff-session", JSON.stringify({ token: tOfficer, expiresAt: Date.now() + 3_600_000 })],
  staff: ["xr-system-session", JSON.stringify({ token: tStaff, expiresAt: Date.now() + 3_600_000 })],
  client: ["xr-portal-session", JSON.stringify({ token: tClient, firmKey: "sample-firm", expiresAt: Date.now() + 3_600_000 })],
  out: null,
};

// ALL-SCREENS-SWEEP-BOOKING-SEED (Lead 3, 15 Dec; #7186, #7015): /front-office/bookings/:id opens the firm's first Sample
// booking. The configured load writes the Owner's bookings for *today* only (PL-18, api/src/demo-bookings.ts: one that
// would fall on the office's tomorrow is never written), so a run late in the office's evening (#7186: 03:48 UTC, 22:48
// in Toronto) had none and the route had no address. Before the sweep, when sample-firm holds no booking, the Owner books
// one through the product's own staff booking (POST /api/front-office/bookings, FO-3sa, "Book anyway" for the warnings a
// person confirms, as PL-18 does): PL-18's consultation type and its first lead's person, about a day ahead so no clock
// time refuses it. Sample only; US$0. The route is never skipped: a refused booking fails here, by name.
const bookingQ = "select t.id from fo_booking t join platform_firm f on f.id = t.firm_id where f.key = 'sample-firm' limit 1";
if (!sql(bookingQ)) {
  const pl18 = JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "demo-bookings.json"), "utf8")) as { typeSlug: string; hostActorId: string; bookings: { leadRequestId: string }[] };
  const firm = "(select id from platform_firm where key = 'sample-firm')";
  const typeId = sql(`select id from fo_consultation_type where firm_id = ${firm} and slug = '${pl18.typeSlug}' and active and deleted_at is null`);
  const mode = sql(`select modes[1] from fo_consultation_type where id = '${typeId || "00000000-0000-0000-0000-000000000000"}'`);
  const hostStaffId = sql(`select id from platform_staff where firm_id = ${firm} and actor_id = '${pl18.hostActorId}'`);
  const personId = sql(`select person_id from fo_arrival_receipt where firm_id = ${firm} and door = 'MANUAL' and intake_key = 'manual:${pl18.bookings[0].leadRequestId}'`);
  const QUARTER = 15 * 60_000, startsAt = new Date(Math.ceil(Date.now() / QUARTER) * QUARTER + 26 * 3_600_000).toISOString();
  const res = await fetch(`${BASE}/api/front-office/bookings`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tOwner}` },
    body: JSON.stringify({ typeId, personId, mode, startsAt, timeZone: "America/Toronto", hostStaffId, bookAnyway: true, acceptedWarnings: ["CLOSED_DAY", "OUTSIDE_HOURS", "INSIDE_NOTICE", "BEYOND_WINDOW"] }) });
  const body = await res.text();
  ok("setup: sample-firm holds a Sample booking for /front-office/bookings/:id (none from PL-18 at this hour, so the Owner booked one)", res.ok && !!sql(bookingQ), { status: res.status, body: body.slice(0, 300), typeId, mode, hostStaffId, personId, startsAt });
} else ok("setup: sample-firm holds a Sample booking for /front-office/bookings/:id (PL-18's)", true);

/** May this role open this page, by the rules (the table's plane and key, the role's own keys)? */
const holds = (key: Access["key"], mine: Set<string>) => key === null || (Array.isArray(key) ? key : [key]).some((k) => mine.has(k));
function allowed(a: Access, role: Role, keys: Record<Role, Set<string>>): boolean {
  switch (a.plane) {
    case "public": case "studio": return true;
    case "firm": return (role === "owner" || role === "officer") && holds(a.key, keys[role]);
    case "system": return role === "staff" && holds(a.key, keys.staff);
    case "portal": return role === "client";
  }
}

// ------------------------------------------------------------------------------------------------ 3. one page as one role
type Got = "page" | "sign-in" | "not-allowed" | "not-found" | "error" | "blank" | "silent-refusal";
type Seen = { route: string; url: string; role: Role; may: boolean; got: Got; doc: number; final: string; h1: string; api: string[]; words: string };
const urlOf = (a: Access): { url: string | null; note?: string } => {
  if (a.sample) {
    let v = "", why = "no Sample row";
    try { v = sql(a.sample.replace(/\$CASE/g, fam.caseId)); } catch (e) { why = `its Sample query failed: ${String((e as Error).message).split("\n").find((l) => /ERROR/.test(l)) ?? e}`; }
    return v ? { url: v } : { url: a.fallback ?? null, note: why };
  }
  return { url: a.url ?? a.path };
};
// The not-allowed state, page level only (review r1 I1: a mark or words on one section must never count the whole page as
// refused): the shared NoAccess ([data-no-access]), or the row's own `refused` (a selector, or the page's refusal words).
// A 401/403 an allowed role may see without it being a refusal (review r1 I2): calls a page makes beside its content.
const SIDE_CALLS = /^(GET \/api\/demo\/status|GET \/api\/front-office\/people\/[^/]+\/exports\/allowed)$/;
const isRefused = async (p: Page, a: Access, text: string) => {
  if (!a.refused) return (await p.locator("[data-no-access]").count()) > 0;
  return a.refused.startsWith("[") ? (await p.locator(a.refused).count()) > 0 : new RegExp(a.refused).test(text);
};
/** React's useId ids (#_r_9_) change from build to build: the key keeps the element, not the id. */
const stable = (t: string) => t.replace(/_r_[0-9a-z]+_/g, "_r_id_");
async function look(browser: Browser, a: Access, url: string, role: Role, axe: boolean): Promise<{ seen: Seen; axe?: { id: string; impact: string; help: string; target: string }[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const store = STORE[role];
  if (store) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v); }, store);
  const p: Page = await ctx.newPage();
  const api: string[] = [];
  let inflight = 0, lastChange = Date.now();
  const isApi = (u: string) => new URL(u).pathname.startsWith("/api/");
  p.on("request", (r) => { if (isApi(r.url())) { inflight++; lastChange = Date.now(); } });
  const done = (r: { url: () => string }) => { if (isApi(r.url())) { inflight = Math.max(0, inflight - 1); lastChange = Date.now(); } };
  p.on("requestfinished", done); p.on("requestfailed", done);
  p.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && (r.status() === 401 || r.status() === 403)) api.push(`${r.status()} ${r.request().method()} ${u.pathname}`); });
  const res = await p.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 30_000 }).catch(() => null);
  await p.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => undefined);   // pages that poll never go idle: 4 s, then the drawn wait below
  // Drawn: a heading, a sign-in card, a refusal or a not-found body (each page draws one of them once its data is back).
  const drawn = await p.locator("h1, main h2, [data-sign-in-card], [data-system-sign-in], [data-no-access], [data-not-found], [data-route-error], [data-error-page]").first()
    .waitFor({ timeout: 15_000 }).then(() => true, () => false);
  // Settled: no /api call in flight for 600 ms (a page draws its heading before its data call answers 403), at most 10 s;
  // polling pages (notifications) keep one going now and then, so the 10 s cap, never an endless wait.
  for (const t0 = Date.now(); Date.now() - t0 < 10_000 && !(inflight === 0 && Date.now() - lastChange > 600);) await p.waitForTimeout(100);   // Flaky-reason: a 100 ms poll of the in-flight /api count, capped at 10 s, not a fixed wait; the cause it waits out: a page draws its heading before its data call answers 403 (round 1 counted the officer on Security as "page")
  const has = async (sel: string) => (await p.locator(sel).count()) > 0;
  const text = await p.locator("body").innerText().catch(() => "");
  const h1 = (await p.locator("h1").allInnerTexts().catch(() => [] as string[])).join(" | ").slice(0, 120);
  let got: Got;
  if (await has("[data-route-error], [data-error-page]")) got = "error";
  else if (!drawn && !text.trim()) got = "blank";
  else if (a.signIn) got = "page";   // the page is itself a sign-in page
  // Page level only (as the not-allowed state): the page's heading is the sign-in card's (a panel's own card inside a page
  // that is drawn, as the case page's, is not the page refused), or the address moved to a sign-in page.
  else if (/^Sign in/.test(h1) || /\/sign-in(\/|$|\?)/.test(new URL(p.url()).pathname) && !/\/sign-in(\/|$)/.test(url)) got = "sign-in";
  else if (await isRefused(p, a, text)) got = "not-allowed";
  else if (await has("[data-not-found]")) got = "not-found";
  else got = api.some((c) => !SIDE_CALLS.test(c.replace(/^\d+ /, ""))) ? "silent-refusal" : "page";
  const may = allowed(a, role, KEYS);
  let found;
  if (axe && (got === "page" || got === "silent-refusal")) {
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze().catch((e: Error) => ({ violations: [{ id: "axe-failed", impact: "critical", help: e.message, nodes: [{ target: ["body"] }] }] }));
    found = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
      .flatMap((v) => v.nodes.map((n) => ({ id: v.id, impact: String(v.impact), help: v.help, target: stable(n.target.join(" ")) })));
  }
  const words = (await p.locator("main").first().innerText({ timeout: 2_000 }).catch(() => text)).replace(/\s+/g, " ").slice(0, 200);
  await ctx.close();
  return { seen: { route: a.path, url, role, may, got, doc: res?.status() ?? 0, final: new URL(p.url()).pathname, h1, api, words }, axe: found };
}

// ------------------------------------------------------------------------------------------------ 4. the sweep
const only = (process.env.SWEEP_ONLY ?? "").split(/\s+/).filter(Boolean);
const rows = ACCESS.filter((a) => !a.skip && (only.length === 0 || only.includes(a.path)));
for (const a of ACCESS.filter((x) => x.skip)) console.log(`SKIP  ${a.path}: ${a.skip}`);
const browser = await chromium.launch(launchLib.chromiumOptions());
const seen: Seen[] = [];
const axeBy = new Map<string, { rule: string; impact: string; help: string; target: string; pages: string[] }>();
const notes: string[] = [];
const started = Date.now();
const one = async (a: Access) => {
  const { url, note } = urlOf(a);
  if (!url) { notes.push(`${a.path}: no Sample row and no fallback address`); ok(`${a.path}: an address to open (its Sample row)`, false, a.sample); return; }
  if (note) notes.push(`${a.path}: ${note}, opened ${url}`);
  // Who runs axe: the first role, in this order, that may open it.
  const axeRole = (["owner", "staff", "client", "officer", "out"] as Role[]).find((r) => allowed(a, r, KEYS));
  const out = await Promise.all(ROLES.map((r) => look(browser, a, url, r, r === axeRole)));
  for (const o of out) {
    seen.push(o.seen);
    for (const v of o.axe ?? []) {
      const id = `axe:${v.id}:${a.path}:${v.target}`;   // per page: a known fault never hides the same fault on a new page
      const e = axeBy.get(id) ?? { rule: v.id, impact: v.impact, help: v.help, target: v.target, pages: [] };
      if (!e.pages.includes(a.path)) e.pages.push(a.path);
      axeBy.set(id, e);
    }
  }
};
// Three routes at a time (15 browser tabs), each in its own contexts: the full set fits the suite's 20-minute limit.
const queue = [...rows];
await Promise.all([1, 2, 3].map(async () => { for (let a = queue.shift(); a; a = queue.shift()) await one(a); }));
await browser.close();
console.log(`swept ${rows.length} routes × ${ROLES.length} roles in ${Math.round((Date.now() - started) / 1000)} s`);
for (const n of notes) console.log(`NOTE  ${n}`);
ok("every Sample query of tests/sweep/route-access.ts runs (a broken one would hide its page)", !notes.some((n) => n.includes("Sample query failed")), notes.filter((n) => n.includes("Sample query failed")));

// ------------------------------------------------------------------------------------------------ 5. findings
type Finding = { id: string; kind: string; detail: unknown };
const findings: Finding[] = [];
// BUG-BATCH-B (QA-1344): an address that is a wrong id on purpose (route-access.ts NO_ID) is judged like a fallback
// address: the role the rules allow gets past sign-in and not-allowed, and the page may say "Page not found".
const noSample = new Set([...notes.map((n) => n.split(": ")[0]), ...seen.filter((s) => s.url.includes(NO_ID)).map((s) => s.route)]);
for (const s of seen) {
  if (!s.may && s.got === "page") findings.push({ id: `access:open-to-wrong-role:${s.route}:${s.role}`, kind: "a role the rules refuse opens the page", detail: s });
  else if (!s.may && s.got === "silent-refusal") findings.push({ id: `access:no-not-allowed-state:${s.route}:${s.role}`, kind: "a refused role sees the page drawn with its data call refused, no not-allowed state", detail: s });
  // A route opened at its fallback address (no Sample row): the role the rules allow must get past the sign-in and the
  // not-allowed state; the address itself may be "not found" in the page's own words.
  // Review r1 I2, I3: a role the rules allow gets the page with no refused call but the side calls above; at a fallback
  // address (no Sample row) the page may say "not found" (or its own "no such …" notice), still with no refused call.
  else if (s.may && !(s.got === "page" || (noSample.has(s.route) && (s.got === "not-found" || s.got === "not-allowed") && s.api.every((c) => SIDE_CALLS.test(c.replace(/^\d+ /, "")))))) findings.push({ id: `access:refused-to-allowed-role:${s.route}:${s.role}`, kind: "a role the rules allow does not get the page", detail: s });
  if (s.got === "error" || s.got === "blank") findings.push({ id: `page-error:${s.route}:${s.role}`, kind: s.got === "error" ? "the page failed (its error state)" : "nothing drawn in 15 s", detail: s });
}
for (const [id, v] of axeBy) findings.push({ id, kind: `axe ${v.impact}: ${v.help}`, detail: v });
const known = JSON.parse(readFileSync(join(import.meta.dirname, "sweep", "known-findings.json"), "utf8")) as Record<string, string>;
const now = new Set(findings.map((f) => f.id));
const fresh = findings.filter((f) => !(f.id in known));
const sweptAll = only.length === 0;
for (const f of findings) console.log(`${f.id in known ? "KNOWN" : "NEW  "} ${f.id} — ${f.kind}${f.id in known ? ` (${known[f.id]})` : ""}`);
if (sweptAll) for (const [id, row] of Object.entries(known)) if (!now.has(id)) console.log(`FIXED ${id} (${row}): no longer seen; its BUGS row can be closed and this line removed`);
const by = (g: Got) => seen.filter((s) => s.got === g).length;
console.log(`observed: ${seen.length} visits · page ${by("page")} · sign-in ${by("sign-in")} · not-allowed ${by("not-allowed")} · not-found ${by("not-found")} · silent refusal ${by("silent-refusal")} · error ${by("error")} · blank ${by("blank")}`);
ok(`(a)+(b) no finding outside tests/sweep/known-findings.json (each known one is a qa/BUGS.md row): ${findings.length} findings, ${fresh.length} new`, fresh.length === 0, fresh.map((f) => f.id));
ok("(b) every visit drew something and no page failed (or the failure is a known row)", findings.filter((f) => f.id.startsWith("page-error:")).every((f) => f.id in known), seen.filter((s) => s.got === "error" || s.got === "blank").map((s) => `${s.route} ${s.role}`));
if (process.env.SWEEP_JSON) writeFileSync(process.env.SWEEP_JSON, JSON.stringify({ seen, axe: [...axeBy.values()], findings, notes }, null, 1));
process.exit(summary() ? 1 : 0);
