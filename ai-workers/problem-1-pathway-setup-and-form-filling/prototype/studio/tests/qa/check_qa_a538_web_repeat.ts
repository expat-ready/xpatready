// qa (the founder's A538, 1 Dec; AG02-D6, AG-2-68 rules 1-2, 13): a known person's repeat enquiry through the web form
// makes a NEW lead on its own person, with the "Asked again" (possible-match) notice and one alert to the matched person's
// owner; nothing links or merges by itself (staff click Link). A visitor sends the firm's public web form twice (by
// screens) with the same email; the first lead is given an owner before the second send (stand-in, said: SQL, as a take
// would). Fails today on each difference; passes when main follows A538. Sample rows only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh qa538 4476 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa538 4476 stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_a538_web_repeat.ts qa538 4476
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { chromium, type Page } from "playwright";
import { ensureBookingWording, seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa538", Number(process.argv[3] ?? 4476)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const formToken = randomBytes(24).toString("base64url");
await db.$transaction((tx) => ensureBookingWording(tx, firmId, "seed:qa-a538"));   // a firm EMAIL MARKETING wording the form can pin (Sample)
const wordingId = sql(`select id from msg_consent_wording where firm_id = '${firmId}' and channel = 'EMAIL' and purpose = 'MARKETING' order by published_at desc limit 1`);
sql(`update fo_web_form set enabled = true, public_token = '${formToken}', consent_wording_version_id = '${wordingId}', updated_by = 'seed:qa-a538', updated_at = now() where firm_id = '${firmId}'`);
ok("setup: the Sample firm's front office, its web form enabled", !!firmId && fo.failed.length === 0 && sql(`select count(*) from fo_web_form where firm_id = '${firmId}' and enabled`) === "1", fo.failed);
const token = await (async () => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) { console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2); }
  return b.token;
})();

const email = `qa538.${Date.now().toString(36)}@example.com`;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
async function send(): Promise<boolean> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/front-office/web-form/${formToken}`);
  await p.getByLabel("First name").waitFor({ timeout: 30_000 });
  await p.getByLabel("First name").fill("Repeat"); await p.getByLabel("Last name (optional)").fill("Sample"); await p.getByLabel("Email", { exact: true }).fill(email);
  await p.getByRole("button", { name: "Send my enquiry" }).click();   // the page waits out its minimum fill time
  await p.locator('[data-form-state="thanks"], [role="alert"]').first().waitFor({ timeout: 20_000 });
  const thanks = await p.locator('[data-form-state="thanks"]').count() === 1; await ctx.close(); return thanks;
}
const people = () => rawSql(`select id || '|' || coalesce(merged_into_id::text, '') from fo_person where firm_id = '${firmId}' and lower(email) = '${email}' order by created_at`).trim().split("\n").filter(Boolean).map((x) => x.split("|"));

try {
  ok("W1: the first enquiry is sent by screens and makes one lead", await send() && await until(async () => people().length === 1, 30_000));
  const [first] = people()[0];
  sql(`update fo_lead set owner_staff_id = '${ownerId}' where firm_id = '${firmId}' and person_id = '${first}'`);   // stand-in (said): the first lead has an owner, as a take would leave it
  ok("W2: the repeat enquiry (same email) is sent by screens", await send());
  await until(async () => people().length === 2, 30_000);
  // The automatic merge at arrival (FO-9b part 2b) runs as a job after the arrival: wait until it has merged, or 20 s.
  await until(async () => people().some(([, m]) => m !== ""), 20_000);
  const ppl = people(), second = ppl[1]?.[0];
  const leads = rawSql(`select l.id || '|' || l.person_id || '|' || l.state || '|' || coalesce(l.possible_match_person_id::text, '') from fo_lead l join fo_person p on p.id = l.person_id or p.merged_into_id = l.person_id where l.firm_id = '${firmId}' and lower(p.email) = '${email}' group by l.id order by l.created_at`).trim().split("\n").filter(Boolean).map((x) => x.split("|"));
  const newest = leads[leads.length - 1] ?? [];
  ok("A1 (A538): the repeat enquiry makes a NEW lead (two leads for that email)", leads.length === 2, leads);
  ok("A2 (A538, AG-2-68 rule 1): nothing merges or links by itself: the second enquiry keeps its own live person", ppl.length === 2 && ppl.every(([, m]) => m === "") && newest[1] === second, ppl);
  let page = "";
  if (newest[0]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p: Page = await ctx.newPage();
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
    await p.goto(`${BASE}/front-office/leads/${newest[0]}`);
    await p.locator("main").waitFor({ timeout: 30_000 }); await p.waitForTimeout(2000);
    page = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
    await ctx.close();
  }
  ok("A3 (A538, AG-2-68 rule 2): the new lead is flagged as a possible match of the first person and its page shows the \"Asked again\" / possible-match notice",
    newest[3] === first && /possible match|same email|asked again/i.test(page), { lead: newest, page: page.slice(0, 220) });
  const alerts = newest[0] ? sql(`select count(*) from msg_notification where firm_id = '${firmId}' and staff_id = '${ownerId}' and item_id = '${newest[0]}' and kind <> 'lead-assigned'`) : "0";
  ok("A4 (A538, AG-2-68 rule 13): the matched person's owner gets one alert for the new lead (assumed filed on the new lead; any kind but lead-assigned)", alerts === "1", { alerts });
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
