// qa (R1.36, capability walk 6 Dec): two replayable lines that FAIL today.
// QA-894 (UX Minor): a lead idle for 40 days reads "No activity for 7 open days" (the setting, not the count); passes when
// the words say the real count or "7 or more".
// QA-895 (clause 2 "message-many skips and counts those without"; owned by FO-12s-f1): a replayable API probe that FAILS today and passes when FO-12s-f1 lands. The Case Manager previews Message many for a
// list of two consenting leads ("Will send to 2"), a third consenting lead then joins the same list, and Send with the
// same preview key goes to 3: someone the preview never named gets the email and the counts differ from what was
// previewed. FO-12s-f1's Done when: the preview key covers the people, so this Send answers 409 PREVIEW_AGAIN and sends
// nothing. Isolated copy only (never :4400); live sending off (local email adapter); US$0. Usage, from prototype/:
//   zsh studio/tools/isolated.sh qa36p 4473 start --ttl 20 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa36p 4473 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/probe_r1_36_preview_people.ts qa36p 4473
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { auditEvent } from "../../api/src/platform/audit/audit-event.ts";
import { ConsentStore } from "../../api/src/platform/messages/consent/consent-store.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { systemClock } from "../../ports/clock.ts";
import { recorder } from "../runtime/api.ts";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa36p", Number(process.argv[3] ?? 4473)];
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely
async function call(method: string, path: string, token?: string, body?: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
}
try {
  await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
  const firm = (await db.platformFirm.findFirst({ where: { key: "sample-firm" }, select: { id: true } }))!;
  await db.msgFirm.upsert({ where: { firmId: firm.id }, create: { firmId: firm.id }, update: {} });
  const CM = (await call("POST", "/platform/session/local", undefined, { firmKey: "sample-firm", actorId: "user-T", secondStep: true })).body?.token as string;
  const run = Date.now().toString(36).slice(-6), SOURCE = `qa36 probe ${run}`;
  const consent = new ConsentStore(auditEvent, systemClock);
  const wording = await db.$transaction((t) => consent.publishWording(t as never, { firmId: firm.id, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:qa36p" }));
  const addLead = async (given: string) => {
    const l = (await call("POST", "/front-office/leads", CM, { requestId: crypto.randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}.${run}@qa36p-client.example`, source: SOURCE })).body as { id: string; person: { id: string; email: string } };
    await db.$transaction((t) => consent.record(t as never, { firmId: firm.id, subject: { kind: "FO_PERSON", id: l.person.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
    return l;
  };
  await addLead("Kai"); await addLead("Lia");
  const input = { listKind: "fo.sales.leads", filter: { view: "mine", source: SOURCE }, channel: "EMAIL", templateKey: "fo.message_many", subject: `Probe ${run} (Sample)`, body: "Hello {{ first_name }} (Sample)" };
  const pre = await call("POST", "/front-office/message-many/preview", CM, input);
  ok("R1.36 QA-895 setup: the preview names 2 people, both will get it", pre.status === 200 && pre.body?.willSend === 2 && pre.body?.total === 2, { status: pre.status, line: pre.body?.line });
  const mo = await addLead("Mo");   // joins the same list after the preview
  const send = await call("POST", "/front-office/message-many", CM, { ...input, previewKey: pre.body?.previewKey, requestId: crypto.randomUUID() });
  await new Promise((r) => setTimeout(r, 3000));
  const moMail = await db.msgOutbox.count({ where: { firmId: firm.id, address: mo.person.email } });
  ok("R1.36 QA-895 (fails until FO-12s-f1): a Send after the list changed since the preview is refused 409 PREVIEW_AGAIN and Mo, never previewed, gets nothing",
    send.status === 409 && send.body?.code === "PREVIEW_AGAIN" && moMail === 0, { status: send.status, code: send.body?.code, recipientCount: send.body?.recipientCount, moMail });
  // QA-894: the going-cold words on a lead idle for 40 days.
  const old = await addLead("Nia");
  await db.$executeRawUnsafe(`UPDATE fo_lead SET arrived_at = now() - interval '40 days' WHERE id = $1::uuid`, old.id);
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA" });
    await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, CM);
    const p = await ctx.newPage(); await p.goto(`${BASE}/front-office/leads/${old.id}`);
    const words = await p.locator("[data-going-cold]").innerText({ timeout: 30_000 }).catch(() => "");
    ok('R1.36 QA-894 (fails until fixed): a lead idle for 40 days does not read "No activity for 7 open days" (the real count, or "7 or more")',
      /Going cold/.test(words) && !/No activity for 7 open days/.test(words), words);
  } finally { await browser.close(); }
} finally { await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
