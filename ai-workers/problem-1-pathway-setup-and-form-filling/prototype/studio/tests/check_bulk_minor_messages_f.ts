// Bulk Minor lane F (messages and email), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per
// qa/BUGS.md row this PR fixes; each section fails on origin/main 236fd5dd13 and passes with its fix. The pure sections run
// first (no server, no database); the others use an isolated copy's database. Sample rows only, live AI off, US$0.
// Run from prototype/:
//   zsh studio/tools/isolated.sh screens_bmf 4529 start && tsx studio/tests/check_bulk_minor_messages_f.ts 4529 xr_studio_screens_bmf
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { localEmail, SAMPLE_REFUSED_ADDRESSES } from "../api/src/platform/messages/channels/email/local.ts";
import { unsubscribeHeaders, UnsubscribeTokens } from "../api/src/platform/messages/channels/email/unsubscribe.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { FIRM_SEND_TRIES, Messages } from "../api/src/platform/messages/send/messages.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4529), process.argv[3] ?? "xr_studio_screens_bmf"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const files = new LocalFiles(join(import.meta.dirname, "..", "var", `isolated-${DBNAME.replace(/^xr_studio_/, "")}`, "front-office-files"));
const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`);
/** A person of firm A to write messages to: a Sample person this run adds (a fresh copy's seed has none). */
const newPerson = (tag: string) => sql(`insert into fo_person (firm_id, given_names, family_name, email, created_by, updated_at) values ('${FIRM_A}', 'Bmf${tag}', 'Sample', 'bmf.${tag}.${Date.now()}@example.org', 'test:bmf', now()) returning id`).split("\n")[0];
const PERSON_A = newPerson("a");
const F = "00000000-0000-4000-8000-0000000000f1", O = "00000000-0000-4000-8000-0000000000a1";

// ------------------------------------------------------------------------------------------------ QA-627 (pure)
// The one-click unsubscribe withdraws email marketing only, so only a marketing email carries its headers.
{
  const tokens = new UnsubscribeTokens(null);   // a key of its own for this run
  const h = (cls: "MARKETING" | "SERVICE" | "TRANSACTIONAL") => unsubscribeHeaders({ firmId: F, outboxId: O, class: cls }, tokens, "https://app.example");
  ok("QA-627 pass: a marketing email carries List-Unsubscribe and List-Unsubscribe-Post (one click)", /\/api\/public\/unsubscribe\/[A-Za-z0-9_-]+>$/.test(h("MARKETING")["List-Unsubscribe"] ?? "") && h("MARKETING")["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", h("MARKETING"));
  ok("QA-627 fail: a service email carries no unsubscribe header (the click would stop marketing only)", Object.keys(h("SERVICE")).length === 0, h("SERVICE"));
  ok("QA-627 pass: a transactional email carries none (as before)", Object.keys(h("TRANSACTIONAL")).length === 0, h("TRANSACTIONAL"));
}

// ------------------------------------------------------------------------------------------------ QA-811 (database)
// A firm email the provider refuses is tried FIRM_SEND_TRIES times, then ends FAILED "send failed" and raises one
// send_failed alert (ids only); an email the provider takes raises none. The worker and the sweep run on a fake clock.
{
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), alerts = fakeAlerts();
  const m = new Messages({ db, consent: new ConsentStore(auditEvent, clock), files, jobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
  await m.register();
  const run = async (address: string) => {
    const r = await db.$transaction((t) => m.send(t, { firmId: FIRM_A, person: { kind: "FO_PERSON", id: PERSON_A }, channel: "EMAIL", class: "TRANSACTIONAL", address, content: { subject: "Your documents (Sample)", text: "Sample." }, idempotencyKey: randomUUID() })) as { outboxId: string };
    await m.dispatch(FIRM_A, [r.outboxId]); await jobs.runDue();
    const row = () => db.msgOutbox.findUniqueOrThrow({ where: { id: r.outboxId }, select: { state: true, stateReason: true } });
    for (let h = 1; h <= 8 && (await row()).state === "QUEUED"; h++) { await clock.advance({ hours: 1 }); await m.sweep(); await jobs.runDue(); }
    return { id: r.outboxId, end: await row(), alerts: alerts.raised.filter((a) => a.kind === "send_failed" && a.detail.entityKey === r.outboxId) };
  };
  const bad = await run(SAMPLE_REFUSED_ADDRESSES[0]), good = await run(`bmf.taken.${Date.now()}@example.com`);
  ok(`QA-811 fail: an email refused ${FIRM_SEND_TRIES} times ends FAILED and raises one send_failed alert naming the firm and the message (ids only)`,
    bad.end.state === "FAILED" && bad.alerts.length === 1 && bad.alerts[0].detail.firmId === FIRM_A && bad.alerts[0].detail.entity === "msg_outbox", bad);
  ok("QA-811 pass: an email the provider takes raises no send_failed alert", good.end.state === "SENT" && good.alerts.length === 0, good);
}

await db.$disconnect();
const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane F: ${failed} failed`);
process.exit(failed ? 1 : 0);
