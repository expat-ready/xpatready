// Bug cluster G (brief CL-G, P-1114): dates, times and phones through one formatter (web/src/lib/format.ts), in the firm's
// time zone, never the browser's. One line per row, in a real browser at 1440 and 390 px set to Tokyo (the Sample firm is in
// Toronto), plus axe-core (WCAG 2.2 AA) and no sideways scroll on every page it opens. Each row passes and fails:
//   QA-613  the lead page's Arrived reads the firm's Toronto day and time (main: the browser's Tokyo day)
//   QA-407  (its prospect-page instance, 5 Dec note; review r1 I1) a prospect's Engaged, its timeline line for the same
//           moment and its follow-ups read one time in the firm's zone (main: the browser's)
//   QA-1129 the case page writes the representative's phone in groups, "416 555 0100" (main: "4165550100")
//   QA-1310 every "Times in …" caption names a zone one way (main: Tasks wrote "Etc/UTC" as "UTC time", Team "UTC")
//   QA-330  Ready to file's out-of-date line names Prepare's own button, "Generate a new copy" (main: "Make a new copy")
//   QA-922, QA-1365, QA-311 (fixed on main by #7449, here through the one formatter): the same words as before
//   QA-407's Ready to file and Representative's review instances were fixed on main by #7693 (left to the qa retest).
// Seeds the Sample firms and loads the configured checkpoint itself. Sample data, US$0, no model call.
//   zsh studio/tools/isolated.sh clg 4481 start PLATFORM_IDENTITY=local && tsx studio/tests/check_cluster_g_one_formatter.ts 4481 xr_studio_clg
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, readSetting, TIME_ZONE, writeSetting } from "../api/src/platform/settings.ts";
import { filingReadiness, type FilingInput, type FormItem } from "../engine/runtime/readiness.ts";
import { dateTimeWords, phoneWords, zoneWords } from "../web/src/lib/format.ts";
import { zoneName as homeZone } from "../web/src/modules/platform/home/contract.ts";
import { whenWords, zoneWords as teamZone } from "../web/src/modules/platform/staff/contract.ts";
import { zoneName as tasksZone } from "../web/src/modules/platform/tasks/contract.ts";
import { momentWords, zoneWords as termsZone } from "../web/src/modules/platform/terms/contract.ts";
import { call, openCase } from "../acceptance/lib/m3.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4481), DBNAME = process.argv[3] ?? "xr_studio_clg";
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [1440, 390] as const;
const T = { timeout: 30_000 };
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);

// ----------------------------------------------------------------------------------------------- pure lines (no server)
// QA-330: an out-of-date form whose mark carries no words of its own falls back to Ready to file's line.
const form = (o: Partial<FormItem> = {}): FormItem => ({ item: "i-5476", form: "IMM 5476", subject: "s-P", person: "Sample Client A", channel: "PDF_UPLOAD", readiness: { ready: true, missing: [] }, needsValidate: false, validatedCurrent: false, signature: "HAND_SCANNED", signed: true, signers: ["Sample Client A"], ...o });
const input = (f: FormItem): FilingInput => ({ filing: "f-1", forms: [f], documents: [], reviewed: true, today: "2026-11-09" });
const outLine = filingReadiness(input(form({ outOfDate: { fact: "Passport number", since: "2026-11-09T15:00:00Z" } }))).warns.find((w) => w.code === "out_of_date")?.words ?? "";
ok("QA-330 pass: Ready to file's out-of-date line names Prepare application's own button, \"Generate a new copy\"", /Generate a new copy under Prepare application\./.test(outLine), outLine);
ok("QA-330 fail: it never says \"Make a new copy\" (a second name for the same action)", !/Make a new copy/.test(outLine), outLine);
// QA-311 (fixed by #7449): the same line's day is the Toronto day in words. 03:32 UTC on 8 Nov is 7 Nov in Toronto.
const late = filingReadiness(input(form({ outOfDate: { fact: "Passport number", since: "2026-11-08T03:32:00Z" } }))).warns.find((w) => w.code === "out_of_date")?.words ?? "";
ok("QA-311 pass (kept): the out-of-date day is Toronto's, in words, \"7 Nov 2026\", never the UTC day 2026-11-08", /changed on 7 Nov 2026 /.test(late) && !/2026-11-08/.test(late), late);
// QA-1310: one zone caption on every page, whichever helper the page calls.
const captions = (z: string) => [zoneWords(z), homeZone(z), tasksZone(z), teamZone(z), termsZone(z)];
ok("QA-1310 pass: Home, Tasks, Team and Terms name America/Toronto one way, \"Toronto time\"", captions("America/Toronto").every((c) => c === "Toronto time"), captions("America/Toronto"));
ok("QA-1310 fail: Etc/UTC is \"UTC\" on every page, never \"UTC time\" on one and \"UTC\" on the next", captions("Etc/UTC").every((c) => c === "UTC"), captions("Etc/UTC"));
// QA-922, QA-1365 (fixed by #7449): Terms and Team write a moment as the one formatter does.
const at = "2026-12-16T11:54:40Z";
ok("QA-922 and QA-1365 pass (kept): Terms' Accepted and Team's Last sign-in read \"16 Dec 2026, 06:54\" in Toronto, the one formatter's words", momentWords(at, "America/Toronto") === "16 Dec 2026, 06:54" && whenWords(at, "America/Toronto") === dateTimeWords(at, "America/Toronto"), [momentWords(at, "America/Toronto"), whenWords(at, "America/Toronto")]);
ok("QA-1365 fail (kept): a person who never signed in reads \"Never\", not an empty cell", whenWords(null, "America/Toronto") === "Never");
// QA-1129: the formatter's phone shapes.
ok("QA-1129 pass: a 10-digit number reads \"416 555 0100\"; with its country code \"+1 416 555 0100\"; an extension follows",
  phoneWords("4165550100") === "416 555 0100" && phoneWords({ country_code: "1", number: "4165550100" }) === "+1 416 555 0100" && phoneWords({ number: "4165550100", extension: "12" }) === "416 555 0100 ext. 12",
  [phoneWords("4165550100"), phoneWords({ country_code: "1", number: "4165550100" })]);
ok("QA-1129 fail: a number whose grouping is not known is left as typed, never regrouped", phoneWords("020 7946 0958") === "020 7946 0958" && phoneWords("") === "" && phoneWords(null) === "");
ok("QA-1129 fail (review r1 N1): a number that already carries its country code never reads \"+1 +1\", and another country's number is never grouped 3-3-4",
  phoneWords({ country_code: "1", number: "14165550100" }) === "+1 416 555 0100" && phoneWords({ country_code: "+1", number: "+1 416 555 0100" }) === "+1 416 555 0100" && phoneWords({ country_code: "44", number: "2079460958" }) === "+44 2079460958",
  [phoneWords({ country_code: "1", number: "14165550100" }), phoneWords({ country_code: "44", number: "2079460958" })]);

// ----------------------------------------------------------------------------------------------- seed
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const ws = await platformAuditWorkspaceId(db);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:cluster-g-test", workspaceId: ws, reason: "cluster G test" });
const zone0 = await readSetting<string>(db, A, TIME_ZONE.key);
const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
const O = staffOf("user-O"), OWNER = staffOf(sql(`select s.actor_id from platform_staff s join platform_role_grant g on g.staff_id = s.id where s.firm_id = '${A}' and g.role = 'OWNER' limit 1`));
// 03:30 UTC on 2 Dec 2026: 22:30 on 1 Dec in Toronto (the firm), 12:30 on 2 Dec in Tokyo (the browser).
const PID = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client G${run}', 'Sample', 'clg-${run}@example.com', 'test', now()) returning id`);
const LID = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, arrived_at, created_by, updated_at) values (gen_random_uuid(), '${A}', '${PID}', 'MANUAL', 'WEBSITE', '${O.id}', '2026-12-02T03:30:00Z', 'test', now()) returning id`);
async function signIn(e: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: e, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${e} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tokO = await signIn(O.email), tokOwner = await signIn(OWNER.email);
// QA-407's prospect-page instance: a second lead, engaged now through the app's own route, so Engaged and the timeline's
// engage line are one moment.
const PID2 = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client H${run}', 'Sample', 'clg2-${run}@example.com', 'test', now()) returning id`);
const LID2 = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, arrived_at, created_by, updated_at) values (gen_random_uuid(), '${A}', '${PID2}', 'MANUAL', 'WEBSITE', '${O.id}', now(), 'test', now()) returning id`);
const engaged = await fetch(`${BASE}/api/front-office/leads/${LID2}/engage`, { method: "POST", headers: { authorization: `Bearer ${tokOwner}` } });
const prospect = await engaged.json() as { id?: string; engagedAt?: string };
if (!prospect.id || !prospect.engagedAt) { console.error("STOP  the lead could not be engaged", engaged.status, prospect); process.exit(2); }
const engagedWords = dateTimeWords(prospect.engagedAt, "America/Toronto"), tokyoWords = dateTimeWords(prospect.engagedAt, "Asia/Tokyo");
// A Visitor visa family case on the configured checkpoint, with the representative of record (IMM 5476's firm phone).
const combo = () => sql(`select c.id from combination c where c.combination_key='vv.single' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!combo()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const kase = await openCase(combo());
if (!kase.id) { console.error("STOP  no Visitor visa case opened", kase.body); process.exit(2); }

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function staffPage(t: string, width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", timezoneId: "Asia/Tokyo", locale: "en-US" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
async function casePage(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", timezoneId: "Asia/Tokyo", locale: "en-US" }), p = await ctx.newPage();
  await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), kase.officer);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
/** axe-core (serious or critical) and sideways scroll on the page as it stands. */
async function sound(p: Page, what: string, width: number) {
  const a = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = a.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`axe 0 and no sideways scroll: ${what} at ${width} px`, bad.length === 0 && await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`));
}

try {
  for (const width of WIDTHS) {
    // -------------------------------------------------------------------------------------------- QA-613 the lead page
    const p = await staffPage(tokO, width);
    await p.goto(`${BASE}/front-office/leads/${LID}`);
    const s = p.locator('span[title$=" ago"]').first();
    await s.waitFor(T);
    await p.waitForFunction(() => { const t = document.querySelector('span[title$=" ago"]')?.textContent?.trim(); return !!t && t !== "…"; }, null, T);   // fails loudly if the firm's zone never comes
    const arrived = (await s.innerText()).trim();
    ok(`QA-613 pass at ${width} px: in a browser set to Tokyo the lead's Arrived reads the firm's Toronto day and time, "1 Dec 2026, 22:30"`, arrived === "1 Dec 2026, 22:30", arrived);
    ok(`QA-613 fail at ${width} px: it never reads the browser's day or time (2 Dec, 12:30 in Tokyo)`, !/\b2 Dec|Dec 2\b|12:30/.test(arrived), arrived);
    await sound(p, "the lead page", width);

    // -------------------------------------------------------------------------------------------- QA-407 the prospect page
    const pr = await staffPage(tokOwner, width);
    await pr.goto(`${BASE}/front-office/prospects/${prospect.id}`);
    const eng = pr.locator("dt", { hasText: /^Engaged$/ }).locator("xpath=following-sibling::dd[1]");
    await eng.waitFor(T);
    const tline = pr.locator("time").filter({ hasText: /\d{4}, \d{2}:\d{2}$/ }).first();
    await tline.waitFor(T);
    await pr.waitForFunction(() => ![...document.querySelectorAll("dd, time")].some((e) => e.textContent?.trim() === "…"), null, T);
    const [e1, t1] = [(await eng.innerText()).trim(), (await tline.innerText()).trim()];
    ok(`QA-407 pass at ${width} px: a prospect's Engaged and its timeline line for the same moment read one time, the firm's ("${engagedWords}")`, e1 === engagedWords && t1 === engagedWords, { engaged: e1, timeline: t1 });
    ok(`QA-407 fail at ${width} px: neither reads the browser's Tokyo time ("${tokyoWords}")`, e1 !== tokyoWords && t1 !== tokyoWords, { engaged: e1, timeline: t1 });
    await sound(pr, "the prospect page", width);

    // -------------------------------------------------------------------------------------------- QA-1310 the Team page
    const team = await staffPage(tokOwner, width);
    await team.goto(`${BASE}/platform/team`);
    const cap = team.locator("[data-team-zone]");
    await cap.waitFor(T);
    const capText = (await cap.innerText()).trim();
    ok(`QA-1310 pass at ${width} px: Team's caption names the firm's zone as every page does, "Times in Toronto time."`, capText === "Times in Toronto time.", capText);
    await sound(team, "the Team page", width);

    // -------------------------------------------------------------------------------------------- QA-1129 the case page
    const c = await casePage(width);
    await c.goto(`${BASE}/cases/${kase.id}/people`); // UI-9: the Agent view is on the People tab
    await c.locator("#agent-view").getByRole("tab", { name: /^The representative/ }).click(T);
    const line = c.locator("#agent-view section").filter({ hasText: /for the representative/i }).locator("div[id^='a-']").filter({ hasText: "Area code and telephone number" }).first();
    await line.waitFor(T);
    const text = (await line.innerText()).replace(/\s+/g, " ");
    ok(`QA-1129 pass at ${width} px: the case page writes the representative's phone in groups, "416 555 0100"`, /\b416 555 0100\b/.test(text), text.slice(0, 160));
    ok(`QA-1129 fail at ${width} px: never as one block, "4165550100"`, !/4165550100/.test(text), text.slice(0, 160));
    await sound(c, "the case page's Agent view (the representative)", width);
  }
  ok("no page error in any tab", errors.length === 0, errors);
} finally {
  await writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: zone0, by: "seed:cluster-g-test", workspaceId: ws, reason: "cluster G test: back" }).catch(() => undefined);
  await browser.close(); await db.$disconnect();
}
console.log("Bug cluster G: one formatter (QA-613, QA-407 prospect page, QA-1129, QA-1310, QA-330; QA-922, QA-1365, QA-311 kept)");
process.exit(summary() ? 1 : 0);
