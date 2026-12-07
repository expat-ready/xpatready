// QA-808 (Bug, Major; R1.48 "Each message shows Sent, Delivered, Bounced or Failed" + R1.29 "merge keeps both histories";
// founder A543, 1 Dec: "a merge keeps message and bounce history"): after FO-9b's automatic merge at arrival, the Messages
// box of the surviving person's lead and of the person reads the messages of every person merged into it, so a hard bounce
// and the stopped (SUPPRESSED) second email show on the record staff open. A visitor books twice by screens on
// /book/sample-firm with the local adapter's Sample hard-bounce address (SAMPLE_BOUNCE_ADDRESSES); the first confirmation
// bounces and the address is suppressed; the second booking makes a second person, merged at arrival into the first, and
// its confirmation is stopped. Checked, each with a pass and a fail:
//   S1 the survivor's lead page (screen, 1440 px): its Messages box shows Bounced and "Not sent: an earlier email to this
//      address bounced";
//   S2 GET /api/platform/messages for every lead of that email (LEAD) and for the survivor (FO_PERSON): both messages,
//      BOUNCED and SUPPRESSED; the merged-away person, read directly, still reads only its own (nothing moved);
//   S3 an unrelated person of the firm reads none of them; mergedLineage follows a merge of a merge, is bounded in depth and
//      never crosses firms (the helper itself, on this copy's database).
// The person view has no screen of its own on main (the panel is mounted on the lead page only), so S2 reads it by API.
// Sample rows only; US$0, no model call, no real email. Run from prototype/ (run-suites.sh reads this line; stop the copy after):
//   zsh studio/tools/isolated.sh q808 4476 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa808_merged_messages.ts 4476 xr_studio_q808
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { copyFirmHoursTo } from "../api/src/front-office/booking-seed.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { SAMPLE_BOUNCE_ADDRESSES } from "../api/src/platform/messages/channels/email/local.ts";
import { MERGE_DEPTH, mergedLineage } from "../api/src/platform/messages/staff-routes.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4476), process.argv[3] ?? "xr_studio_q808"];
if (PORT === 4400 || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("refused: never the demo on :4400, and the database is xr_studio_<copy>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(INSERT \d+ \d+|UPDATE \d+)$/.test(l)) ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Msg = { id: string; state: string; stateReason: string | null };
type Ans = { status: number; body: { messages?: Msg[] } & Record<string, unknown> };

await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = sql(`select id from platform_firm where key = 'sample-firm'`), otherFirm = sql(`select id from platform_firm where key = 'sample-solo'`);
const [hostId, ownerEmail] = sql(`select (select id from platform_staff where actor_id = 'user-O') || '|' || (select email from platform_staff where actor_id = 'user-R')`).split("|");
if (sql(`select count(*) from fo_consultation_type where firm_id = '${firmId}' and slug = 'free'`) === "0") {
  await copyFirmHoursTo(db, firmId, [hostId]);
  await db.foConsultationType.create({ data: { firmId, slug: "free", name: "Free consultation", modes: ["VIDEO"], hostStaffIds: [hostId], minutes: 30, windowDays: 60 } });
}
ok("QA-808 setup: the Sample firm, its front office and a consultation type", !!firmId && !!otherFirm && fo.failed.length === 0, fo.failed);
const token = await (async () => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) { console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2); }
  return b.token;
})();
const messages = async (kind: "LEAD" | "FO_PERSON", id: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api/platform/messages?subjectKind=${kind}&subjectId=${id}`, { headers: { authorization: `Bearer ${token}` } });
  return { status: r.status, body: await r.json().catch(() => ({})) as Ans["body"] };
};

const address = SAMPLE_BOUNCE_ADDRESSES[1];   // "bounce.sample@example.com": the local adapter's hard bounce
type Row = { id: string; state: string; subject: string | null };
const rows = (): Row[] => JSON.parse(rawSql(`select coalesce(json_agg(json_build_object('id', id, 'state', state, 'subject', subject_id) order by created_at), '[]') from msg_outbox where firm_id = '${firmId}' and lower(address) = '${address}'`).trim() || "[]");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
async function book(family: string): Promise<void> {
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
  await v.locator('[data-public-state="booked"]').waitFor({ timeout: 20_000 });
  await ctx.close();
}

try {
  // ---------------------------------------------------------------------------------------------- two bookings, one email
  await book("Sample");
  const bounced = await until(async () => rows().some((r) => r.state === "BOUNCED"), 150_000);
  ok("QA-808 setup: the first confirmation hard-bounces and the address is suppressed", bounced && sql(`select count(*) from msg_suppression where firm_id = '${firmId}' and address = '${address}' and reason = 'HARD_BOUNCE'`) === "1", rows());
  await book("Sample");
  // The second row is written queued, then stopped by the worker, and its person is merged at arrival: wait for all
  // three (a race seen in merge batch #4540's first try, which read the row before it was stopped), at most 90 s; a
  // time-out leaves them unmet and the setup step below fails and says so.
  const settled = () => { const r = rows(); return r.length >= 2 && r[r.length - 1].state === "SUPPRESSED"
    && sql(`select count(*) from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' and merged_into_id is not null`) === "1"; };
  await until(async () => settled(), 90_000);
  const all = rows(), first = all[0], second = all[all.length - 1];
  const survivor = sql(`select id from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' and merged_into_id is null`);
  const mergedAway = sql(`select coalesce(string_agg(id::text, ','), '') from fo_person where firm_id = '${firmId}' and lower(email) = '${address}' and merged_into_id is not null`).split(",").filter(Boolean);
  const leads = sql(`select coalesce(string_agg(l.id::text, ',' order by l.created_at), '') from fo_lead l where l.firm_id = '${firmId}' and l.person_id = '${survivor}'`).split(",").filter(Boolean);
  // Two jobs race after the second booking commits (QA-808-flake, 7 Dec): the merge at arrival (fo.duplicates.auto_merge,
  // queued inside the booking's transaction; it may start before the commit, but waits on the arrival lock, so it acts only
  // once the booking has committed) and the confirmation (booking.mail, queued just
  // after the commit), which files the email on the booking's person as it reads it then. Mail first: the row stays on the
  // new person, merged away a moment later (the bug's shape, read through the lineage). Merge first: the merge has moved
  // the booking to the survivor, so the row is filed on the survivor itself. Both are the app's own behaviour, and the
  // survivor reads both messages either way; each order is checked exactly below, and the log says which one ran.
  const mailFirst = second?.subject === mergedAway[0];
  console.log(`QA-808 order: ${mailFirst ? "the confirmation before the merge (the row on the merged-away person)" : "the merge before the confirmation (the row on the survivor)"}`);
  ok("QA-808 setup: the second confirmation is stopped (SUPPRESSED) and is filed on the person merged at arrival into the survivor (the bug's shape) or, when the merge ran first, on the survivor, who holds the leads",
    all.length === 2 && first.state === "BOUNCED" && first.subject === survivor && second.state === "SUPPRESSED" && mergedAway.length === 1 && (second.subject === mergedAway[0] || second.subject === survivor) && leads.length >= 1,
    { all, survivor, mergedAway, leads });

  // ---------------------------------------------------------------------------------------------- S1 by screen
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
  const shown: Record<string, string> = {};
  for (const leadId of leads) {
    await p.goto(`${BASE}/front-office/leads/${leadId}`);
    const box = p.locator("[data-messages-panel]");
    await box.locator("[data-message]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);   // a time-out leaves the box as it is; the step below fails and says so
    shown[leadId] = (await box.count()) ? (await box.innerText()).replace(/\s+/g, " ").slice(0, 600) : "(no Messages box)";
  }
  const bothShown = (t: string) => /Bounced/.test(t) && /Not sent: an earlier email to this address bounced/.test(t);
  ok("QA-808 S1 pass (screen, R1.48): every lead page of the survivor shows, in its Messages box, the first confirmation Bounced and the second \"Not sent: an earlier email to this address bounced\"",
    leads.length >= 1 && leads.every((l) => bothShown(shown[l])), shown);
  const states = await p.locator("[data-messages-panel] [data-message]").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
  ok("QA-808 S1 fail: the lead page's box lists exactly the two messages for that email, once each (no message counted twice through the lineage)",
    JSON.stringify([...states].sort()) === JSON.stringify(["BOUNCED", "SUPPRESSED"]), states);
  await ctx.close();

  // ---------------------------------------------------------------------------------------------- S2 by API: lead and person
  const ids = (a: Ans) => (a.body.messages ?? []).map((m) => `${m.id}:${m.state}`).sort();
  const want = [`${first.id}:BOUNCED`, `${second.id}:SUPPRESSED`].sort();
  const byLead = await Promise.all(leads.map((l) => messages("LEAD", l))), byPerson = await messages("FO_PERSON", survivor);
  ok("QA-808 S2 pass (API, R1.29): each of the survivor's leads (LEAD) and the survivor (FO_PERSON) read both messages: BOUNCED and SUPPRESSED with its reason",
    byLead.every((a) => a.status === 200 && JSON.stringify(ids(a)) === JSON.stringify(want)) && byPerson.status === 200 && JSON.stringify(ids(byPerson)) === JSON.stringify(want)
      && byPerson.body.messages?.find((m) => m.state === "SUPPRESSED")?.stateReason === "SUPPRESSED: HARD_BOUNCE", { byLead: byLead.map(ids), byPerson: ids(byPerson) });
  ok("QA-808 S2 fail (nothing moved): the stopped row stays on the person it was filed on (msg_outbox.subject_id STAYS, columns.ts), and no message row was copied or rewritten",
    sql(`select subject_id from msg_outbox where id = '${second.id}'`) === (mailFirst ? mergedAway[0] : survivor) && sql(`select count(*) from msg_outbox where firm_id = '${firmId}' and lower(address) = '${address}'`) === "2");
  const awayRead = await messages("FO_PERSON", mergedAway[0]);
  ok("QA-808 S2 fail: the merged-away person read directly never reads the survivor's messages (the lineage runs from survivor to merged, never back): 404 (it has no lead to be seen by), or its own stopped message only (none when the merge ran first)",
    awayRead.status === 404 || (awayRead.status === 200 && JSON.stringify(ids(awayRead)) === JSON.stringify(mailFirst ? [`${second.id}:SUPPRESSED`] : [])), { status: awayRead.status, ids: ids(awayRead), mailFirst });

  // ---------------------------------------------------------------------------------------------- S3 an unrelated person; the helper
  const run = randomUUID().slice(0, 8), mk = (f: string, email: string, into: string | null = null) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, merged_into_id, merged_at, created_by, updated_at)
    values (gen_random_uuid(), '${f}', 'Sample', 'QA808 ${run}', '${email}', ${into ? `'${into}', now()` : "null, null"}, 'seed:QA-808', now()) returning id`);
  const lone = mk(firmId, `lone.${run}@example.com`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at)
    select gen_random_uuid(), '${firmId}', '${lone}', 'MANUAL', 'WEBSITE', id, 'ENGAGED', now(), 'seed:QA-808', 'seed:QA-808', now() from platform_staff where actor_id = 'user-R'`);
  const loneRead = await messages("FO_PERSON", lone);
  ok("QA-808 S3 fail: an unrelated person of the firm (never merged) reads none of the bounced address's messages", loneRead.status === 200 && (loneRead.body.messages ?? []).length === 0, { status: loneRead.status, ids: ids(loneRead) });
  // A merge of a merge: c → b → a; and another firm's person pointing at a is never followed (firm walls by firmScope).
  const a = mk(firmId, `a.${run}@example.com`), b = mk(firmId, `b.${run}@example.com`, a), c = mk(firmId, `c.${run}@example.com`, b);
  const lin = await mergedLineage(db, firmId, a);
  ok("QA-808 S3 pass: mergedLineage follows a merge of a merge (a, then b merged into a, then c merged into b), survivor first", JSON.stringify(lin) === JSON.stringify([a, b, c]), { lin, a, b, c });
  // The route itself reads through the lineage on every run, whichever job ran first above (review round 1, Important 1):
  // a Sample stopped message filed on c (merged into b, merged into a) is read on a's person and on a's lead.
  const aLead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at)
    select gen_random_uuid(), '${firmId}', '${a}', 'MANUAL', 'WEBSITE', id, 'ENGAGED', now(), 'seed:QA-808', 'seed:QA-808', now() from platform_staff where actor_id = 'user-R' returning id`);
  const onC = sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, state, state_reason, updated_at)
    values (gen_random_uuid(), '${firmId}', 'FO_PERSON', '${c}', 'EMAIL', 'c.${run}@example.com', repeat('0', 64), 'TRANSACTIONAL', 'SUPPRESSED', 'SUPPRESSED: HARD_BOUNCE', now()) returning id`);
  const viaPerson = await messages("FO_PERSON", a), viaLead = await messages("LEAD", aLead), loneAfter = await messages("FO_PERSON", lone);
  ok("QA-808 S3 pass (route): the survivor of a merge of a merge reads, on its person and on its lead, a message filed on the person merged furthest away (the messages route follows mergedLineage)",
    !!onC && [viaPerson, viaLead].every((r) => r.status === 200 && (r.body.messages ?? []).map((m) => m.id).includes(onC)), { onC, person: { status: viaPerson.status, ids: ids(viaPerson) }, lead: { status: viaLead.status, ids: ids(viaLead) } });
  ok("QA-808 S3 fail (route): an unrelated person still reads none of it", loneAfter.status === 200 && !(loneAfter.body.messages ?? []).some((m) => m.id === onC), { status: loneAfter.status, ids: ids(loneAfter) });
  ok("QA-808 S3 fail: mergedLineage of a person nobody merged into is that person alone, and another firm's id reads nothing of this firm",
    JSON.stringify(await mergedLineage(db, firmId, lone)) === JSON.stringify([lone]) && JSON.stringify(await mergedLineage(db, otherFirm, a)) === JSON.stringify([a]));
  ok("QA-808 S3: the chain depth is bounded (MERGE_DEPTH) so a data fault never loops", MERGE_DEPTH >= 5 && MERGE_DEPTH <= 100);
  ok("QA-808: no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
