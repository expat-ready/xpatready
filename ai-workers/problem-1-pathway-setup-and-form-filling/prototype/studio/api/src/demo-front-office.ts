// IR-2c (Lead 44 on #5580; investor-ready audit #5503 section 5 fix 2): the Sample firm's front office for the demo, so
// Pipeline, Leads and a prospect show a filled board: six leads, five of them prospects spread over four stages, each
// with a value and an "interested in" service, a phone on every person and one identity check recorded. Data, never
// code: samples/demo-front-office.json. Every value is Sample (AGENTS rule 4); the page's ribbon says so (IR-2a).
// Written through the front office's own services (Leads.add, Prospects.engage and move, ProspectEdit.value,
// IdentityChecks.record; QA1082-WON-PROSPECT: ConflictChecks.record, Retainers.uploadTemplate, draft and send) as the firm's Owner, inside the firm's own scope (withFirm), never on a bypass use: each change
// writes the audit lines and events a person's change writes. Only the services list, which has no writer but FO-1a's
// seed, is written here directly (as FO-1a does), in the firm's scope.
// Once per firm (Lead 44): fixed ids, and each step resumes on its own record (see the loop), so a second reset or load
// changes nothing, a lead stopped half way is finished, and a person's later change to a seeded lead or prospect stays. The reset never deletes
// front-office rows (unchanged). A failure is logged and never stops a reset or a load.
import { HttpException } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STUDIO } from "./core.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import { dutiesOf, FIRM_KEY, type StaffContext } from "./platform/identity/keys.ts";
import { logPort } from "./platform/observability/log.ts";
import type { Leads } from "./front-office/sales/leads.ts";
import type { Prospects } from "./front-office/sales/prospects.ts";
import type { ProspectEdit } from "./front-office/sales/prospect-edit.ts";
import type { IdentityChecks } from "./front-office/compliance/identity/service.ts";
import type { ConflictChecks } from "./front-office/compliance/conflict/service.ts";
import type { Retainers } from "./front-office/retainers/service.ts";
import { CONSENT_TEXT_VERSION, TOKEN_SHAPE, type SigningDoor } from "./front-office/signing/door.ts";
import { firmSigningLink } from "./front-office/signing/firm-link.ts";
import type { FakeSigningPageController } from "./front-office/signing/fake-page.ts";

export const DEMO_FRONT_OFFICE = join(STUDIO, "samples", "demo-front-office.json");
type IdentityIn = { requestId: string; method: string; methodDetail?: string; documentType?: string; issuingCountry?: string; documentNumberLast4?: string; documentExpiry?: string; details: string[] };
type FeeIn = { label: string; amountMinor: number; when: string };
/** QA1082-WON-PROSPECT: a lead whose prospect gets a retainer: its conflict check's fixed id and the fee rows. */
type RetainerIn = { conflictCheckRequestId: string; fees: FeeIn[]; signed?: boolean };
type LeadIn = { requestId: string; givenNames: string; familyName: string; email: string; phone: string; source: string; service: string; note?: string; stage?: string; value?: string; identityCheck?: IdentityIn; retainer?: RetainerIn };
export type DemoFrontOfficeFile = { firmKey: string; ownerActorId: string; retainerTemplate?: { name: string }; services: string[]; leads: LeadIn[] };
/** `conflicts` and `retainers` are optional: without them (their feature not loaded) a lead with a retainer gets no retainer and no stage move, said in `why`. */
export type DemoFrontOfficeServices = { leads: Leads; prospects: Prospects; edit: ProspectEdit; identity: IdentityChecks; conflicts?: ConflictChecks | null; retainers?: Retainers | null;
  /** QA1082 step 2, the e-signature: the client's public door, the demo inbox (SI-20) that holds the emailed link and code,
   *  and the local stand-in signing page (FO-6 part 4c; registered on a `local` copy on the fake adapter only). */
  door?: SigningDoor | null; inbox?: InboxRead | null; standIn?: FakeSigningPageController | null };
/** The demo inbox's messages to one address, newest first. */
export type InboxRead = (address: string) => Promise<{ id: string; subject: string; body: string }[]>;
/** The demo inbox through its own route, GET /api/demo/platform-inbox, on this copy's loopback (as J-54 reads it, and as
 *  the stand-in page POSTs to the webhook door): the inbox reads every demo firm's mail on its own bypass use, which is
 *  bound to that route, so the reset never opens it in-process (firm-scope.ts BYPASS_USES). Demo workspace only (404 elsewhere). */
export const loopbackInbox = (port = process.env.STUDIO_PORT ?? "4400"): InboxRead => async (address) => {
  const r = await fetch(`http://127.0.0.1:${port}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`);
  if (!r.ok) return stop(`the demo inbox answered ${r.status}`);
  return ((await r.json()) as { messages?: { id: string; subject: string; body: string }[] }).messages ?? [];
};
export type DemoFrontOfficeResult = { firm: string; services: number; leads: number; skipped: number; prospects: number; identityChecks: number; templates: number; conflictChecks: number; retainersSent: number; retainersSigned: number; why?: string };

export const readDemoFrontOffice = (file = DEMO_FRONT_OFFICE): DemoFrontOfficeFile => JSON.parse(readFileSync(file, "utf8")) as DemoFrontOfficeFile;

/** The Owner's staff context, built as the platform guard builds it (platform/identity/service.ts authenticateIn): the
 *  firm's own staff row, refused for a closed or locked firm or a person not ACTIVE; only grants not ended; only firm keys
 *  (FIRM_KEY). Null when any of these fails, so nothing is written in their name (review I2 on IR-2c). */
export async function ownerContext(db: PrismaClient, firmId: string, actorId: string): Promise<StaffContext | null> {
  const staff = await db.platformStaff.findFirst({ where: firmScope(firmId, { actorId }), include: { firm: { select: { key: true, status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
  if (!staff || staff.status !== "ACTIVE" || staff.firm.status === "DELETED" || staff.firm.status === "SECURITY_LOCK" || !staff.grants.length) return null;
  const roles = staff.grants.map((g) => g.role);
  const keys = new Set((await db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)));
  return { staffId: staff.id, firmId: staff.firmId, firmKey: staff.firm.key, roles, keys: [...keys].sort(), duties: dutiesOf(keys), authTime: Math.floor(Date.now() / 1000), via: "local" };
}

/** Writes the file's front office into its firm, once per lead (see the header). `firmId` is the firm of `file.firmKey`. */
export async function seedDemoFrontOffice(db: PrismaClient, firmId: string, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile = readDemoFrontOffice()): Promise<DemoFrontOfficeResult> {
  const out: DemoFrontOfficeResult = { firm: file.firmKey, services: 0, leads: 0, skipped: 0, prospects: 0, identityChecks: 0, templates: 0, conflictChecks: 0, retainersSent: 0, retainersSigned: 0 };
  return withFirm(firmId, async () => {
    if (!(await db.foSalesSetup.findFirst({ where: firmScope(firmId), select: { firmId: true } }))) return { ...out, why: "the firm has no front office yet (FO-1a's seed runs first)" };
    const ctx = await ownerContext(db, firmId, file.ownerActorId);
    if (!ctx) return { ...out, why: `${file.ownerActorId} of ${file.firmKey} is not an active staff member with a current role, or the firm is closed or locked` };

    // Every stage and service the file names is checked before the first write (review I1): a stage switched off or not a
    // person's move would otherwise leave a lead half seeded.
    const stages = new Map((await db.foStage.findMany({ where: firmScope(firmId, { pipeline: "INDIVIDUAL" as const, active: true, kind: "ACTIVE" as const }), orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, key: true } })).map((s) => [s.key, s.id]));
    const unknown = [...file.leads.filter((l) => l.stage && !stages.has(l.stage)).map((l) => `stage ${l.stage}`), ...file.leads.filter((l) => !file.services.includes(l.service)).map((l) => `service ${l.service}`)];
    if (unknown.length) return { ...out, why: `the file names what the firm cannot use (${[...new Set(unknown)].join(", ")}): an active working stage of the Individual pipeline, a service of the file` };

    // The services, by label, once (a person's own services, or one they switched off, are left as they are).
    const have = new Map((await db.foService.findMany({ where: firmScope(firmId), select: { id: true, label: true, active: true, sortOrder: true } })).map((s) => [s.label, s]));
    let order = Math.max(0, ...[...have.values()].map((s) => s.sortOrder));
    for (const label of file.services) {
      if (have.has(label)) continue;
      const s = await db.foService.create({ data: { firmId, label, sortOrder: ++order, createdBy: "seed:IR-2c" }, select: { id: true, label: true, active: true, sortOrder: true } });
      have.set(label, s); out.services++;
    }

    // Each step resumes on its own record (review I1), so a lead stopped half way is finished by the next reset, and a
    // step a person already took past is never redone: the lead by its fixed requestId; its first prospect, else Engage;
    // the move only while the prospect has just Engage's move; the value only if none was ever set on it; the identity
    // check only if its fixed id is not on file.
    for (const l of file.leads) {
      const receipt = await db.foArrivalReceipt.findFirst({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: `manual:${l.requestId}` }), select: { leadId: true } });
      let leadId = receipt?.leadId ?? null;
      if (!receipt) {
        const service = have.get(l.service);
        leadId = (await svc.leads.add(ctx, { requestId: l.requestId, givenNames: l.givenNames, familyName: l.familyName, email: l.email, phone: l.phone, source: l.source,
          note: l.note ?? null, interestedIn: service?.active ? service.id : null, confirmedNew: true }) as { id: string }).id;
        out.leads++;
      } else out.skipped++;
      if (!leadId) continue;   // a receipt with no lead (never for a hand-added lead): nothing to resume
      const lead = await db.foLead.findFirst({ where: firmScope(firmId, { id: leadId }), select: { personId: true } });
      if (!lead) continue;
      // The identity check first (QA1082: before a retainer is sent, so Send carries no "no identity check" warning).
      if (l.identityCheck && !(await db.foIdentityCheck.findFirst({ where: firmScope(firmId, { id: l.identityCheck.requestId }), select: { id: true } }))) {
        await svc.identity.record(ctx, lead.personId, { ...l.identityCheck }, undefined); out.identityChecks++;
      }
      if (l.stage) {
        let p = await db.foProspect.findFirst({ where: firmScope(firmId, { leadId }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, stageId: true, valueCents: true } });
        if (!p) { const e = await svc.prospects.engage(ctx, leadId) as { id: string; stage: { id: string } }; p = { id: e.id, stageId: e.stage.id, valueCents: null }; out.prospects++; }
        const valued = await db.auditEvent.count({ where: { firmId, entity: "fo_prospect", entityKey: p.id, action: "prospect.value_set" } });
        if (l.value && p.valueCents === null && valued === 0) await svc.edit.value(ctx, p.id, { value: l.value, currency: "CAD" });
        // QA1082-WON-PROSPECT: a lead with a retainer moves only once its retainer is sent (never "Retainer sent" with none).
        const sent = l.retainer ? await sendRetainerOrSay(db, ctx, svc, file, p.id, l.retainer, out) : true;
        const to = stages.get(l.stage)!;
        const moves = await db.foStageMove.count({ where: firmScope(firmId, { prospectId: p.id }) });
        if (sent && moves === 1 && p.stageId !== to) await svc.prospects.move(ctx, p.id, { stageId: to, version: "1", cause: "PERSON" });
        if (sent && l.retainer?.signed) await signRetainerOrSay(db, ctx, svc, file, p.id, l.email, l.retainer, out);   // QA1082 step 2: signed, which wins the prospect (E_SIGNED)
      }
    }
    return out;
  });
}

/** A retainer that will not be signed: a person withdrew it, it expired, or the client declined it. */
const ENDED_RETAINER = ["WITHDRAWN", "EXPIRED", "DECLINED"];
type OwnRetainer = { id: string; status: string; currentVersion: number; representativeStaffId: string };
/** The seed's own retainer of a prospect (review round 1, Important 1; round 2: only what the seed itself writes counts):
 *  the prospect's only retainer, drafted from the file's template, still at version 1, whose fee rows are exactly the
 *  file's (label, amount, when, in order). "none" when it has none; "theirs" for anything else a person made (a second
 *  retainer, another template, a new version, other fees): the seed then sends, moves and signs nothing for this
 *  prospect, and says why. */
async function ownRetainer(db: PrismaClient, firmId: string, prospectId: string, file: DemoFrontOfficeFile, r: RetainerIn, out: DemoFrontOfficeResult): Promise<OwnRetainer | "none" | "theirs"> {
  const all = await db.foRetainer.findMany({ where: firmScope(firmId, { prospectId, kind: "RETAINER" as const }), select: { id: true, status: true, currentVersion: true, representativeStaffId: true, templateId: true }, take: 2 });
  if (!all.length) return "none";
  const theirs = (why: string) => { say(out, `the retainer was left as it is: ${why}`); return "theirs" as const; };
  if (all.length > 1) return theirs("the prospect has more than one retainer");
  const t = file.retainerTemplate ? await db.foRetainerTemplate.findFirst({ where: firmScope(firmId, { name: file.retainerTemplate.name }), select: { id: true } }) : null;
  if (!t || all[0].templateId !== t.id) return theirs("a person drafted it from another template");
  if (all[0].currentVersion !== 1) return theirs("a person made a new version of it");
  const v = await db.foRetainerVersion.findFirst({ where: firmScope(firmId, { retainerId: all[0].id, n: 1 }), select: { fees: { select: { position: true, label: true, amountMinor: true, when: true }, orderBy: { position: "asc" as const } } } });
  const same = !!v && v.fees.length === r.fees.length && v.fees.every((f, i) => f.label === r.fees[i].label && f.amountMinor !== null && Number(f.amountMinor) === r.fees[i].amountMinor && f.when === r.fees[i].when);
  if (!same) return theirs("a person drafted it with their own fees");
  return { id: all[0].id, status: all[0].status, currentVersion: all[0].currentVersion, representativeStaffId: all[0].representativeStaffId };
}
/** One more reason in `why` (review round 1, Nit 4: every reason is kept, never only the last). */
const say = (out: DemoFrontOfficeResult, why: string) => { out.why = out.why ? `${out.why}; ${why}` : why; };
/** QA1082-WON-PROSPECT step 1: the prospect's retainer, sent, as a person sends it (FO-13c's conflict check first, then
 *  Draft and Send from the firm's retainer template). Each step resumes on its own record: the check by its fixed id; the
 *  template by its name (uploaded once from the product's starter; one a person switched off is left off, and no retainer
 *  is drafted); a draft only while the prospect has no retainer; Send only while the seed's own retainer (ownRetainer) is a
 *  draft. True when that retainer is sent or further; false when it ended (ENDED_RETAINER), a person made the prospect's
 *  retainer ("theirs": left as it is), or none could be sent. A reason not to goes in `why`. */
async function sendRetainer(db: PrismaClient, ctx: StaffContext, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile, prospectId: string, r: RetainerIn, out: DemoFrontOfficeResult): Promise<boolean> {
  const firmId = ctx.firmId;
  if (!svc.conflicts || !svc.retainers || !file.retainerTemplate) { say(out, "the retainer was not written: the conflict check or retainer services are not loaded, or the file names no retainer template"); return false; }
  // The seed's own retainer: sent or further is kept and counts as sent; one a person withdrew, or that expired or was
  // declined, is left as it is (no new retainer, no move, no signature); a person's own retainer is never touched.
  const own = await ownRetainer(db, firmId, prospectId, file, r, out);
  if (own === "theirs") return false;
  let ret = own === "none" ? null : own;
  if (ret && ENDED_RETAINER.includes(ret.status)) return false;
  if (ret && ret.status !== "DRAFT") return true;
  if (!(await db.foConflictCheck.findFirst({ where: firmScope(firmId, { id: r.conflictCheckRequestId }), select: { id: true } }))) {
    await svc.conflicts.record(ctx, { requestId: r.conflictCheckRequestId, prospectId, result: "NO_CONFLICT" }); out.conflictChecks++;
  }
  if (!ret) {
    let t = await db.foRetainerTemplate.findFirst({ where: firmScope(firmId, { name: file.retainerTemplate.name }), select: { id: true, active: true, kind: true } });
    if (!t) {
      const starter = await svc.retainers.starter();
      t = { ...(await svc.retainers.uploadTemplate(ctx, { name: file.retainerTemplate.name, kind: "RETAINER" }, { bytes: starter.bytes, size: starter.bytes.byteLength, contentType: starter.contentType })), kind: "RETAINER" as const };
      out.templates++;
    }
    if (!t.active || t.kind !== "RETAINER") { say(out, `the retainer template "${file.retainerTemplate.name}" is switched off or not a retainer template: no retainer drafted`); return false; }
    const d = await svc.retainers.draft(ctx, prospectId, { kind: "RETAINER", templateId: t.id, fees: r.fees });
    ret = { id: d.id, status: "DRAFT", currentVersion: 1, representativeStaffId: d.representativeStaffId };
  }
  await svc.retainers.send(ctx, ret.id, { expectedVersion: ret.currentVersion }); out.retainersSent++;
  return true;
}
/** sendRetainer, with a refusal (an HTTP answer: a conflict check that needs a confirmation, a send blocker, no licensed
 *  representative) said in `why` and the next lead seeded; any other fault goes up to seedDemoFrontOfficeSafely. */
async function sendRetainerOrSay(...a: Parameters<typeof sendRetainer>): Promise<boolean> {
  try { return await sendRetainer(...a); } catch (e) {
    if (!(e instanceof HttpException)) throw e;
    const r = e.getResponse() as { code?: unknown; detail?: unknown };
    say(a[6], `the retainer was not sent: ${String(r?.code ?? e.getStatus())}: ${String(r?.detail ?? "refused").slice(0, 200)}`);
    return false;
  }
}

const SIGN_LINK = /\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/, STAND_IN_PATH = /\/api\/public\/sign-fake\/([^/?#]+)\/([^/?#]+)\/([^/?#]+)/;
const MAIL_WAIT_MS = 20_000, MAIL_POLL_MS = 250;
type Said = { said: string };
const stop = (said: string): never => { throw { said } satisfies Said; };
/** The newest message to `address` in the demo inbox that `pick` reads a value from, waiting up to MAIL_WAIT_MS (the
 *  outbox sends after the commit). `after`: only messages listed before are skipped (a new code, never an old one). */
async function fromInbox(inbox: InboxRead, address: string, pick: (m: { subject: string; body: string }) => string | null, after: Set<string> = new Set()): Promise<string> {
  for (const end = Date.now() + MAIL_WAIT_MS; ;) {
    for (const m of await inbox(address)) { if (after.has(m.id)) continue; const v = pick(m); if (v) return v; }
    if (Date.now() > end) return stop(`no such email reached ${address} in the demo inbox`);
    await new Promise((r) => setTimeout(r, MAIL_POLL_MS));
  }
}
const inboxIds = async (inbox: InboxRead, address: string) => new Set((await inbox(address)).map((m) => m.id));
/** Signs on the stand-in page as its Sign button does (its own controller: the fake's `signed` step, each webhook call
 *  POSTed to this copy's own webhook door). A refusal there is said. */
async function signOnStandIn(page: FakeSigningPageController, url: string, who: string) {
  const m = STAND_IN_PATH.exec(url);
  if (!m) stop(`the ${who}'s signing link is not the local stand-in page (the copy is not on the fake adapter)`);
  let status = 200;
  const body = String(await page.sign(decodeURIComponent(m![1]), decodeURIComponent(m![2]), decodeURIComponent(m![3]), { setHeader: () => undefined, status: (c: number) => { status = c; } }));
  if (status !== 200 || !/Signed\./.test(body)) stop(`the stand-in page did not record the ${who}'s signature (${status})`);
}

/** QA1082-WON-PROSPECT step 2: the prospect's sent retainer signed electronically, as J-54 walks it (the map), on the
 *  local stand-in rail: the client opens the "Please sign" email's link (the demo inbox), asks for the code and enters it
 *  when the firm's code is on, agrees to sign electronically, opens the signing session and signs on the stand-in page;
 *  then the representative (the firm's Owner here) takes the firm signer's link (consent) and signs last. The completion
 *  stores the sealed copy and wins the prospect (E_SIGNED) through the signing webhook's own path (onSigningCompleted).
 *  Only the seed's own retainer (ownRetainer: never a person's); each signer resumes on their own row (one who signed is
 *  never asked again); a retainer past CLIENT_SIGNED, or one that ended, is left as it is. */
async function signRetainer(db: PrismaClient, ctx: StaffContext, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile, prospectId: string, email: string, r: RetainerIn, out: DemoFrontOfficeResult) {
  const firmId = ctx.firmId;
  if (!svc.door || !svc.inbox) stop("the signing door or the demo inbox is not loaded");
  if (!svc.standIn) stop("the stand-in signing page is not loaded (a local copy on the fake adapter only)");
  const ret = await ownRetainer(db, firmId, prospectId, file, r, out);
  if (typeof ret === "string" || !["SENT", "VIEWED", "CLIENT_SIGNED"].includes(ret.status)) return;   // none, a person's own, signed already or ended: never redone
  const q = await db.foSignatureRequest.findFirst({ where: firmScope(firmId, { documentKind: "RETAINER" as const, documentId: ret.id, documentVersion: ret.currentVersion, status: { in: ["SENT", "VIEWED", "CLIENT_SIGNED"] as ("SENT" | "VIEWED" | "CLIENT_SIGNED")[] } }), select: { id: true, signers: { select: { role: true, signedAt: true, linkTokenSha256: true } } } });
  if (!q) return stop("the sent retainer has no live signing request");
  const client = q.signers.find((x) => x.role === "CLIENT" && !x.signedAt);
  if (client) {
    // This request's own email: the link whose token is this signer's (only its sha256 is kept), never an earlier one.
    const token = await fromInbox(svc.inbox!, email, (m) => { const t = SIGN_LINK.exec(m.body)?.[1]; return t && createHash("sha256").update(t).digest("hex") === client.linkTokenSha256 ? t : null; });
    if (!TOKEN_SHAPE.test(token)) stop("the emailed signing link is not a signing token");
    const st = await svc.door!.state(token) as { state: string; codeRequired?: boolean; consentTextVersion?: string };
    if (st.state !== "WAITING") stop(`the client's link reads ${st.state}`);
    const cookies: string[] = [];
    if (st.codeRequired) {
      const seen = await inboxIds(svc.inbox!, email);
      await svc.door!.code(token, {});
      const code = await fromInbox(svc.inbox!, email, (m) => (/code/i.test(m.subject) ? /\b(\d{6})\b/.exec(m.body)?.[1] ?? null : null), seen);
      const v = await svc.door!.verify(token, { code });
      if (v.session) cookies.push(v.session);
    }
    const c = await svc.door!.consent(token, { consentTextVersion: st.consentTextVersion ?? CONSENT_TEXT_VERSION }, cookies);
    if (c.session) cookies.push(c.session);
    const session = await svc.door!.session(token, cookies) as { url: string };
    await signOnStandIn(svc.standIn!, session.url, "client");
  }
  const now = await db.foRetainer.findFirstOrThrow({ where: firmScope(firmId, { id: ret.id }), select: { id: true, status: true, currentVersion: true, representativeStaffId: true } });
  if (now.status !== "CLIENT_SIGNED") stop(`after the client's signature the retainer reads ${now.status}`);
  if (now.representativeStaffId !== ctx.staffId) stop("the retainer's representative is not the firm's Owner: only the representative signs for the firm");
  const link = await firmSigningLink(db, ctx, now, { consentTextVersion: CONSENT_TEXT_VERSION });
  await signOnStandIn(svc.standIn!, link.url, "representative");
  const done = await db.foRetainer.findFirstOrThrow({ where: firmScope(firmId, { id: ret.id }), select: { status: true } });
  if (done.status !== "SIGNED") stop(`after both signatures the retainer reads ${done.status}`);
  out.retainersSigned++;
}
/** signRetainer, with a refusal (an HTTP answer, or a step it could not take, in words) said in `why`. */
async function signRetainerOrSay(...a: Parameters<typeof signRetainer>) {
  try { await signRetainer(...a); } catch (e) {
    if (e instanceof HttpException) { const r = e.getResponse() as { code?: unknown; detail?: unknown }; say(a[7], `the retainer was not signed: ${String(r?.code ?? e.getStatus())}: ${String(r?.detail ?? "refused").slice(0, 200)}`); return; }
    if (e && typeof e === "object" && "said" in e) { say(a[7], `the retainer was not signed: ${(e as Said).said}`); return; }
    throw e;
  }
}

/** The same, never throwing: a failure is logged (the error object, never its text) and the reset or load goes on. */
export async function seedDemoFrontOfficeSafely(db: PrismaClient, firmId: string | null, svc: DemoFrontOfficeServices | null, where: string): Promise<DemoFrontOfficeResult | null> {
  if (!firmId || !svc) { console.info(`${where}: demo front office not written (IR-2c): ${!firmId ? "no Sample firm" : "the front-office services are not loaded"}`); return null; }
  try {
    const r = await seedDemoFrontOffice(db, firmId, svc);
    if (r.why) console.info(`${where}: demo front office ${r.leads + r.skipped ? "written in part" : "not written"} (IR-2c): ${r.why}`);   // review round 1 Nit 4
    return r;
  } catch (e) {
    logPort.error("demo_front_office_failed", e, { at: where });
    return null;
  }
}
