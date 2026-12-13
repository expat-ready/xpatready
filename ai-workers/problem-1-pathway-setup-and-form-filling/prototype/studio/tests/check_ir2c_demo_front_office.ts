// IR-2c (Lead 44 on #5580): the demo reset writes the Sample firm's front office (api/src/demo-front-office.ts, data in
// samples/demo-front-office.json) through the front office's own services, once per firm. On an isolated copy with the
// local sign-in; read through the staff API as the firm's Owner, and in the database. No browser, no model call (US$0).
//   pass: after a reset the pipeline has values in 4 stages; every lead has a phone and a service; no name carries
//         "(Sample)"; the identity check is recorded; a second reset changes nothing (rows, events, audit lines);
//         QA1082-WON-PROSPECT step 1: one prospect is on "Retainer sent" with its retainer Sent from the firm's
//         "Standard retainer" template, its NO_CONFLICT check by the seed's fixed id and one signing request; step 2: one
//         prospect is Won – client (E_SIGNED) by its retainer signed on the local stand-in rail (client by the emailed
//         link and code, then the representative), its retainer reads Signed, its evidence is stored and it became a client.
//   fail: with the Owner's role grants ended, or a stage the file names switched off, a reset writes nothing (review I2,
//         I1); a lead stopped half way is finished by the next reset (I1); a person's later change (a value set or
//         cleared, a service switched off) is kept; the Sample solo firm gets nothing; QA1082 step 1: with "Standard
//         retainer" switched off by a person, the reset drafts no retainer and leaves that prospect on Engaged (never
//         "Retainer sent" with none), and once it is switched on again the next reset finishes it; step 2: a retainer a
//         person sent and withdrew is never signed, moved or replaced by the reset; once the person sends a new one, the
//         next reset signs it and the prospect is won.
//   zsh studio/tools/isolated.sh ir2c_seed 4668 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir2c_demo_front_office.ts 4668 xr_studio_ir2c_seed
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { readDemoFrontOffice } from "../api/src/demo-front-office.ts";

const PORT = Number(process.argv[2] ?? 4668), DB = process.argv[3] ?? "xr_studio_ir2c_seed", BASE = `http://localhost:${PORT}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const n = async (q: TemplateStringsArray, ...v: unknown[]) => Number((await db.$queryRaw<{ c: bigint }[]>(q, ...v))[0].c);
const reset = async () => (await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) })).status;
const file = readDemoFrontOffice();

try {
  const firm = await db.platformFirm.findUniqueOrThrow({ where: { key: file.firmKey }, select: { id: true } });
  const solo = await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-solo" }, select: { id: true } });
  const ownerEmail = (await db.platformStaff.findFirstOrThrow({ where: { firmId: firm.id, actorId: file.ownerActorId }, select: { email: true } })).email;
  const leadsOf = (f: string) => n`select count(*) as c from fo_lead where firm_id = ${f}::uuid`;
  const owner = await db.platformStaff.findFirstOrThrow({ where: { firmId: firm.id, actorId: file.ownerActorId }, select: { id: true } });

  // ---- fail (review I2): the Owner's context is the guard's: with their role grants ended, a reset writes nothing in their name
  const grants = (await db.$queryRaw<{ id: string }[]>`update platform_role_grant set ended_at = now(), ended_by = 'check:ir2c' where staff_id = ${owner.id}::uuid and ended_at is null returning id::text`).map((g) => g.id);
  ok("IR-2c fail (I2): with the Owner's grants ended, the reset answers 201 and writes no lead", grants.length > 0 && (await reset()) === 201 && (await leadsOf(firm.id)) === 0, grants.length);
  await db.$executeRaw`update platform_role_grant set ended_at = null, ended_by = null where id::text = any(${grants})`;

  // ---- fail (review I1): a stage the file names is switched off: the reset writes nothing, never half a lead
  await db.$executeRaw`update fo_stage set active = false where firm_id = ${firm.id}::uuid and pipeline = 'INDIVIDUAL' and key = 'PROPOSAL'`;
  ok("IR-2c fail (I1): with Fees discussed switched off, the reset answers 201 and writes no lead and no service", (await reset()) === 201 && (await leadsOf(firm.id)) === 0
    && await n`select count(*) as c from fo_service where firm_id = ${firm.id}::uuid` === 0);
  await db.$executeRaw`update fo_stage set active = true where firm_id = ${firm.id}::uuid and pipeline = 'INDIVIDUAL' and key = 'PROPOSAL'`;

  const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: file.firmKey, email: ownerEmail, secondStep: true }) });
  const tok = ((await signIn.json()) as { token?: string }).token;
  if (!tok) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await fetch(`${BASE}/api/front-office/${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: (await r.json().catch(() => null)) as T };
  };
  // A lead stopped half way (review I1): the identity-checked lead is on file under its fixed requestId, with no prospect.
  const idLead = file.leads.find((l) => l.identityCheck)!;
  const half = await api<{ id: string }>("POST", "leads", { requestId: idLead.requestId, givenNames: idLead.givenNames, familyName: idLead.familyName, email: idLead.email, phone: idLead.phone, source: idLead.source, confirmedNew: true });
  ok("IR-2c setup: a lead stopped half way (its fixed requestId on file, no prospect)", half.status === 201 || half.status === 200, half);
  // QA1082 fail setup: a person uploads "Standard retainer" (the product's starter) and switches it off before the seed's first full run.
  const tplName = file.retainerTemplate!.name, auth = { authorization: `Bearer ${tok}` };
  const starter = await fetch(`${BASE}/api/front-office/retainer-templates/starter`, { headers: auth });
  const form = new FormData(); form.append("name", tplName); form.append("file", new Blob([new Uint8Array(await starter.arrayBuffer())], { type: starter.headers.get("content-type") ?? "application/octet-stream" }), "standard.docx");
  const tpl = await fetch(`${BASE}/api/front-office/retainer-templates`, { method: "POST", headers: auth, body: form });
  const tplId = ((await tpl.json().catch(() => null)) as { id?: string } | null)?.id ?? "";
  const off = await api("PATCH", `retainer-templates/${tplId}`, { active: false });
  ok("QA1082 fail setup: a person uploads \"Standard retainer\" (201) and switches it off (200)", starter.status === 200 && tpl.status === 201 && off.status === 200, { starter: starter.status, tpl: tpl.status, off: off.status });
  ok("IR-2c setup: the reset answers 201", (await reset()) === 201);
  const sentLead = file.leads.find((l) => l.retainer)!;
  const sentProspect = async () => {
    const p = await db.foProspect.findFirst({ where: { firmId: firm.id, subjectPerson: { email: sentLead.email } }, select: { id: true, stage: { select: { key: true } } } });
    return p && { ...p, retainers: await db.foRetainer.findMany({ where: { firmId: firm.id, prospectId: p.id }, select: { status: true, templateId: true } }) };
  };
  const held = await sentProspect();
  ok("QA1082 fail: with the template switched off, the reset drafts no retainer and leaves the prospect on Engaged (never Retainer sent with none)", held?.stage.key === "ENGAGED" && held.retainers.length === 0, held);
  const on = await api("PATCH", `retainer-templates/${tplId}`, { active: true });
  // QA1082 step 2 fail setup: the person sends the signed lead's retainer by hand, then withdraws it.
  const signedLead = file.leads.find((l) => l.retainer?.signed)!;
  const wonProspect = async () => {
    const p = await db.foProspect.findFirst({ where: { firmId: firm.id, subjectPerson: { email: signedLead.email } }, select: { id: true, wonVia: true, stage: { select: { key: true, kind: true } } } });
    return p && { ...p, retainers: await db.foRetainer.findMany({ where: { firmId: firm.id, prospectId: p.id }, orderBy: { createdAt: "asc" }, select: { id: true, status: true } }) };
  };
  const tw = (await wonProspect())!;
  const fees = signedLead.retainer!.fees;
  const byHand = async () => {
    const d = await api<{ id: string }>("POST", `prospects/${tw.id}/retainers`, { templateId: tplId, fees });
    const s = await api("POST", `retainers/${d.body?.id}/send`, { expectedVersion: 1 });
    return { id: d.body?.id ?? "", draft: d.status, send: s.status };
  };
  const cc = await api("POST", "conflict-checks", { requestId: crypto.randomUUID(), prospectId: tw.id, result: "NO_CONFLICT" });
  const firstByHand = await byHand();
  const wd = await api("POST", `retainers/${firstByHand.id}/withdraw`, { reason: "Client asked to wait", expectedVersion: 1, expectedStatus: "SENT" });
  ok("QA1082 step 2 fail setup: the template on (200); the person records a check (201), sends the signed lead's retainer (201, 200) and withdraws it (200)",
    on.status === 200 && cc.status === 201 && firstByHand.draft === 201 && firstByHand.send === 200 && wd.status === 200, { on: on.status, cc: cc.status, firstByHand, wd: wd.status });
  ok("QA1082 setup: the next reset answers 201", (await reset()) === 201);
  const kept = await wonProspect();
  ok("QA1082 fail (step 2): the retainer the person withdrew is never signed, moved or replaced: the prospect stays on Engaged, not won, with that one retainer Withdrawn",
    kept?.stage.key === "ENGAGED" && kept.wonVia === null && kept.retainers.length === 1 && kept.retainers[0].status === "WITHDRAWN", kept);
  type Row = { id: string; name: string; stage: { key: string; label: string }; valueCents: number | null };
  const board = async () => (await api<Row[]>("GET", "prospects")).body;

  // ---- pass: the board, the leads, the names, the identity check
  const rows = await board();
  const valued = new Set(rows.filter((r) => (r.valueCents ?? 0) > 0).map((r) => r.stage.key));
  ok("IR-2c pass: the Owner's pipeline has 7 prospects, each with a value, over 5 stages", rows.length === 7 && rows.every((r) => (r.valueCents ?? 0) > 0) && valued.size === 5, rows.map((r) => [r.name, r.stage.key, r.valueCents]));
  const sent = await sentProspect();
  const check = await db.foConflictCheck.findFirst({ where: { firmId: firm.id, id: sentLead.retainer!.conflictCheckRequestId }, select: { result: true, prospectId: true } });
  const requests = sent ? await n`select count(*) as c from fo_signature_request q join fo_retainer r on r.id = q.document_id where r.prospect_id = ${sent.id}::uuid and q.status = 'SENT'` : 0;
  ok("QA1082 pass (step 1): the pipeline shows Retainer sent: the prospect's one retainer is Sent from \"Standard retainer\", after its NO_CONFLICT check, with one live signing request",
    sent?.stage.key === "RETAINER_SENT" && sent.retainers.length === 1 && sent.retainers[0].status === "SENT" && sent.retainers[0].templateId === tplId && check?.result === "NO_CONFLICT" && check.prospectId === sent.id && requests === 1, { sent, check, requests });

  // ---- QA1082 step 2: the person sends a new retainer; the next reset signs it on the stand-in rail and the prospect is won
  const second = await byHand();
  ok("QA1082 step 2 setup: the person sends a new retainer (201, 200) and the next reset answers 201", second.draft === 201 && second.send === 200 && (await reset()) === 201, second);
  const won = await wonProspect();
  const signedReq = await db.foSignatureRequest.findFirst({ where: { firmId: firm.id, documentId: second.id }, include: { signers: true, evidence: true } });
  const card = won ? await api<{ id: string; status: string }[]>("GET", `prospects/${won.id}/retainers`) : null;
  ok("QA1082 pass (step 2): the pipeline shows Won – client: the prospect is won by its signed retainer (E_SIGNED); the retainer the person sent reads SIGNED on the prospect's card (\"Signed\"), the withdrawn one is kept",
    won?.stage.kind === "WON" && won.stage.key === "RETAINER_SIGNED" && won.wonVia === "E_SIGNED" && card?.status === 200 && card.body.find((r) => r.id === second.id)?.status === "SIGNED" && card.body.find((r) => r.id === firstByHand.id)?.status === "WITHDRAWN" && card.body.length === 2, { won, card: card?.body });
  ok("QA1082 pass (step 2): both signers signed after their consent (the client by the emailed link, then the representative), and the sealed copy and audit file are stored",
    signedReq?.status === "SIGNED" && signedReq.provider === "FAKE" && signedReq.signers.length === 2 && signedReq.signers.every((x) => x.signedAt && x.consentedAt && x.consentTextVersion) && !!signedReq.evidence?.sealedSha256, signedReq && { status: signedReq.status, provider: signedReq.provider, signers: signedReq.signers.map((x) => [x.role, !!x.consentedAt, !!x.signedAt]), evidence: !!signedReq.evidence });
  // FO-8's catch-up (case-clients/live.ts, every 10 s) makes the won prospect a client, as for a person's signature.
  let client = 0;
  for (let i = 0; i < 40 && !client; i++) { client = await n`select count(*) as c from case_client where firm_id = ${firm.id}::uuid and prospect_id = ${won?.id ?? null}::uuid`; if (!client) await new Promise((r) => setTimeout(r, 500)); }
  ok("QA1082 pass (step 2): the won prospect became a client (FO-8's catch-up)", client === 1, client);
  const leads = await db.foLead.findMany({ where: { firmId: firm.id }, include: { person: true, interestedIn: true } });
  ok("IR-2c pass: 8 leads, each with a readable phone; each the seed added has an \"interested in\" service (the one added by hand above has none)", leads.length === 8 && leads.every((l) => l.person.phone && l.person.phoneReadable) && leads.filter((l) => l.person.email !== idLead.email).every((l) => l.interestedIn?.label), leads.map((l) => [l.person.phone, l.interestedIn?.label]));
  const names = [...rows.map((r) => r.name), ...leads.map((l) => `${l.person.givenNames} ${l.person.familyName}`), ...leads.map((l) => l.interestedIn?.label ?? "")];
  ok("IR-2c pass: no prospect, person or service name carries \"(Sample)\"", names.every((x) => !/\(Sample\)/i.test(x)), names);
  const person = leads.find((l) => l.person.email === idLead.email)!.person;
  const checks = await api<{ checks: { id: string; method: string }[] }>("GET", `people/${person.id}/identity-checks`);
  ok("IR-2c pass (I1): the lead stopped half way is finished: its identity check is recorded on its person (read through the staff API)", checks.status === 200 && checks.body.checks.length === 1 && checks.body.checks[0].id === idLead.identityCheck!.requestId && checks.body.checks[0].method === "IN_PERSON", checks);

  // ---- pass: a second reset changes nothing
  const snap = async () => [await n`select count(*) as c from fo_lead where firm_id = ${firm.id}::uuid`, await n`select count(*) as c from fo_person where firm_id = ${firm.id}::uuid`,
    await n`select count(*) as c from fo_prospect where firm_id = ${firm.id}::uuid`, await n`select count(*) as c from fo_stage_move where firm_id = ${firm.id}::uuid`,
    await n`select count(*) as c from fo_service where firm_id = ${firm.id}::uuid`, await n`select count(*) as c from fo_identity_check where firm_id = ${firm.id}::uuid`,
    // client.created left out: the reset empties the case clients (CS-K1) and FO-8's catch-up makes the won prospect's client again
    await n`select count(*) as c from module_event where firm_id = ${firm.id}::uuid and type <> 'client.created'`, await n`select count(*) as c from audit_event where actor like 'staff:%'`,
    await n`select count(*) as c from fo_retainer where firm_id = ${firm.id}::uuid`, await n`select count(*) as c from fo_retainer_template where firm_id = ${firm.id}::uuid`,
    await n`select count(*) as c from fo_conflict_check where firm_id = ${firm.id}::uuid`, await n`select count(*) as c from fo_signature_request where firm_id = ${firm.id}::uuid`,
    await n`select count(*) as c from fo_signer where firm_id = ${firm.id}::uuid and signed_at is not null`, await n`select count(*) as c from fo_signing_evidence where firm_id = ${firm.id}::uuid`].join("|");
  const before = await snap();
  ok("IR-2c pass: a second reset answers 201", (await reset()) === 201);
  ok("IR-2c pass: a second reset changes nothing (leads, people, prospects, moves, services, checks, events, staff audit lines, retainers, templates, conflict checks, signing requests, signatures, evidence)", (await snap()) === before, { before, after: await snap() });

  // ---- fail: a person's later change stays
  const first = rows.find((r) => r.stage.key === "QUALIFIED")!;
  const patched = await api<Row>("PATCH", `prospects/${first.id}`, { value: "999", currency: "CAD" });
  await db.foService.updateMany({ where: { firmId: firm.id, label: "Study permit" }, data: { active: false } });
  ok("IR-2c fail setup: a person changes a seeded value (200) and switches a service off", patched.status === 200);
  ok("IR-2c fail: a third reset answers 201", (await reset()) === 201);
  const again = (await board()).find((r) => r.id === first.id);
  ok("IR-2c fail: the reset keeps the person's value (not written back to the file's)", again?.valueCents === 99900, again);
  ok("IR-2c fail: the reset keeps the switched-off service off and adds no second one", await n`select count(*) as c from fo_service where firm_id = ${firm.id}::uuid and label = 'Study permit' and not active` === 1
    && await n`select count(*) as c from fo_service where firm_id = ${firm.id}::uuid and label = 'Study permit'` === 1);
  const cleared = (await board()).find((r) => r.stage.key === "CONSULT")!;
  const clr = await api<Row>("PATCH", `prospects/${cleared.id}`, { value: null, currency: "CAD" });
  ok("IR-2c fail: a value a person cleared stays cleared after the next reset", clr.status === 200 && (await reset()) === 201 && (await board()).find((r) => r.id === cleared.id)?.valueCents === null, clr);
  ok("IR-2c fail: the Sample solo firm gets no lead, prospect or service from the seed", await n`select count(*) as c from fo_lead where firm_id = ${solo.id}::uuid` === 0
    && await n`select count(*) as c from fo_prospect where firm_id = ${solo.id}::uuid` === 0 && await n`select count(*) as c from fo_service where firm_id = ${solo.id}::uuid and created_by = 'seed:IR-2c'` === 0);
} finally {
  await db.$disconnect();
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
