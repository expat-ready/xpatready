// qa (R1.48 reopened, 1 Dec; the founder's human sample of 29 Nov "not aligned", P-878, P-782 (1)): after a hard bounce,
// the next email to that address is stopped, and staff can see that it was stopped. A visitor books twice on the firm's
// public booking page (by screens) with a Sample address the local adapter hard-bounces (SAMPLE_BOUNCE_ADDRESSES); the
// first confirmation bounces and the address is suppressed; the second booking's confirmation is stopped. Checked:
//   B1 (Major) the stopped message is on the record staff open: the lead page's Messages box of a lead for that email
//      shows it (stopped, in words), and the stopped row's subject is a person who has a lead;
//   B2 (Minor) the visitor is not told "We have sent the details to ..." when the address is suppressed;
//   B3 (Minor, the founder's A538, AG02-D6) a known person's new enquiry makes a NEW lead on its own person with the
//      possible-match ("Asked again") notice and one alert to the matched lead's owner; nothing is linked or merged by itself;
//   B4 (Minor) a message that ends Failed raises a staff alert or a staff-visible line (read from the code: messages.ts).
// Fails today on each finding; passes when fixed. Sample rows only; US$0, no model call, no real email. Run from prototype/:
//   zsh studio/tools/isolated.sh qa48 4474 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa48 4474 stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r148_bounce_seen.ts qa48 4474
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { copyFirmHoursTo } from "../../api/src/front-office/booking-seed.ts";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { SAMPLE_BOUNCE_ADDRESSES } from "../../api/src/platform/messages/channels/email/local.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa48", Number(process.argv[3] ?? 4474)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = sql(`select id from platform_firm where key = 'sample-firm'`);
const [hostId, ownerEmail] = sql(`select (select id from platform_staff where actor_id = 'user-O') || '|' || (select email from platform_staff where actor_id = 'user-R')`).split("|");
if (sql(`select count(*) from fo_consultation_type where firm_id = '${firmId}' and slug = 'free'`) === "0") {
  await copyFirmHoursTo(db, firmId, [hostId]);
  await db.foConsultationType.create({ data: { firmId, slug: "free", name: "Free consultation", modes: ["VIDEO"], hostStaffIds: [hostId], minutes: 30, windowDays: 60 } });
}
ok("setup: the Sample firm, its front office and a consultation type", !!firmId && fo.failed.length === 0, fo.failed);
const token = await (async () => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) { console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2); }
  return b.token;
})();

const address = SAMPLE_BOUNCE_ADDRESSES[1];   // "bounce.sample@example.com": the local adapter's hard bounce
type Row = { id: string; state: string; reason: string | null; kind: string | null; subject: string | null };
const rows = (): Row[] => JSON.parse(rawSql(`select coalesce(json_agg(json_build_object('id', id, 'state', state, 'reason', state_reason, 'kind', subject_kind, 'subject', subject_id) order by created_at), '[]') from msg_outbox where firm_id = '${firmId}' and lower(address) = '${address}'`).trim() || "[]");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
async function book(family: string): Promise<string> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), v = await ctx.newPage();
  v.on("pageerror", (e) => errors.push(String(e)));
  await v.goto(`${BASE}/book/sample-firm`); await v.locator("[data-type-card]").first().waitFor({ timeout: 30_000 });
  await v.getByRole("link", { name: "Choose Free consultation", exact: true }).click(); await v.getByRole("heading", { name: "Choose a time" }).waitFor();
  const days = v.locator('[role="group"] button:not([disabled])');
  for (let i = 0; i < 3 && (await days.count()) === 0; i++) { await v.getByRole("button", { name: "Next month" }).click(); await v.waitForTimeout(800); }
  await days.first().click(); await v.locator("[data-day-times] li button").first().click();
  await v.getByRole("heading", { name: "Your details" }).waitFor();
  await v.getByLabel("Given names").fill("Visitor"); await v.getByLabel("Family name").fill(family); await v.getByLabel("Email").fill(address);
  await v.waitForTimeout(3500);   // the form's minimum fill time
  await v.getByRole("button", { name: "Book this time" }).click();
  const done = v.locator('[data-public-state="booked"]'); await done.waitFor({ timeout: 20_000 });
  const text = await done.innerText(); await ctx.close(); return text;
}

try {
  // ---------------------------------------------------------------------------------------------- the first booking bounces
  await book("Sample");
  const bounced = await until(async () => rows().some((r) => r.state === "BOUNCED"), 150_000);
  ok("before: the first confirmation hard-bounces and the address is suppressed once (R1.48 clause 2's start)",
    bounced && sql(`select count(*) from msg_suppression where firm_id = '${firmId}' and address = '${address}' and reason = 'HARD_BOUNCE'`) === "1", rows());

  // ---------------------------------------------------------------------------------------------- the second booking, same email
  const confirm2 = await book("Sample");
  await until(async () => rows().length >= 2, 60_000);
  const all = rows(), second = all[all.length - 1];
  ok("data: the second confirmation is stopped (not sent to the suppressed address)", all.length >= 2 && second.state === "SUPPRESSED", all);
  const people = rawSql(`select id from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' order by created_at`).trim().split("\n").filter(Boolean);
  const leads = rawSql(`select l.id || '|' || l.person_id || '|' || l.state from fo_lead l join fo_person p on p.id = l.person_id where l.firm_id = '${firmId}' and lower(p.email) = '${address}' order by l.created_at`).trim().split("\n").filter(Boolean).map((s) => s.split("|"));
  const subjectHasLead = !!second.subject && leads.some(([, pid]) => pid === second.subject);
  ok("B1 data: the stopped message is filed under a person who has a lead (the record staff open)", subjectHasLead, { second, people, leads });

  // B1 by screens: every lead for that email; does any lead page's Messages box show the stopped message?
  const seen: Record<string, string> = {};
  for (const [leadId] of leads) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p: Page = await ctx.newPage();
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
    await p.goto(`${BASE}/front-office/leads/${leadId}`);
    const box = p.locator("[data-messages-panel]"); await box.waitFor({ timeout: 30_000 }).catch(() => undefined);
    await p.waitForTimeout(1500);
    seen[leadId] = (await box.count()) ? (await box.innerText()).replace(/\s+/g, " ").slice(0, 400) : "(no Messages box)";
    await ctx.close();
  }
  const stoppedWords = /stopped|not sent|suppress|bounced address|blocked/i;
  ok("B1 (Major) by screens: a lead page's Messages box shows the second confirmation as stopped, in words",
    Object.values(seen).some((t) => stoppedWords.test(t)), seen);

  // ---------------------------------------------------------------------------------------------- B2 the visitor's words
  ok("B2 (Minor): the visitor is not told \"We have sent the details to ...\" when nothing can be sent to that address",
    !/We have sent the details to/i.test(confirm2), confirm2.replace(/\s+/g, " ").slice(0, 300));

  // ---------------------------------------------------------------------------------------------- B3 the founder's A538 (AG02-D6)
  await new Promise((r) => setTimeout(r, 10_000));   // the arrival's background job (the automatic merge, FO-9b part 2b) has run by now
  const ppl = rawSql(`select id || '|' || coalesce(merged_into_id::text, '') from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' order by created_at`).trim().split("\n").filter(Boolean).map((x) => x.split("|"));
  ok("B3a (Minor, A538): the second booking's person is not merged or linked by itself (two live people with that email)",
    ppl.length === 2 && ppl.every(([, m]) => m === ""), ppl);
  const [first, second2] = ppl.map(([id]) => id);
  const nl = rawSql(`select l.id || '|' || l.person_id || '|' || l.state || '|' || coalesce(l.possible_match_person_id::text, '') from fo_lead l where l.firm_id = '${firmId}' and l.person_id in ('${first}', '${second2 ?? first}') order by l.created_at desc limit 1`).trim().split("|");
  const firstOwner = sql(`select coalesce(owner_staff_id::text, '') from fo_lead where firm_id = '${firmId}' and person_id = '${first}' order by created_at limit 1`);
  let notice = "";
  if (nl[0]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p: Page = await ctx.newPage();
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
    await p.goto(`${BASE}/front-office/leads/${nl[0]}`); await p.waitForTimeout(3000);
    notice = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
    await ctx.close();
  }
  ok("B3b (Minor, A538): the new lead is OPEN on the second person, flagged as a possible match of the first, and its page shows the possible-match notice",
    nl[1] === second2 && nl[2] === "OPEN" && nl[3] === first && /possible match|same email|asked again/i.test(notice), { lead: nl, notice: notice.slice(0, 200) });
  const alerts = firstOwner ? sql(`select count(*) from msg_notification where firm_id = '${firmId}' and staff_id = '${firstOwner}' and item_id = '${nl[0]}' and kind <> 'lead-assigned'`) : "0";
  ok("B3c (Minor, A538): the matched person's lead owner gets one alert for the new lead", alerts === "1", { owner: firstOwner, alerts });

  // ---------------------------------------------------------------------------------------------- B4 Failed tells staff
  const src = readFileSync(join(STUDIO, "api", "src", "platform", "messages", "send", "messages.ts"), "utf8");
  // The whole file except the daily cap's alert: any alert raised or queued anywhere in it counts (the FAILED path is the only other place one belongs).
  const noCap = src.replace(/CAP_ALERT_QUEUE[^\n]*/g, "").replace(/send_cap_reached[^\n]*/g, "");
  ok("B4 (Minor, read from the code): messages.ts raises or queues a staff alert besides the daily cap's (none today: FAILED is written with a log line only)",
    /alerts\(\)\.raise|ALERT_QUEUE|\.raise\(/.test(noCap), "messages.ts: the only alert is the daily cap's");
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
