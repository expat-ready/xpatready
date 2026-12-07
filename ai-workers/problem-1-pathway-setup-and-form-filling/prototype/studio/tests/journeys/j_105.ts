// J-105 (map row 105, R1.105: keep periods; a leaving firm is closed, not deleted), written by the qa lane (Track B,
// A286, 22 Nov) BEFORE the row's last parts merge, so qa only has to run it when they do. On an isolated copy of the
// running app (its own database and port, never :4400).
// Done when (CAPABILITIES R1.105): "Each record kind has a keep period; deleting inside it refused; a leaving firm is
// read-only, exported, closed at 90 days, never deleted early".
// Parts (MVP-CHECKLIST row 105): AUD-5 (part 1 #2008 and part 2 merged), PF-11c, PF-5's close at 90 days; the walk also
// needs PF-11 (the firm's data download, "exported") and AUD-2 (the write-once archive PF-11c writes the export to),
// which the checklist row does not list (noted in the qa report).
//   W1 (each record kind has a keep period): the firm's Owner reads the keep periods: every record class of
//       KEEP_PERIODS has a number of years and a source; the College's rule carries page, quote and date and
//       "Unconfirmed: no counsel"; the closed-client-file setting is saved by the Owner (a reason needed below 6 years,
//       on its field), refused to a Case Officer (403) and to no session (401), and the save writes one audit line.
//   W2 (deleting inside it refused): underneath, an activity-log line cannot be deleted even by the app's database role
//       (the 7-year floor holds); and the app's real deleter keeps what a floor keeps (QA-801, PF-11c part 2's PR: the
//       routes W2 probed before were never built): a "delete my data" request for a person with a money record and an
//       activity-log line is approved by our Platform Owner (PF-21d's /api/system/erasure route), its 7-day window
//       passes (erase_on moved to today, as the clock would), the daily erasure job runs by its own name, and the
//       request ends HELD (partial, never a false COMPLETED) with the front office's KEPT step naming the money records
//       and the activity-log lines; both rows stay. PF-11c's purge keeps a floored class in the archive copy, proven by
//       tests/check_pf11c_purge.ts (no firm reaches its purge on a copy: CLOSURE_ARCHIVE is unset).
//   W3 (a leaving firm is on payment hold): a firm whose subscription ended (the hold written to the copy as Stripe's webhook
//       would: no Stripe key, US$0) signs in on screen; Plan and billing answers 200 and says its data is kept until the
//       day 90 days after the hold; a write is refused (402, in words) and nothing is stored; a read outside the payment
//       screens (the Leads list) is refused too (402, "on hold"). Lead 1's ruling on #4616 and #2992 (2 Dec), from SA-02
//       v2.24 SA-2-6: "staff can log in but only the payment screens and the data download work; all other staff
//       requests are refused" ("read-only" in SA-02 is about support sessions and the client portal).
//   W4 (exported): the held firm's Owner can download the firm's data (PF-11's route, open on hold) and the page offers
//       it (PF-11s). FAILS today: PF-11, PF-11s not merged.
//   W5 (closed at 90 days, never deleted early): a daily job closes a firm whose 90 days ran out (archived first: PF-11c
//       with AUD-2), and a firm on day 30 keeps every row. The "never early" half passes today; the close FAILS (PF-11c).
//   W6: Plan and billing on hold at 400, 1024, 1440 px: no sideways scroll, axe clean; no page error.
// Sample data only (seedSampleFirms: sample-firm, sample-solo); US$0, no model call, live AI off, no Stripe call.
// Legal readings Unconfirmed: no counsel. Screenshots: product/screens/J-105/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh j105 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j105 4475 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_105.ts j105 4475
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { KeepClass } from "../../ports/keep-period.ts";
import { recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j105", PORT = Number(process.argv[3] ?? 4475), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-105", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((p) => existsSync(p)) ?? "psql";
const as = (user: string, q: string) => execFileSync(PSQL, [`postgresql://${user}@127.0.0.1:54329/${DBNAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => as("xr_studio", q);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const signIn = async (firmKey: string, email: string) => (await j("POST", "/api/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string | undefined;
/** Every .ts file under a folder (the code read for W2's "who asks the check"; read only). */

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));
const errors: string[] = [], stripe: string[] = [];
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
try {
  const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmL = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ownerA = sql(`select email from platform_staff where actor_id = 'user-R'`), officerA = sql(`select email from platform_staff where actor_id = 'user-O'`);
  const ownerL = sql(`select email from platform_staff where actor_id = 'user-S'`);
  const tOwner = await signIn("sample-firm", ownerA), tOfficer = await signIn("sample-firm", officerA);
  if (!tOwner || !tOfficer) throw new Error("STOP  the sample firm's Owner and Case Officer could not sign in (start the copy with PLATFORM_IDENTITY=local)");

  // ------------------------------------------------------------------------------------------ W1: a keep period per record kind
  const kp = await j("GET", "/api/platform/keep-periods", undefined, tOwner);
  const periods: { class: string; years: number | null; kind: string; sources: string[]; words: string }[] = kp.body?.periods ?? [];
  const classes = KeepClass.options;
  ok("R1.105 W1: every record kind has its keep period (years and at least one source) in the firm's keep periods", kp.status === 200 && classes.every((c) => periods.some((p) => p.class === c && typeof p.years === "number" && p.years > 0 && p.sources.length > 0 && p.words.length > 0)), { status: kp.status, classes, got: periods.map((p) => `${p.class}:${p.years}`) });
  const col = kp.body?.college ?? {};
  ok("R1.105 W1: the College's rule is cited (document, section, page, quote, url, read date) and says 'Unconfirmed: no counsel'", !!col.page && !!col.quote && /^https:\/\//.test(col.url ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(col.read ?? "") && col.unconfirmed === "Unconfirmed: no counsel", col);
  ok("R1.105 W1: the activity log's period is a floor (7 years) and the closed client files' one a reminder, said in words", periods.find((p) => p.class === "activity_log")?.kind === "FLOOR" && periods.find((p) => p.class === "closed_client_file")?.kind === "REMINDER" && /not a lock/.test(kp.body?.closedClientFiles?.words ?? ""), kp.body?.closedClientFiles);
  const anon = await j("GET", "/api/platform/keep-periods");
  ok("R1.105 W1 fail: the keep periods are refused with no session (401)", anon.status === 401, anon.status);
  const auditBefore = Number(sql(`select count(*) from audit_event where firm_id = '${firmA}' and action = 'platform.setting.change'`));
  const below = await j("PUT", "/api/platform/keep-periods/closed-client-files", { years: 4 }, tOwner);
  ok("R1.105 W1 fail: 4 years (below the College's 6) with no reason is refused on the reason field, in words; nothing saved", below.status === 422 && !!below.body?.fields?.reason && /College/.test(below.body?.detail ?? "") && Number(sql(`select count(*) from audit_event where firm_id = '${firmA}' and action = 'platform.setting.change'`)) === auditBefore, below.body);
  const byOfficer = await j("PUT", "/api/platform/keep-periods/closed-client-files", { years: 8 }, tOfficer);
  ok("R1.105 W1 fail: a Case Officer (no agent/legal-settings:manage) cannot change it (403)", byOfficer.status === 403, byOfficer.status);
  const saved = await j("PUT", "/api/platform/keep-periods/closed-client-files", { years: 8 }, tOwner);
  const after = await j("GET", "/api/platform/keep-periods", undefined, tOwner);
  ok("R1.105 W1: the Owner saves 8 years; the read says it in words and the row's period is 8", saved.status === 200 && saved.body?.saved === true && after.body?.closedClientFiles?.years === 8 && after.body?.periods?.find((p: { class: string }) => p.class === "closed_client_file")?.years === 8, { saved: saved.body, read: after.body?.closedClientFiles });
  ok("R1.105 W1: the save writes one audit line (platform.setting.change)", Number(sql(`select count(*) from audit_event where firm_id = '${firmA}' and action = 'platform.setting.change'`)) === auditBefore + 1);

  // ------------------------------------------------------------------------------------------ W2: deleting inside it refused
  const line = sql(`select id from audit_event where firm_id = '${firmA}' order by at desc limit 1`);
  let refusedWords = "";
  try { as("xr_app", `begin; select set_config('app.firm_id', '${firmA}', true); delete from audit_event where id = '${line}'; commit;`); } catch (e) { refusedWords = String((e as { stderr?: string }).stderr ?? e); }
  ok("R1.105 W2: underneath, an activity-log line cannot be deleted, even by the app's database role (the audit table's insert-only rule, AUD-1; not the keep-period check itself)", /never changed or deleted/.test(refusedWords) && sql(`select count(*) from audit_event where id = '${line}'`) === "1", refusedWords.slice(0, 200));
  // QA-801: PF-21d's real path. A person of firm A with a money record (a tax treatment, client_financial: 7 years) and an
  // activity-log line naming them; a "delete my data" request on the register (Sample), approved by our Platform Owner.
  const tag = Date.now().toString(36);
  const kept = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Kept', 'Sample', 'kept.${tag}@example.com', 'seed:J-105', now()) returning id`);
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firmA}', 'seed:J-105', now()) on conflict (firm_id) do nothing`);
  sql(`insert into money_party_tax_treatment (firm_id, person_id, treatment, updated_by, updated_at) values ('${firmA}', '${kept}', 'EXEMPT', 'seed:J-105', now())`);
  sql(`insert into audit_event (id, workspace_id, actor, action, entity, entity_key, summary, firm_id) select gen_random_uuid(), workspace_id, 'seed:J-105', 'fo.person.create', 'fo_person', '${kept}', 'A person was added (Sample)', '${firmA}' from audit_event where firm_id = '${firmA}' and workspace_id is not null limit 1`);
  const moneyRows = () => sql(`select count(*) from money_party_tax_treatment where firm_id = '${firmA}' and person_id = '${kept}'`);
  const personLines = () => sql(`select count(*) from audit_event where firm_id = '${firmA}' and entity_key = '${kept}'`);
  const reqId = sql(`insert into plat_data_request (id, type, received_on, target_date, firm_id, person_id, requester_name, requester_email, recorded_by) values (gen_random_uuid(), 'DELETION', current_date - 2, current_date + 28, '${firmA}', '${kept}', 'Kept Sample', 'kept.${tag}@example.com', 'staff:seed') returning id`);
  sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), 'owner.j105@expatready.example.com', 'Owner (Sample)') on conflict (email) do update set display_name = excluded.display_name returning id)
    insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id)`);
  const tOur = (await j("POST", "/api/system/session/local", { email: "owner.j105@expatready.example.com", secondStep: true })).body?.token as string | undefined;
  const approve = await j("POST", `/api/system/erasure/requests/${reqId}/approve`, {}, tOur);
  ok("R1.105 W2: our Platform Owner approves the person's erasure through PF-21d's route (200); it is scheduled 7 days on, not erased yet",
    approve.status === 200 && moneyRows() === "1" && sql(`select erase_on is not null from plat_data_request where id = '${reqId}'`) === "t", { status: approve.status, body: approve.body });
  sql(`update plat_data_request set erase_on = current_date - 1 where id = '${reqId}'`);   // the 7-day window passed, as the clock would (a day back: the job counts days in Toronto, the database in UTC)
  let sentErasure = "not sent";   // the job sent by its name in PF-14's envelope, as its schedule writes it
  try { sql(`insert into platform_jobs.job (name, data) values ('platform.register.erasure_daily', jsonb_build_object('key', 'platform.register.erasure_daily', 'firmId', null, 'payload', '{}'::jsonb, 'recurring', true))`); sentErasure = "sent"; } catch (e) { sentErasure = String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; }
  const reqStatus = () => sql(`select status::text from plat_data_request where id = '${reqId}'`);
  for (let i = 0; i < 60 && sentErasure === "sent" && !["HELD", "COMPLETED"].includes(reqStatus()); i++) await wait(1000);
  const steps = sql(`select coalesce(string_agg(note, ' | '), '') from plat_data_request_event where request_id = '${reqId}'`);
  ok("R1.105 W2: the daily erasure job, run by its name after the window, ends the request HELD (partial, never a false COMPLETED) with the front office's KEPT step naming the money records and the activity-log lines",
    reqStatus() === "HELD" && /front-office: KEPT/.test(steps) && /money records/.test(steps) && /activity log lines/.test(steps), { sentErasure, status: reqStatus(), steps: steps.slice(0, 400) });
  ok("R1.105 W2 fail: the floored rows stay: the person's money record and their activity-log line are still there after the erasure",
    moneyRows() === "1" && Number(personLines()) >= 1, { money: moneyRows(), lines: personLines() });

  // ------------------------------------------------------------------------------------------ W3: a leaving firm is on payment hold (SA-2-6)
  // The subscription ended (Stripe's "canceled" → the firm on hold, PF-5 part 2's webhook): written as the webhook writes it.
  sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${firmL}'`);
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${firmL}', 'firm.payment_hold', '${firmL}', jsonb_build_object('firmId', '${firmL}'::text, 'reason', 'payment needed'), now() - interval '30 days')`);
  const holdAt = new Date(sql(`select to_char(max(occurred_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from module_event where firm_id = '${firmL}' and type = 'firm.payment_hold'`));
  const day90 = new Date(holdAt.getTime() + 90 * 86_400_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/stripe\.com/, (r) => { stripe.push(r.request().url()); return r.abort(); });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-solo"); await p.getByLabel("Work email").fill(ownerL); await p.getByRole("button", { name: "Sign in" }).click();
  await p.locator("[data-account], [data-terms-page], [data-billing-summary]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const tL = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const holdWords = (await p.locator("[data-billing-hold]").innerText().catch(() => "")).replace(/\s+/g, " ");
  const longDay = (d: Date) => [d.toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), d.toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }), d.toISOString().slice(0, 10)];
  const bill = await j("GET", "/api/platform/billing", undefined, tL);
  ok("R1.105 W3: the leaving firm's Owner signs in on screen and Plan and billing (200) says the firm is on hold and its data is kept until day 90",
    bill.status === 200 && /kept until/i.test(holdWords) && bill.body?.hold?.deletionDate?.slice(0, 10) === day90.toISOString().slice(0, 10), { holdWords, deletionDate: bill.body?.hold?.deletionDate, day90: longDay(day90) });
  await shot(p, "w3-billing-on-hold-1440");
  const leadsBefore = sql(`select count(*) from fo_lead where firm_id = '${firmL}'`);
  const write = await j("POST", "/api/front-office/leads", { requestId: globalThis.crypto.randomUUID(), givenNames: "Client", familyName: "A", email: `client.a.${Date.now()}@example.com`, source: "Phone call (Sample)" }, tL);
  ok("R1.105 W3 fail: a write by the leaving firm is refused (402) in plain words; nothing is stored", write.status === 402 && /on hold/.test(write.body?.detail ?? "") && sql(`select count(*) from fo_lead where firm_id = '${firmL}'`) === leadsBefore, { status: write.status, detail: write.body?.detail });

  const read = await j("GET", "/api/front-office/leads", undefined, tL);
  ok("R1.105 W3 fail: a read outside the payment screens (the Leads list) is refused (402) with the on-hold words (SA-02 SA-2-6; Lead 1 ruling on #4616 and #2992, 2 Dec)", read.status === 402 && /on hold/.test(read.body?.detail ?? ""), { status: read.status, detail: read.body?.detail });

  // ------------------------------------------------------------------------------------------ W4: exported
  // PF-11 part 1 (#3411): POST {operationId} (201), the list until READY, then GET :id/download (a zip), all @HoldOpen.
  // qa F (3 Dec): split into the API half (PF-11 part 1) and the screen half (PF-11s), so each gap reads on its own.
  const exportAsk = await j("POST", "/api/platform/firm-export", { operationId: globalThis.crypto.randomUUID() }, tL);
  let ready: { id?: string; state?: string } | undefined;
  for (let i = 0; i < 30 && [200, 201].includes(exportAsk.status); i++) {
    const l = await j("GET", "/api/platform/firm-export", undefined, tL);
    const rows = (Array.isArray(l.body) ? l.body : l.body?.exports ?? l.body?.items ?? []) as { id?: string; state?: string }[];
    ready = rows.find((r) => r.id === exportAsk.body?.id) ?? rows[0];
    if (ready?.state === "READY" || ready?.state === "FAILED") break;
    await wait(1000);
  }
  let zipOk = false, zipBytes = 0;
  if (ready?.state === "READY") {
    const d = await fetch(`${BASE}/api/platform/firm-export/${ready.id}/download`, { headers: { authorization: `Bearer ${tL}` } });
    const buf = Buffer.from(await d.arrayBuffer()); zipBytes = buf.length;
    zipOk = d.status === 200 && /zip/.test(d.headers.get("content-type") ?? "") && buf.subarray(0, 2).toString() === "PK";
  }
  ok("R1.105 W4: the leaving firm's Owner requests the firm's data while on hold (201), it becomes READY and downloads as a zip (PF-11 part 1, @HoldOpen)",
    exportAsk.status === 201 && zipOk, { request: exportAsk.status, state: ready?.state, zipBytes });
  await p.reload(); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const downloadOffered = (await p.getByRole("button", { name: /download (your|the firm's) data/i }).count()) + (await p.getByRole("link", { name: /download (your|the firm's) data/i }).count());
  ok("R1.105 W4 (missing: PF-11s, the Download your data panel and Settings → Export): Plan and billing on hold offers the firm's data download on screen",
    downloadOffered > 0, { downloadOffered });

  // ------------------------------------------------------------------------------------------ W5: closed at 90, never early
  const rowsL = () => Number(sql(`select (select count(*) from platform_staff where firm_id = '${firmL}') + (select count(*) from fo_person where firm_id = '${firmL}')`));
  const rows30 = rowsL();
  ok("R1.105 W5: never deleted early: on day 30 of the hold the firm is not deleted and keeps every row", sql(`select status from platform_firm where id = '${firmL}'`) === "PAYMENT_HOLD" && rows30 > 0, { rows30 });
  // module_event is insert-only: a newer hold line dated 91 days ago (the account reads the newest by seq).
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${firmL}', 'firm.payment_hold', '${firmL}', jsonb_build_object('firmId', '${firmL}'::text, 'reason', 'payment needed'), now() - interval '91 days')`);
  const past = await j("GET", "/api/platform/billing", undefined, tL);
  ok("R1.105 W5: on day 91 Plan and billing's deletion date has passed (the 90-day clock ran out)", !!past.body?.hold?.deletionDate && new Date(past.body.hold.deletionDate).getTime() < Date.now(), past.body?.hold);
  const schedules = sql(`select string_agg(name, ',') from platform_jobs.schedule`);
  const closer = schedules.split(",").filter((n) => /clos|exit|firm.*(purge|delete)/i.test(n) && !/signup/.test(n)).sort((a, b) => Number(!/closure/.test(a)) - Number(!/closure/.test(b)));   // the close first
  // Run the closing job now (as its daily schedule would), rather than wait a day: one job sent by its own name.
  let sent = "no closing job";
  if (closer.length) { try { sql(`insert into platform_jobs.job (name, data) values ('${closer[0]}', jsonb_build_object('key', '${closer[0]}', 'firmId', null, 'payload', '{}'::jsonb, 'recurring', true))`); sent = "sent"; } catch (e) { sent = String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } }
  for (let i = 0; i < 30 && sent === "sent" && sql(`select status from platform_firm where id = '${firmL}'`) !== "DELETED"; i++) await wait(1000);
  ok("R1.105 W5 (missing: AUD-2c, the Object Lock bucket (an outside unblock; a copy has CLOSURE_ARCHIVE unset), the case side's sections in the firm's export (client money's are in since PF-11 part 2b); PF-11c part 2's purge follows the close the same morning (tests/check_pf11c_purge.ts): until then PF-11c part 1 closes no firm and raises firm_closure_blocked): the closing job, run now, closes a firm whose 90 days ran out, its export archived first; the firm reads closed (DELETED)",
    closer.length > 0 && sql(`select status from platform_firm where id = '${firmL}'`) === "DELETED", { closingJobs: closer, sent, status: sql(`select status from platform_firm where id = '${firmL}'`) });

  // ------------------------------------------------------------------------------------------ W6: sizes, axe, errors
  for (const width of [400, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 }); await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 }); await wait(300);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    ok(`R1.105 W6: Plan and billing on hold at ${width} px: no sideways scroll, axe clean`, wide <= 1 && axe.violations.length === 0, { wide, axe: axe.violations.map((v) => `${v.id} (${v.nodes.length})`) });
    if (width === 400) await shot(p, "w6-billing-on-hold-400");
  }
  ok("R1.105: no page error in the browser, and no request reached stripe.com", errors.length === 0 && stripe.length === 0, { errors, stripe });
  await ctx.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
