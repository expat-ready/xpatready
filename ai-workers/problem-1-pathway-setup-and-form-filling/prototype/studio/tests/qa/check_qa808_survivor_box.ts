// qa check, QA-808 (R1.48 clause 1, R1.29 clause 2), after its fix #4529 ("the Messages box follows a merge"): two
// bookings with one email, the first hard-bounced; the automatic merge at arrival merges the second booking's person into
// the first (FO-9b part 2b). The SURVIVOR's Messages box must show both emails: the first Bounced, the second "Not sent:
// an earlier email to this address bounced" (SUPPRESSED, HARD_BOUNCE).
//   Q1 data: the first confirmation BOUNCED and the address suppressed; the second SUPPRESSED; two people, one merged into
//      the other (the survivor).
//   Q2 API: GET /api/platform/messages for the survivor (FO_PERSON) lists both messages, each with its state.
//   Q3 by screens: every lead page for that email (all sit on the survivor) shows, in its Messages box, a Bounced line and
//      the "Not sent: an earlier email to this address bounced" line. (The front office has no person page: the lead page
//      is where a person's Messages box is shown, "Every email to this person, from any of their leads".)
// Fails before #4529 (the box read only the lead's own person); passes after. Sample data only; local email adapter.
// Run from prototype/ (never :4400):
//   zsh studio/tools/isolated.sh qa808 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa808 4475 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa808_survivor_box.ts qa808 4475
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { copyFirmHoursTo } from "../../api/src/front-office/booking-seed.ts";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { SAMPLE_BOUNCE_ADDRESSES } from "../../api/src/platform/messages/channels/email/local.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa808", Number(process.argv[3] ?? 4475)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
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
  await book("Sample");
  const bounced = await until(async () => rows().some((r) => r.state === "BOUNCED"), 150_000);
  await book("Sample");
  await until(async () => rows().length >= 2 && rows().some((r) => r.state === "SUPPRESSED"), 60_000);
  const all = rows(), first = all.find((r) => r.state === "BOUNCED"), second = all.find((r) => r.state === "SUPPRESSED");
  const people = rawSql(`select id || '|' || coalesce(merged_into_id::text, '') from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' order by created_at`).trim().split("\n").filter(Boolean).map((l) => l.split("|"));
  const survivor = people.find(([, into]) => !into)?.[0] ?? "";
  const mergedAway = people.filter(([, into]) => into === survivor).map(([id]) => id);
  ok("Q1 data: the first confirmation BOUNCED and the address suppressed once; the second SUPPRESSED (HARD_BOUNCE); its person was merged into the survivor at arrival",
    bounced && !!first && !!second && /HARD_BOUNCE/.test(second.reason ?? "") && sql(`select count(*) from msg_suppression where firm_id = '${firmId}' and address = '${address}' and reason = 'HARD_BOUNCE'`) === "1"
      && !!survivor && mergedAway.length >= 1 && (second.subject === survivor || mergedAway.includes(second.subject ?? "")), { all, people });

  const api = await fetch(`${BASE}/api/platform/messages?subjectKind=FO_PERSON&subjectId=${survivor}`, { headers: { authorization: `Bearer ${token}` } });
  const apiText = await api.text();
  ok("Q2 API: the survivor's messages list both emails (the bounced one and the stopped one), each with its state",
    api.status === 200 && !!first && !!second && apiText.includes(first.id) && apiText.includes(second.id) && /BOUNCED/.test(apiText) && /SUPPRESSED/.test(apiText), { status: api.status, text: apiText.slice(0, 400) });

  const leads = rawSql(`select l.id || '|' || l.person_id from fo_lead l join fo_person p on p.id = l.person_id where l.firm_id = '${firmId}' and lower(p.email) = '${address}' order by l.created_at`).trim().split("\n").filter(Boolean).map((l) => l.split("|"));
  const seen: Record<string, string> = {};
  for (const [leadId] of leads) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p: Page = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
    await p.goto(`${BASE}/front-office/leads/${leadId}`);
    const box = p.locator("[data-messages-panel]");
    await box.getByText(/Not sent: an earlier email to this address bounced/).first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    seen[leadId] = (await box.count()) ? (await box.innerText()).replace(/\s+/g, " ").slice(0, 600) : "(no Messages box)";
    await ctx.close();
  }
  ok("Q3 by screens: every lead page for that email (on the survivor) shows a Bounced line and the \"Not sent: an earlier email to this address bounced\" line in its Messages box",
    leads.length >= 1 && leads.every(([, pid]) => pid === survivor) && Object.values(seen).every((t) => /Bounced/.test(t) && /Not sent: an earlier email to this address bounced/.test(t)), { leads, seen });
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
