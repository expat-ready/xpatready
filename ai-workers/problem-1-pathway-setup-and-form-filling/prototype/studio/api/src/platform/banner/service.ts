// PF-114 part 1 (R1.114; SA-12-23, SA-12-25): the platform banner (the contract: contract.ts).
// * Our staff (BannerConsole): the Platform Owner publishes, edits and ends ("End now") one banner at a time; every staff
//   role reads the list. Each change runs in one transaction: one change of the banners at a time (an advisory lock), the
//   actor checked again under it (active, sessions not ended, still holding the key), the overlap check, the write, and
//   one ALLOWED line on our staff's trail (plat_system_audit) with the before and the after (SA-12-25). Anything refused
//   writes one REFUSED line instead, once the transaction is undone (as PF-115's registry). The database holds the same
//   rules (migration 20261204090000_shared__pf114_banner): an overlap that slips past the check is still a 409.
// * A firm's staff (FirmBanner): the banner in its window, or nothing; it shows at start_at and goes at end_at with no job,
//   because the read compares the clock (PlatformClock). A dismissal is kept per person and banner (plat_banner_dismissal,
//   walled per firm), so it holds on every device; a non-dismissible banner's dismissal is a 409.
// The messages are stored and answered as typed: plain text, never a link (SA-12-23 "No link"); the frame shows them as text.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Db } from "../../core.ts";
import { firmScope } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import { forbidden, problem, unauthorized, type StaffContext } from "../identity/keys.ts";
import { PlatformClock } from "../identity/port.ts";
import { lineText } from "../system-identity/guard.ts";
import type { SystemStaffContext } from "../system-identity/keys.ts";
import { SystemIdentity } from "../system-identity/service.ts";
import type { CallLine } from "../system-identity/staff.ts";
import {
import { missingPermission } from "../../platform/identity/permission-words.ts";
  EditBody, END_MAX_DAYS, EndBody, OVERLAP_WORDS, TIME_WORDS, PLATFORM_CONFIG_MANAGE, PLATFORM_CONFIG_VIEW, PublishBody,
  type BannerList, type BannerStatus, type FirmBannerAnswer, type Severity, type StaffBannerView,
} from "./contract.ts";

type Tx = Prisma.TransactionClient;
type Row = { id: string; version: number; messageEn: string; messageFr: string; severity: string; dismissible: boolean; startAt: Date; endAt: Date;
  createdBy: string; createdByName: string; createdAt: Date; endedAt: Date | null; endedByName: string | null };
const DAY = 86_400_000;
/** Sample: how many scheduled and how many earlier banners the console's list answers. */
const LIST_MAX = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statusOf = (r: Pick<Row, "startAt" | "endAt" | "endedAt">, now: number): BannerStatus => r.endedAt || r.endAt.getTime() <= now ? "ended" : r.startAt.getTime() > now ? "scheduled" : "current";
const view = (r: Row, now: number): StaffBannerView => ({ id: r.id, version: r.version, messageEn: r.messageEn, messageFr: r.messageFr, severity: r.severity as Severity, dismissible: r.dismissible,
  startAt: r.startAt.toISOString(), endAt: r.endAt.toISOString(), status: statusOf(r, now), createdBy: r.createdBy, createdByName: r.createdByName, createdAt: r.createdAt.toISOString(),
  endedAt: r.endedAt?.toISOString() ?? null, endedByName: r.endedByName });
/** What an audit line keeps of a banner: its facts, never who is reading. */
const facts = (r: Row) => ({ id: r.id, version: r.version, messageEn: r.messageEn, messageFr: r.messageFr, severity: r.severity, dismissible: r.dismissible,
  startAt: r.startAt.toISOString(), endAt: r.endAt.toISOString(), endedAt: r.endedAt?.toISOString() ?? null });
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
const isOverlapError = (e: unknown) => e instanceof Error && /plat_banner_one_at_a_time|23P01|exclusion constraint/.test(`${(e as { code?: unknown }).code ?? ""} ${e.message}`);

/** The contract's own words for a field fieldsOf names in its generic ones (breaker n1): a message left out, not text or
 *  blank; a time not in the agreed form; a version that is not one. A message's other rules (its length, ordinary text)
 *  keep their own words. */
const FIELD_WORDS: Record<string, string> = { messageEn: "Write the English message.", messageFr: "Write the French message.",
  startAt: `The start: ${TIME_WORDS}`, endAt: `The end: ${TIME_WORDS}`, expectedVersion: "The version you saw (expectedVersion)." };
function fieldsIn(error: Parameters<typeof fieldsOf>[0], input: unknown): Record<string, string> {
  const fields = fieldsOf(error), given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  for (const k of Object.keys(FIELD_WORDS)) {
    if (!fields[k]) continue;
    const v = given[k], isMessage = k.startsWith("message");
    if (!isMessage || typeof v !== "string" || v.trim() === "") fields[k] = FIELD_WORDS[k];
  }
  return fields;
}
/** The name kept with a banner and its audit line: at most 200 characters, the database's limit (breaker m1). */
const nameOf = (name: string) => [...name].slice(0, 200).join("").trim() || "ExpatReady staff";

/** One 422 naming every field that needs a change, nothing written. */
function refuseFields(fields: Record<string, string>): never {
  const n = Object.keys(fields).length;
  return problem(FIELD_ERROR_STATUS, "Check the details", `${n === 1 ? "One field needs" : `${n} fields need`} a change: ${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ").slice(0, 600)} Nothing was saved.`, { code: "INVALID", fields });
}
/** The window's own rules (SA-12-23): the end after the start, in the future, and at most END_MAX_DAYS ahead (Sample). */
function windowFields(start: number, end: number, now: number): Record<string, string> {
  if (end <= now) return { endAt: "The end is in the past. Choose a time after now." };
  if (end <= start) return { endAt: "The end must be after the start." };
  if (end > now + END_MAX_DAYS * DAY) return { endAt: `The end is at most ${END_MAX_DAYS} days ahead.` };
  return {};
}

@Injectable()
export class BannerConsole {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** GET /api/system/banners: the current banner, the scheduled ones (soonest first), the earlier ones (newest first). */
  async list(c: Pick<SystemStaffContext, "keys">): Promise<BannerList> {
    if (!c.keys.includes(PLATFORM_CONFIG_VIEW) && !c.keys.includes(PLATFORM_CONFIG_MANAGE)) forbidden(missingPermission([PLATFORM_CONFIG_VIEW]), "MISSING_PERMISSION");
    const now = this.clock.now(), at = new Date(now);
    // Three reads, so a long list of one kind never hides another (breaker m2): the current one, the scheduled ones
    // (soonest first) and the earlier ones (newest first), LIST_MAX each (Sample).
    const [current, scheduled, history] = await Promise.all([
      this.db.platBanner.findFirst({ where: { endedAt: null, startAt: { lte: at }, endAt: { gt: at } } }),
      this.db.platBanner.findMany({ where: { endedAt: null, startAt: { gt: at } }, orderBy: { startAt: "asc" }, take: LIST_MAX }),
      this.db.platBanner.findMany({ where: { OR: [{ endedAt: { not: null } }, { endAt: { lte: at } }] }, orderBy: [{ startAt: "desc" }, { createdAt: "desc" }], take: LIST_MAX }),
    ]);
    return { current: current ? view(current, now) : null, scheduled: scheduled.map((r) => view(r, now)), history: history.map((r) => view(r, now)), canChange: c.keys.includes(PLATFORM_CONFIG_MANAGE) };
  }

  /** POST /api/system/banners: a new banner. A start in the past means "starts now". */
  publish(actor: SystemStaffContext, line: CallLine, input: unknown) {
    return this.write(actor, line, null, async (tx, now) => {
      const b = PublishBody.safeParse(input);
      if (!b.success) refuseFields(fieldsIn(b.error, input));
      const d = b.data!;
      const start = Math.max(Date.parse(d.startAt), now), end = Date.parse(d.endAt);
      const fields = windowFields(start, end, now);
      if (Object.keys(fields).length) refuseFields(fields);
      await this.noOverlap(tx, null, start, end);
      const row = await tx.platBanner.create({ data: { messageEn: d.messageEn, messageFr: d.messageFr, severity: d.severity, dismissible: d.dismissible,
        startAt: new Date(start), endAt: new Date(end), createdBy: `staff:${actor.staffId}`, createdByName: nameOf(actor.name) } });
      return { before: null, row };
    });
  }

  /** PATCH /api/system/banners/:id: any of the fields of a banner that has not ended; once started, its start stays. */
  edit(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.write(actor, line, id, async (tx, now, cur) => {
      const b = EditBody.safeParse(input);
      if (!b.success) refuseFields(fieldsIn(b.error, input));
      const d = b.data!;
      this.changeable(cur!, now, d.expectedVersion);
      const fields: Record<string, string> = {};
      let start = d.startAt === undefined ? cur!.startAt.getTime() : Date.parse(d.startAt);
      if (d.startAt !== undefined && statusOf(cur!, now) === "current" && start !== cur!.startAt.getTime()) fields.startAt = "This banner has started: its start cannot change.";
      if (statusOf(cur!, now) === "scheduled") start = Math.max(start, now);
      const end = d.endAt === undefined ? cur!.endAt.getTime() : Date.parse(d.endAt);
      Object.assign(fields, fields.startAt ? {} : windowFields(start, end, now));
      if (Object.keys(fields).length) refuseFields(fields);
      const next = { messageEn: d.messageEn ?? cur!.messageEn, messageFr: d.messageFr ?? cur!.messageFr, severity: d.severity ?? cur!.severity, dismissible: d.dismissible ?? cur!.dismissible, startAt: new Date(start), endAt: new Date(end) };
      if (next.messageEn === cur!.messageEn && next.messageFr === cur!.messageFr && next.severity === cur!.severity && next.dismissible === cur!.dismissible && start === cur!.startAt.getTime() && end === cur!.endAt.getTime())
        problem(409, "Nothing to change", "This is already the banner as it stands. Nothing was saved.", { code: "SAME_VALUE" });
      await this.noOverlap(tx, cur!.id, start, end);
      const row = await tx.platBanner.update({ where: { id: cur!.id }, data: { ...next, version: cur!.version + 1 } });
      return { before: cur!, row };
    });
  }

  /** POST /api/system/banners/:id/end ("End now"): its end becomes the present, or its start for one not yet started. */
  end(actor: SystemStaffContext, line: CallLine, id: string, input: unknown) {
    return this.write(actor, line, id, async (tx, now, cur) => {
      const b = EndBody.safeParse(input);
      if (!b.success) refuseFields(fieldsIn(b.error, input));
      this.changeable(cur!, now, b.data!.expectedVersion);
      const at = new Date(Math.max(now, cur!.startAt.getTime()));
      const row = await tx.platBanner.update({ where: { id: cur!.id }, data: { endAt: at, endedAt: new Date(now), endedByName: nameOf(actor.name), version: cur!.version + 1 } });
      return { before: cur!, row };
    });
  }

  /** An ended banner is history (409); a stale version is a 409 with the current one. */
  private changeable(cur: Row, now: number, seen: number) {
    if (cur.endedAt || statusOf(cur, now) === "ended") problem(409, "This banner has ended", "An ended banner is kept as history and cannot change. Publish a new one. Nothing was saved.", { code: "BANNER_ENDED" });
    if (seen !== cur.version) problem(409, "Changed since you opened it", `This banner is now at version ${cur.version} (you saw version ${seen}). Look at it again and try again. Nothing was saved.`, { code: "STALE_VERSION", current: view(cur, now) });
  }

  /** One banner at a time (SA-12 §3.8, Q17 closed): a window overlapping another banner's is refused until that one ends.
   *  The database's own range test (the exclusion's), so an ended banner's empty window overlaps nothing (breaker M1). */
  private async noOverlap(tx: Tx, self: string | null, start: number, end: number) {
    const [other] = await tx.$queryRaw<{ id: string; start_at: Date; end_at: Date }[]>`select id::text, start_at, end_at from plat_banner
      where tstzrange(start_at, end_at) && tstzrange(${new Date(start)}::timestamptz, ${new Date(end)}::timestamptz) and id::text is distinct from ${self} order by start_at limit 1`;
    if (other) overlap({ id: other.id, startAt: other.start_at, endAt: other.end_at });
  }

  /** One change: the lock, the actor again, the change and its ALLOWED line; or one REFUSED line. */
  private async write(actor: SystemStaffContext, line: CallLine, id: string | null, decide: (tx: Tx, now: number, current: Row | null) => Promise<{ before: Row | null; row: Row }>) {
    try {
      return await this.db.$transaction(async (tx) => {
        // One code and our own words for a malformed id and a missing one (breaker n4).
        const bannerId = id === null ? null : UUID.test(id) ? id.toLowerCase() : problem(404, "Not found", "No such banner.", { code: "BANNER_NOT_FOUND" });
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_banner'))`;   // one change of the banners at a time
        const me = await tx.platSystemStaff.findUnique({ where: { id: actor.staffId }, select: { status: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (me?.status !== "ACTIVE" || (me.sessionsEndedAt && actor.authTime * 1000 <= me.sessionsEndedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        const roles = me.grants.map((g) => g.roleCode);
        const held = roles.length ? await tx.platSystemRolePermission.count({ where: { roleCode: { in: roles }, permissionKey: PLATFORM_CONFIG_MANAGE } }) : 0;
        if (!held) forbidden(missingPermission([PLATFORM_CONFIG_MANAGE]), "MISSING_PERMISSION");
        const cur = bannerId === null ? null : await tx.platBanner.findUnique({ where: { id: bannerId } });
        if (bannerId !== null && !cur) problem(404, "Not found", "No such banner.", { code: "BANNER_NOT_FOUND" });
        const now = this.clock.now();
        const { before, row } = await decide(tx, now, cur);
        await this.identity.audit({ ...line, target: { ...line.target, banner: row.id, version: row.version, before: before ? facts(before) : null, after: facts(row) }, outcome: "ALLOWED", code: null }, tx);
        return view(row, now);
      });
    } catch (e) {
      const refused = isOverlapError(e) ? overlapError() : e;
      await this.identity.audit({ ...line, target: { ...line.target, ...(id ? { banner: lineText(id, 64) } : {}) }, outcome: "REFUSED", code: codeOf(refused) });   // fail-closed: if it cannot be written, that error is the answer
      throw refused;
    }
  }
}

const OVERLAP = (extra: Record<string, unknown>) => [409, "Another banner is active then", `${OVERLAP_WORDS}. End it first (End now), or choose a window that does not overlap it. Nothing was saved.`, { code: "BANNER_OVERLAP", ...extra }] as const;
function overlap(other: Pick<Row, "id" | "startAt" | "endAt">): never { const [s, t, d, x] = OVERLAP({ other: { id: other.id, startAt: other.startAt.toISOString(), endAt: other.endAt.toISOString() } }); return problem(s, t, d, x); }
/** The database's exclusion caught an overlap the check did not see (a second process): the same 409, in words. */
function overlapError(): HttpException { try { const [s, t, d, x] = OVERLAP({}); problem(s, t, d, x); } catch (e) { return e as HttpException; } return new HttpException("overlap", 409); }

@Injectable()
export class FirmBanner {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** The banner in its window, unless this person dismissed it. */
  private async showing() {
    const now = new Date(this.clock.now());
    return this.db.platBanner.findFirst({ where: { startAt: { lte: now }, endAt: { gt: now } }, orderBy: { startAt: "desc" },
      select: { id: true, messageEn: true, messageFr: true, severity: true, dismissible: true, endAt: true } });
  }

  /** GET /api/platform/banner. */
  async read(s: StaffContext): Promise<FirmBannerAnswer> {
    const b = await this.showing();
    if (!b) return { banner: null };
    if (b.dismissible && await this.db.platBannerDismissal.findFirst({ where: firmScope(s.firmId, { bannerId: b.id, staffId: s.staffId }), select: { id: true } })) return { banner: null };
    return { banner: { id: b.id, messageEn: b.messageEn, messageFr: b.messageFr, severity: b.severity as Severity, dismissible: b.dismissible, endAt: b.endAt.toISOString() } };
  }

  /** POST /api/platform/banner/:id/dismiss: this person no longer sees it, on any device. Twice is still dismissed. */
  async dismiss(s: StaffContext, id: unknown) {
    if (typeof id !== "string" || !UUID.test(id)) problem(404, "Not found", "This banner is not showing now.", { code: "BANNER_NOT_FOUND" });
    const bannerId = (id as string).toLowerCase();
    const b = await this.showing();
    if (!b || b.id !== bannerId) problem(404, "Not found", "This banner is not showing now.", { code: "BANNER_NOT_FOUND" });
    if (!b!.dismissible) problem(409, "This banner stays", "This banner cannot be dismissed: it stays until its end.", { code: "BANNER_NOT_DISMISSIBLE" });
    await this.db.platBannerDismissal.createMany({ data: [{ bannerId, firmId: firmScope(s.firmId).firmId, staffId: s.staffId }], skipDuplicates: true });
    return { dismissed: true };
  }
}
