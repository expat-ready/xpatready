// CP9-2 (GJ7, R1.98; AG-15-10, -12, -13; AG07-D22, AG07-D23 (2), SA3-D20; concept screens/CP-9-employer-portal BR-7, BR-10,
// BR-11, §7 Q2): a company's contacts as portal users, under /api/platform/client-identity/companies/:companyId/portal.
// * A seat is one portal account (PF-4p's, one per person per firm) seated at one company as one of its contacts (CP9-1's
//   platform_client_seat). Staff seat a contact only while the company is the client of an LMIA file: a case of the firm
//   whose client (case_client.fo_company_id) is the company (until CS-98b, any case of that company client); else 422.
// * The PRIMARY contact (fo_company_contact role PRIMARY, live) is invited first (AG-15-10, BR-10). Additional seats are
//   granted, and paused seats restored, only while the firm's owner has switched on the plan extra "Additional company
//   seats" (the setting portal.corporate_seats_extra, SA3-D20; off by default): else 403 EXTRA_OFF naming the extra.
//   Suspending and revoking a seat are always allowed (taking access away never waits on a plan).
// * A contact with no portal account (or a revoked one) is invited through PF-4pw's path (`ClientPortalAccess.inviteSeat`:
//   MessagePort, TRANSACTIONAL, the account PENDING_ACTIVATION), the seat written in the same transaction; a contact who
//   already holds an account (invited, active or paused: e.g. also an individual client) is seated without a new email.
// * Revoking the company (AG-15-13) revokes every live seat at once. Sessions end (and live invitation links void) only for
//   accounts with no other live access: not the principal client of a case, no other live seat (Q2, BR-7); a person who
//   is also an individual client keeps their session and their own cases. Revoking one seat follows the same rule.
// * `seatAccess` is the read rule CP9-3's employer reads call: a revoked seat → 403 SEAT_REVOKED, a paused one → 403
//   SEAT_SUSPENDED (BR-7). Keys: invite, add agent/portal:invite; suspend, unsuspend, revoke, company revoke
//   agent/portal:manage. Each action writes one audit line in its transaction, no email on any. Legal reading Unconfirmed: no counsel.
// Not here: the per-seat file list for scope "Only these files" (no table holds it yet: a question for the tech lead on the
// PR), the panel's read and the roster (CP9-2b), the screens (CP9-5), the switch's own route (the plan-extras row).
import { Body, Controller, HttpCode, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Db } from "../../../core.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { firmScope, notInFirm, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord } from "../../identity/audit.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../identity/keys.ts";
import { PlatformClock } from "../../identity/port.ts";
import { readSetting, registerSetting } from "../../settings.ts";
import { ClientPortalAccess, INVITE_KEY, MANAGE_KEY, type SeatHook } from "./service.ts";

type Tx = Prisma.TransactionClient;
type Reader = Tx | Db;
type SeatStatus = "ACTIVE" | "SUSPENDED" | "REVOKED";
type Seat = { id: string; accountId: string; personId: string; kind: "PRIMARY" | "ADDITIONAL"; status: SeatStatus };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The plan extra's owner key: only the firm's Owner holds it (PF-3's seed), as a plan change. */
export const EXTRA_KEY = "agent/subscription:upgrade";
/** SA3-D20, AG07-D23 (2): additional company seats are a plan extra the firm's owner switches on. Off by default. */
export const CORPORATE_SEATS_EXTRA = registerSetting({
  key: "portal.corporate_seats_extra", ownerModule: "platform", changePermission: EXTRA_KEY,
  description: "The plan extra \"Additional company seats\" (SA3-D20, AG-15-12): on lets staff give a company client's other contacts their own portal seat. The primary contact never needs it. Off by default.",
  schema: z.boolean(), default: false,
});
const Reason = z.string().trim().min(1, "Give a reason.").max(300, "At most 300 characters.").regex(/[\p{L}\p{N}]/u, "Give a reason in words.")
  .refine((s) => !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(s), "Remove control and invisible characters.")
  .refine((s) => !/[^\s@]+@[^\s@]+/.test(s), "Leave email addresses out of the reason: it goes on the audit trail.");
const Empty = strict({});
const AddSeat = strict({ contactId: z.string().regex(UUID, "Choose one of the company's contacts.") });
const WithReason = strict({ reason: Reason });
const MaybeReason = strict({ reason: Reason.optional() });

const ENDED = (company: string) => `Your access to ${company}'s files has ended.`;
const PAUSED = (company: string) => `Your access to ${company}'s files is paused. Contact your firm.`;

/** BR-7: the employer reads' seat rule (CP9-3 calls it with the signed-in account): the account's newest seat at the company;
 *  none → the one 404; REVOKED → 403 SEAT_REVOKED; SUSPENDED → 403 SEAT_SUSPENDED; ACTIVE → the seat. Runs in the firm. */
export async function seatAccess(db: Reader, firmId: string, accountId: string, companyId: string) {
  if (typeof companyId !== "string" || !UUID.test(companyId) || typeof accountId !== "string" || !UUID.test(accountId)) return notInFirm("file");
  companyId = companyId.toLowerCase();
  // A live seat first (one per account per company, CP9-1's index), else the newest revoked one.
  const seat = await db.platClientSeat.findFirst({ where: firmScope(firmId, { accountId, foCompanyId: companyId }), orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "asc" }],
    select: { id: true, kind: true, status: true, scope: true } });
  if (!seat) return notInFirm("file");
  if (seat.status === "ACTIVE") return seat;
  const c = await db.foCompany.findFirst({ where: firmScope(firmId, { id: companyId }), select: { operatingName: true } });
  const name = c?.operatingName ?? "the company";
  if (seat.status === "SUSPENDED") return problem(403, "Access paused", PAUSED(name), { code: "SEAT_SUSPENDED" });
  return problem(403, "Access ended", ENDED(name), { code: "SEAT_REVOKED" });
}

@Injectable()
export class CompanySeats {
  constructor(@Inject(Db) private readonly db: Db, @Inject(ClientPortalAccess) private readonly access: ClientPortalAccess, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** POST seats/primary (agent/portal:invite): the company's PRIMARY contact gets the PRIMARY seat (AG-15-10, BR-10). */
  async invitePrimary(ctx: StaffContext, companyId: string, input: unknown) {
    idOk(companyId);
    parseInput(Empty, input ?? {});
    const contact = await withFirm(ctx.firmId, async () => {
      await this.company(this.db, ctx.firmId, companyId);
      await this.lmiaClient(this.db, ctx.firmId, companyId);
      const k = await this.db.foCompanyContact.findFirst({ where: firmScope(ctx.firmId, { companyId, role: "PRIMARY" as const, validTo: null }), select: { id: true, personId: true } });
      if (!k) return problem(409, "No primary contact", "Mark a primary contact on the prospect page first: the primary contact gets the company's first seat.", { code: "NO_PRIMARY_CONTACT" });
      return k;
    });
    return this.seat(ctx, companyId, contact, "PRIMARY");
  }

  /** POST seats { contactId } (agent/portal:invite): an additional seat for another live contact, only with the plan extra on
   *  (AG-15-12, SA3-D20, BR-11). */
  async add(ctx: StaffContext, companyId: string, input: unknown) {
    idOk(companyId);
    const { contactId } = parseInput(AddSeat, input);
    const contact = await withFirm(ctx.firmId, async () => {
      await this.company(this.db, ctx.firmId, companyId);
      await this.lmiaClient(this.db, ctx.firmId, companyId);
      await this.extraOn(this.db, ctx.firmId);
      const k = await this.db.foCompanyContact.findFirst({ where: firmScope(ctx.firmId, { id: contactId.toLowerCase(), companyId, validTo: null }), select: { id: true, personId: true } });
      return k ?? notInFirm("contact");
    });
    return this.seat(ctx, companyId, contact, "ADDITIONAL");
  }

  /** POST seats/:seatId/suspend { reason } (agent/portal:manage): the seat is paused; sessions kept (BR-7: SEAT_SUSPENDED). */
  suspend(ctx: StaffContext, companyId: string, seatId: string, input: unknown) {
    idOk(companyId); idOk(seatId, "seat");
    const { reason } = parseInput(WithReason, input);
    return this.moveSeat(ctx, companyId, seatId, ["ACTIVE"], "SUSPENDED", "platform.client.seat_suspended", "a company portal seat was paused", reason);
  }

  /** POST seats/:seatId/unsuspend (agent/portal:manage): back to ACTIVE; an additional seat only with the extra on. */
  unsuspend(ctx: StaffContext, companyId: string, seatId: string, input: unknown) {
    idOk(companyId); idOk(seatId, "seat");
    const { reason } = parseInput(MaybeReason, input ?? {});
    return this.moveSeat(ctx, companyId, seatId, ["SUSPENDED"], "ACTIVE", "platform.client.seat_unsuspended", "a company portal seat was restored", reason);
  }

  /** POST seats/:seatId/revoke { reason? } (agent/portal:manage): the seat ends for good (a new grant is a new seat). */
  revokeSeat(ctx: StaffContext, companyId: string, seatId: string, input: unknown) {
    idOk(companyId); idOk(seatId, "seat");
    const { reason } = parseInput(MaybeReason, input ?? {});
    return this.moveSeat(ctx, companyId, seatId, ["ACTIVE", "SUSPENDED"], "REVOKED", "platform.client.seat_revoked", "a company portal seat was revoked", reason);
  }

  /** POST revoke { reason? } (agent/portal:manage): the company's access ends: every live seat REVOKED; sessions of accounts
   *  with no other live access end at once and their live links void (AG-15-13, Q2). */
  async revokeCompany(ctx: StaffContext, companyId: string, input: unknown) {
    idOk(companyId);
    const { reason } = parseInput(MaybeReason, input ?? {});
    const firm = ctx.firmId, by = actorWord(ctx.staffId);
    await withFirm(firm, () => this.db.$transaction(async (tx) => {
      await this.company(tx, firm, companyId);
      // The people's locks first (PF-4pw's order: person, then company), then the company's; the seats read again under it.
      const people = (await tx.$queryRaw<{ p: string }[]>`select distinct a.person_id::text as p from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
        where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and s.status <> 'REVOKED'`).map((r) => r.p).sort();
      for (const p of people) await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firm}:${p}`}))`;
      await lockCompany(tx, firm, companyId);
      const seats = await this.liveSeats(tx, firm, companyId);
      // A seat granted between the first read and the locks: its person is not locked; answer "try again" rather than lock out of order.
      if (seats.some((s) => !people.includes(s.personId))) problem(409, "Try again", "A seat was added to this company just now. Revoke the company's access again.", { code: "SEATS_CHANGED" });
      const now = this.clock.now();
      let ended = 0;
      for (const s of seats) {
        await tx.platClientSeat.update({ where: { id: s.id }, data: { status: "REVOKED" } });
        if (await this.endIfNoOtherAccess(tx, firm, s, now)) ended++;
      }
      await auditEvent.record(tx, { firmId: firm, actor: by, action: "platform.client.company_access_revoked", entity: "fo_company", entityKey: companyId,
        summary: `a company's portal access was revoked: ${seats.length} seat(s) ended, ${ended} account(s) signed out`,
        detail: { companyId, seats: String(seats.length), sessionsEnded: String(ended), manual: true, ...(reason ? { reason } : {}) }, before: { liveSeats: String(seats.length) }, after: { liveSeats: "0" } });
    }));
    return this.view(ctx, companyId);
  }

  /** The company's seats as staff read them after an action (the panel's full read is CP9-2b's). */
  async view(ctx: StaffContext, companyId: string) {
    return withFirm(ctx.firmId, async () => {
      const seats = await this.db.platClientSeat.findMany({ where: firmScope(ctx.firmId, { foCompanyId: companyId }), orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, foCompanyContactId: true, kind: true, status: true, scope: true, account: { select: { personId: true, status: true } } } });
      return { companyId, extraOn: await readSetting<boolean>(this.db, ctx.firmId, CORPORATE_SEATS_EXTRA.key),
        seats: seats.map((s) => ({ seatId: s.id, contactId: s.foCompanyContactId, personId: s.account.personId, kind: s.kind, status: s.status, scope: s.scope, accountStatus: s.account.status })) };
    });
  }

  /** Seats a contact: through PF-4pw's invitation when the person has no account or a revoked one; else at once. */
  private async seat(ctx: StaffContext, companyId: string, contact: { id: string; personId: string }, kind: Seat["kind"]) {
    const firm = ctx.firmId, by = actorWord(ctx.staffId);
    const hook: SeatHook = {
      check: async (tx, personId) => { await this.seatCheck(tx, ctx, companyId, contact.id, personId, kind); },
      make: async (tx, accountId) => { await this.makeSeat(tx, firm, by, companyId, contact.id, accountId, contact.personId, kind, true); },
    };
    const existing = await withFirm(firm, () => this.db.platClientAccount.findFirst({ where: firmScope(firm, { personId: contact.personId }), select: { status: true } }));
    // A revoked account's re-invite is PF-4pw's agent/portal:manage action (AG-15-8): agent/portal:invite alone never undoes a revoke.
    if (existing?.status === "REVOKED" && !ctx.keys.includes(MANAGE_KEY))
      problem(403, "Not allowed", "This contact's portal access was revoked. Re-inviting them needs the permission to manage portal access.", { code: "MISSING_PERMISSION", missing: MANAGE_KEY });
    // No account, never invited, invited and not active (a fresh link: an earlier one may have been voided), or revoked:
    // through PF-4pw's invitation. ACTIVE or SUSPENDED: seated at once, no email.
    if (!existing || existing.status === "NOT_INVITED" || existing.status === "PENDING_ACTIVATION" || existing.status === "REVOKED") {
      const kind = existing?.status === "REVOKED" ? "reinvite" : existing?.status === "PENDING_ACTIVATION" ? "resend" : "invite";
      const r = await this.access.inviteSeat(ctx, contact.personId, kind, hook);
      return { sent: r.sent, message: r.message, ...(await this.view(ctx, companyId)) };
    }
    await withFirm(firm, () => this.db.$transaction(async (tx) => {
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firm}:${contact.personId}`}))`;
      const [a] = await tx.$queryRaw<{ id: string; status: string }[]>`select id::text, status::text as status from platform_client_account where firm_id = ${firm}::uuid and person_id = ${contact.personId}::uuid for update`;
      if (!a || a.status === "NOT_INVITED" || a.status === "PENDING_ACTIVATION" || a.status === "REVOKED") problem(409, "Not possible now", "This contact's portal access changed meanwhile. Try again.", { code: "PORTAL_STATE", accessState: a?.status ?? "NOT_INVITED" });
      await this.seatCheck(tx, ctx, companyId, contact.id, contact.personId, kind);
      await this.makeSeat(tx, firm, by, companyId, contact.id, a.id, contact.personId, kind, false);
    }));
    return { sent: false, message: null, ...(await this.view(ctx, companyId)) };
  }

  /** Inside the writing transaction (the company's lock held): the company rule, the extra, the contact, no live seat. */
  private async seatCheck(tx: Tx, ctx: StaffContext, companyId: string, contactId: string, personId: string, kind: Seat["kind"]) {
    const firm = ctx.firmId;
    await lockCompany(tx, firm, companyId);
    await this.company(tx, firm, companyId);
    await this.lmiaClient(tx, firm, companyId);
    if (kind === "ADDITIONAL") await this.extraOn(tx, firm);
    const k = await tx.foCompanyContact.findFirst({ where: firmScope(firm, { id: contactId, companyId, personId, validTo: null }), select: { role: true } });
    if (!k) return notInFirm("contact");
    if (kind === "ADDITIONAL" && k.role === "PRIMARY") problem(409, "This is the primary contact", "The company's primary contact gets the primary seat: use Invite the primary contact.", { code: "USE_PRIMARY" });
    if (kind === "PRIMARY" && k.role !== "PRIMARY") problem(409, "Not the primary contact", "This contact is no longer the company's primary contact. Reload the page.", { code: "NO_PRIMARY_CONTACT" });
    if (kind === "PRIMARY" && (await tx.platClientSeat.findFirst({ where: firmScope(firm, { foCompanyId: companyId, kind: "PRIMARY" as const, NOT: { status: "REVOKED" as const } }), select: { id: true } })))
      problem(409, "Primary seat exists", "The company already has a primary seat. Revoke it first to seat a new primary contact.", { code: "SEAT_EXISTS" });
    const mine = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
      where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and a.person_id = ${personId}::uuid and s.status <> 'REVOKED'`;
    if (mine[0]?.n) problem(409, "Already seated", "This contact already has a seat at this company.", { code: "SEAT_EXISTS" });
    // Fresh review I1: a seat a manager revoked here is given back only with agent/portal:manage (as restoring a paused one,
    // and as PF-4pw's re-invite): agent/portal:invite alone never undoes a revoke.
    if (!ctx.keys.includes(MANAGE_KEY)) {
      const [r] = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
        where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and a.person_id = ${personId}::uuid and s.status = 'REVOKED'`;
      if (r?.n) problem(403, "Not allowed", "This contact's seat at this company was revoked. Giving it back needs the permission to manage portal access.", { code: "MISSING_PERMISSION", missing: MANAGE_KEY });
    }
  }

  private async makeSeat(tx: Tx, firm: string, by: string, companyId: string, contactId: string, accountId: string, personId: string, kind: Seat["kind"], invited: boolean) {
    const id = randomUUID();
    await tx.platClientSeat.create({ data: { id, firmId: firm, accountId, foCompanyId: companyId, foCompanyContactId: contactId, kind, createdBy: by } });
    await auditEvent.record(tx, { firmId: firm, actor: by, action: "platform.client.seat_granted", entity: "platform_client_seat", entityKey: id,
      summary: kind === "PRIMARY" ? "a company's primary contact was given a portal seat" : "a company contact was given an additional portal seat",
      detail: { seatId: id, accountId, personId, companyId, contactId, kind, invited, manual: true }, before: null, after: { status: "ACTIVE", scope: "ALL_ROSTER" } });
  }

  private async moveSeat(ctx: StaffContext, companyId: string, seatId: string, from: SeatStatus[], to: SeatStatus, action: string, summary: string, reason: string | undefined) {
    const firm = ctx.firmId, by = actorWord(ctx.staffId);
    await withFirm(firm, () => this.db.$transaction(async (tx) => {
      await this.company(tx, firm, companyId);
      const pre = await this.seatOf(tx, firm, companyId, seatId, false);   // no row lock yet: person, company, then rows (revokeCompany's order)
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firm}:${pre.personId}`}))`;
      await lockCompany(tx, firm, companyId);
      const s = await this.seatOf(tx, firm, companyId, seatId);
      if (!from.includes(s.status)) problem(409, "Not possible now", `You cannot ${{ SUSPENDED: "pause", ACTIVE: "restore", REVOKED: "revoke" }[to]} this seat now: it is ${s.status.toLowerCase()}.`, { code: "SEAT_STATE", seatState: s.status });
      if (to === "ACTIVE" && s.kind === "ADDITIONAL") await this.extraOn(tx, firm);
      await tx.platClientSeat.update({ where: { id: s.id }, data: { status: to } });
      const ended = to === "REVOKED" ? await this.endIfNoOtherAccess(tx, firm, s, this.clock.now()) : false;
      await auditEvent.record(tx, { firmId: firm, actor: by, action, entity: "platform_client_seat", entityKey: s.id, summary,
        detail: { seatId: s.id, accountId: s.accountId, personId: s.personId, companyId, sessionsEnded: ended, manual: true, ...(reason ? { reason } : {}) }, before: { status: s.status }, after: { status: to } });
    }));
    return this.view(ctx, companyId);
  }

  /** Q2, BR-7: a seat just ended; if its account has no other live access (not a case's principal client, no other live
   *  seat), every session ends now and live invitation links void. Returns whether it did. */
  private async endIfNoOtherAccess(tx: Tx, firm: string, s: Seat, now: number) {
    const [o] = await tx.$queryRaw<{ principal: number; seats: number }[]>`select
      (select count(*)::int from case_client k join runtime_case c on c.client_id = k.id and c.firm_id = k.firm_id where k.firm_id = ${firm}::uuid and k.fo_person_id = ${s.personId}::uuid) as principal,
      (select count(*)::int from platform_client_seat x where x.firm_id = ${firm}::uuid and x.account_id = ${s.accountId}::uuid and x.status <> 'REVOKED') as seats`;
    if (o.principal || o.seats) return false;
    const [a] = await tx.$queryRaw<{ last: Date | null; ended: Date | null }[]>`select last_sign_in_at as last, sessions_ended_at as ended from platform_client_account where id = ${s.accountId}::uuid and firm_id = ${firm}::uuid for update`;
    // At or after the newest sign-in, as PF-4pw's revoke: a session that started in this same millisecond ends too.
    const at = new Date(Math.max(now, a?.last?.getTime() ?? 0, a?.ended?.getTime() ?? 0));
    await tx.platClientAccount.update({ where: { id: s.accountId }, data: { sessionsEndedAt: at } });
    await tx.platClientInvitation.updateMany({ where: firmScope(firm, { accountId: s.accountId, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
    return true;
  }

  private async liveSeats(tx: Tx, firm: string, companyId: string): Promise<Seat[]> {
    return (await tx.$queryRaw<Seat[]>`select s.id::text as id, s.account_id::text as "accountId", a.person_id::text as "personId", s.kind::text as kind, s.status::text as status
      from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
      where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and s.status <> 'REVOKED' order by s.created_at, s.id for update of s`);
  }

  private async seatOf(tx: Tx, firm: string, companyId: string, seatId: string, lock = true): Promise<Seat> {
    const rows = lock
      ? await tx.$queryRaw<Seat[]>`select s.id::text as id, s.account_id::text as "accountId", a.person_id::text as "personId", s.kind::text as kind, s.status::text as status
      from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
      where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and s.id = ${seatId.toLowerCase()}::uuid for update of s`
      : await tx.$queryRaw<Seat[]>`select s.id::text as id, s.account_id::text as "accountId", a.person_id::text as "personId", s.kind::text as kind, s.status::text as status
      from platform_client_seat s join platform_client_account a on a.id = s.account_id and a.firm_id = s.firm_id
      where s.firm_id = ${firm}::uuid and s.fo_company_id = ${companyId}::uuid and s.id = ${seatId.toLowerCase()}::uuid`;
    const s = rows[0];
    return s ?? notInFirm("seat");
  }

  /** The firm's own live (not merged-away) company; anything else is the one 404. */
  private async company(db: Reader, firm: string, companyId: string) {
    const c = await db.foCompany.findFirst({ where: firmScope(firm, { id: companyId.toLowerCase(), mergedIntoId: null }), select: { id: true } });
    return c ?? notInFirm("company");
  }

  /** The company is the client of at least one of the firm's LMIA files (until CS-98b: of a case, as a COMPANY client). */
  private async lmiaClient(db: Reader, firm: string, companyId: string) {
    const [r] = await db.$queryRaw<{ n: number }[]>`select count(*)::int as n from case_client k join runtime_case c on c.client_id = k.id and c.firm_id = k.firm_id
      where k.firm_id = ${firm}::uuid and k.fo_company_id = ${companyId.toLowerCase()}::uuid`;
    if (!r?.n) problem(422, "No LMIA file", "This company is not the client of an LMIA file yet. Its contacts get portal seats once the firm opens one for it.", { code: "NO_LMIA_FILE" });
  }

  private async extraOn(db: Reader, firm: string) {
    if (!(await readSetting<boolean>(db, firm, CORPORATE_SEATS_EXTRA.key)))
      problem(403, "Additional company seats are off", "Additional seats are a plan extra. Your firm's owner switches it on in Settings.", { code: "EXTRA_OFF", extra: CORPORATE_SEATS_EXTRA.key });
  }
}

/** One writer per company's seats (after any person lock: PF-4pw's lock comes first). */
const lockCompany = (tx: Tx, firm: string, companyId: string) => tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`company-seats:${firm}:${companyId.toLowerCase()}`}))`;
/** A malformed id is the one 404 before any body is read (PF-28's order). */
const idOk = (id: unknown, what = "company") => { if (typeof id !== "string" || !UUID.test(id)) notInFirm(what); };

type R = { platform?: StaffContext };

@Controller("api/platform/client-identity/companies/:companyId/portal")
export class CompanySeatsController {
  constructor(@Inject(CompanySeats) private readonly svc: CompanySeats) {}

  @Post("seats/primary") @HttpCode(200) @PermissionKeys(INVITE_KEY)
  invitePrimary(@Req() r: R, @Param("companyId") id: string, @Body() b: unknown) { return this.svc.invitePrimary(staffOf(r), id, b); }

  @Post("seats") @HttpCode(200) @PermissionKeys(INVITE_KEY)
  add(@Req() r: R, @Param("companyId") id: string, @Body() b: unknown) { return this.svc.add(staffOf(r), id, b); }

  @Post("seats/:seatId/suspend") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  suspend(@Req() r: R, @Param("companyId") id: string, @Param("seatId") seat: string, @Body() b: unknown) { return this.svc.suspend(staffOf(r), id, seat, b); }

  @Post("seats/:seatId/unsuspend") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  unsuspend(@Req() r: R, @Param("companyId") id: string, @Param("seatId") seat: string, @Body() b: unknown) { return this.svc.unsuspend(staffOf(r), id, seat, b); }

  @Post("seats/:seatId/revoke") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  revokeSeat(@Req() r: R, @Param("companyId") id: string, @Param("seatId") seat: string, @Body() b: unknown) { return this.svc.revokeSeat(staffOf(r), id, seat, b); }

  @Post("revoke") @HttpCode(200) @PermissionKeys(MANAGE_KEY)
  revokeCompany(@Req() r: R, @Param("companyId") id: string, @Body() b: unknown) { return this.svc.revokeCompany(staffOf(r), id, b); }
}
