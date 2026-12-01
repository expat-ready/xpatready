// qa (the founder's A544, 1 Dec; AG-2-84 rule 8): a booking by a person who has an open lead and no prospect attaches to
// that lead: no new lead, no new person, the booking on that person's record. A visitor books twice on the firm's public
// booking page (by screens) with the same name and email; the first booking makes the lead (no prospect is engaged).
// Fails today on each difference; passes when main follows A544. Sample rows only; US$0, no model call, no real email.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa544 4477 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa544 4477 stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_a544_booking_attach.ts qa544 4477
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { copyFirmHoursTo } from "../../api/src/front-office/booking-seed.ts";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa544", Number(process.argv[3] ?? 4477)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = sql(`select id from platform_firm where key = 'sample-firm'`);
const hostId = sql(`select id from platform_staff where actor_id = 'user-O'`);
if (sql(`select count(*) from fo_consultation_type where firm_id = '${firmId}' and slug = 'free'`) === "0") {
  await copyFirmHoursTo(db, firmId, [hostId]);
  await db.foConsultationType.create({ data: { firmId, slug: "free", name: "Free consultation", modes: ["VIDEO"], hostStaffIds: [hostId], minutes: 30, windowDays: 60 } });
}
ok("setup: the Sample firm, its front office and a consultation type", !!firmId && fo.failed.length === 0, fo.failed);

const email = `qa544.${Date.now().toString(36)}@example.com`;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
async function book(): Promise<boolean> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), v = await ctx.newPage();
  v.on("pageerror", (e) => errors.push(String(e)));
  await v.goto(`${BASE}/book/sample-firm`); await v.locator("[data-type-card]").first().waitFor({ timeout: 30_000 });
  await v.getByRole("link", { name: "Choose Free consultation", exact: true }).click(); await v.getByRole("heading", { name: "Choose a time" }).waitFor();
  const days = v.locator('[role="group"] button:not([disabled])');
  for (let i = 0; i < 3 && (await days.count()) === 0; i++) { await v.getByRole("button", { name: "Next month" }).click(); await v.waitForTimeout(800); }
  await days.first().click(); await v.locator("[data-day-times] li button").first().click();
  await v.getByRole("heading", { name: "Your details" }).waitFor();
  await v.getByLabel("Given names").fill("Again"); await v.getByLabel("Family name").fill("Sample"); await v.getByLabel("Email").fill(email);
  await v.waitForTimeout(3500);   // the form's minimum fill time
  await v.getByRole("button", { name: "Book this time" }).click();
  const done = await v.locator('[data-public-state="booked"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await ctx.close(); return done;
}
const people = () => rawSql(`select id || '|' || coalesce(merged_into_id::text, '') from fo_person where firm_id = '${firmId}' and lower(email) = '${email}' order by created_at`).trim().split("\n").filter(Boolean).map((x) => x.split("|"));
const bookings = () => rawSql(`select b.person_id from fo_booking b join fo_person p on p.id = b.person_id where b.firm_id = '${firmId}' and lower(p.email) = '${email}' order by b.created_at`).trim().split("\n").filter(Boolean);

try {
  ok("W1: the first booking (by screens) makes one person and one OPEN lead, no prospect",
    await book() && await until(async () => people().length === 1, 30_000)
      && sql(`select count(*) from fo_lead l join fo_person p on p.id = l.person_id where l.firm_id = '${firmId}' and lower(p.email) = '${email}' and l.state = 'OPEN'`) === "1"
      && sql(`select count(*) from fo_prospect r join fo_person p on p.id = r.primary_contact_person_id where r.firm_id = '${firmId}' and lower(p.email) = '${email}'`) === "0");
  const [first] = people()[0];
  ok("W2: the second booking, same name and email, is made by screens", await book());
  await until(async () => bookings().length === 2, 30_000);
  // The automatic merge at arrival (FO-9b part 2b) runs as a job after the arrival: wait until it has merged, or 20 s.
  await until(async () => people().some(([, m]) => m !== ""), 20_000);
  const ppl = people(), bk = bookings();
  const leads = rawSql(`select l.id || '|' || l.state from fo_lead l where l.firm_id = '${firmId}' and l.person_id in (${ppl.map(([id]) => `'${id}'`).join(",")}) order by l.created_at`).trim().split("\n").filter(Boolean);
  ok("C1 (A544): the second booking makes no new lead (one lead for that email)", leads.length === 1, leads);
  ok("C2 (A544): the second booking makes no new person record (none created, merged or not)", ppl.length === 1, ppl);
  ok("C3 (A544): both bookings sit on the first person's record", bk.length === 2 && bk.every((p) => p === first), { first, bookings: bk });
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
