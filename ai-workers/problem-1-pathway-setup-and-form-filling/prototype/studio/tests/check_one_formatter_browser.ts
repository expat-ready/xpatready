// One formatter for dates and times, in a real browser (QA-613; Desk 5's plan for the Lead, 14 Dec): a staff screen writes its times in
// the firm's own zone, read from `GET /api/platform/clock`, never in the browser's. Each line passes and fails. R the route:
// any signed-in staff member, even one with no settings key, gets the firm's zone; no session gets 401 · L the lead page's
// "Arrived" in a browser set to Tokyo reads the Sample firm's Toronto day and time (main wrote the browser's: 2 Dec, not
// 1 Dec) · Z the firm changes its zone: the same lead reads the new zone's time · also axe-core (WCAG 2.2 AA) and no
// sideways scroll at 375 and 1440 px. Seeds the Sample firms itself. US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_onefmt 4583 start PLATFORM_IDENTITY=local && tsx studio/tests/check_one_formatter_browser.ts 4583 xr_studio_runtime_onefmt
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, readSetting, TIME_ZONE, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4583), DBNAME = process.argv[3] ?? "xr_studio_runtime_onefmt";
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const ws = await platformAuditWorkspaceId(db);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:one-formatter-test", workspaceId: ws, reason: "one formatter test" });
const zone0 = await readSetting<string>(db, A, TIME_ZONE.key);
const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
const O = staffOf("user-O");   // Case Officer: owns the lead
const email = `onefmt-reader-${run}@sample-firm.example.com`;   // a Read-only person: no settings key at all
const RO = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${email}', 'Sample reader ${run}', 'onefmt-ro-${run}', now()) returning id`);
sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${RO}', 'READ_ONLY', 'seed:one-formatter-test')`);
// 03:30 UTC on 2 Dec 2026: 22:30 on 1 Dec in Toronto, 12:30 on 2 Dec in Tokyo (the browser), 09:00 on 2 Dec in Kolkata.
const PID = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client Z${run}', 'Sample', 'onefmt-${run}@example.com', 'test', now()) returning id`);
const LID = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, arrived_at, created_by, updated_at) values (gen_random_uuid(), '${A}', '${PID}', 'MANUAL', 'WEBSITE', '${O.id}', '2026-12-02T03:30:00Z', 'test', now()) returning id`);
async function signIn(e: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: e, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${e} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tokO = await signIn(O.email), tokRO = await signIn(email);
const clock = async (t: string | null) => { const r = await fetch(`${BASE}/api/platform/clock`, { headers: t ? { authorization: `Bearer ${t}` } : {} }); return { status: r.status, body: await r.json().catch(() => null) as { zone?: string } | null }; };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(t: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", timezoneId: "Asia/Tokyo", locale: "en-US" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
/** The lead page's "Arrived" value (the span whose title says how long ago), once the firm's zone has filled it. */
async function arrived(p: Page): Promise<string> {
  await p.goto(`${BASE}/front-office/leads/${LID}`);
  const s = p.locator('span[title$=" ago"]').first();
  await s.waitFor({ timeout: 30_000 });
  await p.waitForFunction(() => !!document.querySelector('span[title$=" ago"]')?.textContent?.trim(), null, { timeout: 15_000 });   // fails loudly if the zone never comes
  return (await s.innerText()).trim();
}

try {
  // ------------------------------------------------------------------------------------------------------- R the route
  const ro = await clock(tokRO), anon = await clock(null);
  ok(`R1 pass: a Read-only person (no settings key) gets the firm's zone (${zone0})`, ro.status === 200 && ro.body?.zone === zone0, ro);
  ok("R1 fail: with no session the route answers 401 and no zone", anon.status === 401 && !anon.body?.zone, anon);

  // ------------------------------------------------------------------------------------- L the lead page (QA-613)
  const p = await pageAs(tokO);
  const a1 = await arrived(p);
  ok("L1 pass (QA-613): in a browser set to Tokyo, the lead's Arrived reads the firm's Toronto day and time, 1 Dec 2026, 22:30", a1 === "1 Dec 2026, 22:30", a1);
  ok("L1 fail (QA-613): it does not read the browser's day (2 Dec, 12:30 in Tokyo)", !/\b2 Dec|Dec 2\b|12:30/.test(a1), a1);
  const r1440 = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  ok("axe-core (WCAG 2.2 AA) on the lead page at 1440 px: no serious or critical finding", r1440.violations.filter((v) => v.impact === "serious" || v.impact === "critical").length === 0, r1440.violations.map((v) => v.id));
  const phone = await pageAs(tokO, 375);
  const a375 = await arrived(phone);
  const r375 = await new AxeBuilder({ page: phone }).withTags(TAGS).analyze();
  ok("At 375 px the Arrived time reads the same, with no sideways scroll and no serious axe finding",
    a375 === a1 && await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth) && r375.violations.filter((v) => v.impact === "serious" || v.impact === "critical").length === 0, { a375, axe: r375.violations.map((v) => v.id) });

  // ------------------------------------------------------------------------------------- Z the firm changes its zone
  await writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: "Asia/Kolkata", by: "seed:one-formatter-test", workspaceId: ws, reason: "one formatter test" });
  const k = await pageAs(tokO);   // a new tab: the zone is read once per session
  const a2 = await arrived(k);
  ok("Z1 pass: after the firm moves to Asia/Kolkata, the same lead reads 2 Dec 2026, 09:00 (the zone is the firm's setting, not fixed)", a2 === "2 Dec 2026, 09:00", a2);
  ok("Z1 fail: the route follows it too", (await clock(tokRO)).body?.zone === "Asia/Kolkata");
  ok("no page error in any tab", errors.length === 0, errors);
} finally {
  await writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: zone0, by: "seed:one-formatter-test", workspaceId: ws, reason: "one formatter test: back" }).catch(() => undefined);
  await browser.close(); await db.$disconnect();
}
console.log("One formatter in the browser (QA-613)");
process.exit(summary() ? 1 : 0);
