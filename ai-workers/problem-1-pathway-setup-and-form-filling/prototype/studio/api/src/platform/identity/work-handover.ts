// AG1-LEAVER (R1.75; AG-1-47, AG-1-48, AG-1-49, AG-1-50; AG01-8; P-967, P-971 (1)): a leaver's open work, in one screen.
// `GET /api/platform/staff/:id/open-work` reads every module's open work through its port (ports/work-handover.ts:
// tasks, leads and prospects, case team slots, future bookings and booking types), who may take it all and the smart
// suggestion; PF-6's deactivate request carries the one choice, `work: { to: <staff id> } | "skip"`, applied inside the
// deactivation's own transaction (applyWork).
//   * Who may take it (AG-1-49): active staff of the firm, never the leaver, holding every permission key the leaver's
//     kinds of open work need (each module names its keys; by key, never by role name).
//   * The suggestion (AG-1-48, AG01-8): the colleague on most of the leaver's open cases, else the Owner (the firm's first
//     active Owner), when they may take it all.
//   * Never blocking the lock-out: the modules run after the person's status and sessions changed, under a savepoint. A
//     refusal or failure in any module rolls back every module's moves (nothing moves anywhere) and the person is still
//     deactivated; the answer says so, and `POST …/:id/hand-over` hands a deactivated person's work over later, the same
//     way (there a failure moves nothing and changes nothing).
//   * Automation tasks meant for them are created unassigned by AG11-DEACT's create path; notices skip them (AG-1-47).
import { Body, Controller, Get, HttpCode, HttpException, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { workHandovers, type HandoverResult, type OpenWork } from "../../../../ports/work-handover.ts";
import { Db } from "../../core.ts";
import { firmScope, notInFirm } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, idParam, parseInput } from "../http/input.ts";
import { logPort } from "../observability/log.ts";
import { lockFirmAsActor } from "./actor-lock.ts";
import { actorWord } from "./audit.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "./keys.ts";

type Tx = Prisma.TransactionClient;
type DbLike = Db | Tx;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The deactivate request's `work`: all to one colleague, or skip (each item to its Unassigned list, "From <name>"). */
export const WorkChoice = z.union([z.literal("skip"), z.strictObject({ to: z.string().regex(UUID, "Choose a member of your firm").transform((s) => s.toLowerCase()) })]);
/** The later hand-over's body (PF-28): only `work`, "skip" or `{ to: <uuid> }`, in plain words (break F8). */
const HandOverBody = z.strictObject({ work: z.union([z.literal("skip"), z.strictObject({ to: z.string().regex(UUID) })], { error: "Choose a colleague, or leave their work unassigned." }) });

const refused = (detail: string, field: string): never => {
  throw new HttpException({ type: "https://expatready.local/problems/work-handover-refused", title: "Nothing changed", status: FIELD_ERROR_STATUS, detail, code: "INVALID", fields: { work: field } }, FIELD_ERROR_STATUS);
};

export type Receiver = { id: string; name: string };
export type OpenWorkView = { kinds: OpenWork[]; count: number; receivers: Receiver[]; suggested: { id: string; name: string; why: string } | null };
export type WorkOutcome = { to: string | null; moved: number; unassigned: number; needs: { kind: string; id: string; label: string; why: string }[]; failed?: string };

/** Every module's open work for the leaver (counts, the first few named, notes). */
async function kindsOf(db: DbLike, firmId: string, firmKey: string, leaverId: string): Promise<OpenWork[]> {
  const out: OpenWork[] = [];
  for (const h of workHandovers()) out.push(await h.open(db, { firmId, firmKey, leaverId }));
  return out;
}

/** The keys the leaver's open work needs: each module's that has some. */
const neededKeys = (kinds: OpenWork[]) => [...new Set(workHandovers().filter((h) => kinds.some((k) => k.kind === h.kind && k.count > 0)).flatMap((h) => h.keys))];

/** Who may take it all (AG-1-49): active staff of the firm, not the leaver, holding every needed key. */
export async function workReceivers(db: DbLike, firmId: string, leaverId: string, keys: string[]): Promise<Receiver[]> {
  return db.$queryRaw<Receiver[]>`
    select s.id::text, s.display_name as name from platform_staff s
     where s.firm_id = ${firmScope(firmId).firmId}::uuid and s.status = 'ACTIVE' and s.id <> ${leaverId}::uuid
       and not exists (select 1 from unnest(${keys}::text[]) k where not exists (
             select 1 from platform_role_grant g join platform_role_permission rp on rp.role = g.role
              where g.firm_id = s.firm_id and g.staff_id = s.id and g.ended_at is null and rp.permission_key = k))
     order by s.display_name, s.id`;
}

/** The one screen's read (agent/staff:manage). Another firm's or a malformed id → 404. */
export async function openWork(db: DbLike, s: StaffContext, staffId: string): Promise<OpenWorkView> {
  if (!UUID.test(staffId)) return notInFirm("staff member");
  const id = staffId.toLowerCase();
  const leaver = await db.platformStaff.findFirst({ where: firmScope(s.firmId, { id }), select: { id: true, displayName: true } });
  if (!leaver) return notInFirm("staff member");
  const kinds = await kindsOf(db, s.firmId, s.firmKey, id);
  const receivers = await workReceivers(db, s.firmId, id, neededKeys(kinds));
  const count = kinds.reduce((n, k) => n + k.count, 0);
  return { kinds, count, receivers, suggested: await suggest(db, s.firmId, s.firmKey, leaver, receivers, kinds) };
}

/** AG01-8: the colleague who shares most of the leaver's open cases ("already on 6 of <name>'s 8 cases"), else the Owner. */
async function suggest(db: DbLike, firmId: string, firmKey: string, leaver: { id: string; displayName: string }, receivers: Receiver[], kinds: OpenWork[]) {
  const cases = kinds.find((k) => k.kind === "cases")?.count ?? 0;
  let best: { r: Receiver; n: number } | null = null;
  for (const h of workHandovers()) {
    if (!h.sharedCases) continue;
    const shared = await h.sharedCases(db, { firmId, firmKey, leaverId: leaver.id });
    for (const r of receivers) { const n = shared.get(r.id) ?? 0; if (n > 0 && (!best || n > best.n)) best = { r, n }; }
  }
  if (best) return { id: best.r.id, name: best.r.name, why: `already on ${best.n} of ${leaver.displayName}'s ${cases} open ${cases === 1 ? "case" : "cases"}` };
  const owners = await db.platformRoleGrant.findMany({ where: firmScope(firmId, { role: "OWNER" as const, endedAt: null, staff: { status: "ACTIVE" as const } }), orderBy: { grantedAt: "asc" }, select: { staffId: true } });
  const owner = owners.map((o) => receivers.find((r) => r.id === o.staffId)).find(Boolean);
  return owner ? { id: owner.id, name: owner.name, why: "the firm's Owner" } : null;
}

/** Applies the choice in the caller's transaction (the leaver's status already changed). `undefined` → nothing.
 *  A chosen person who may not take it all → 422 on `work` (the whole request refused, nothing changed). With
 *  `keepLockOut`, a module's refusal or failure rolls every module back to the savepoint and is answered as `failed`;
 *  without it, it is thrown (the caller's transaction ends). Returns the outcome and the after-commit work. */
/** Before the transaction (fresh-review I1): each module's outside reads for a hand-over to one person (the new host's
 *  calendar); nothing for "skip", a bad choice (applyWork refuses it) or a bad id. Never throws. */
export async function prepareWork(db: DbLike, c: { firmId: string; firmKey: string; leaverId: string }, raw: unknown): Promise<Map<string, unknown>> {
  const out = new Map<string, unknown>(), p = WorkChoice.safeParse(raw);
  if (!p.success || p.data === "skip" || !UUID.test(c.leaverId)) return out;
  for (const h of workHandovers()) {
    if (!h.prepare) continue;
    try { out.set(h.kind, await h.prepare(db, { ...c, leaverId: c.leaverId.toLowerCase(), to: p.data.to })); } catch { /* unread: apply treats it so */ }
  }
  return out;
}

export async function applyWork(tx: Tx, c: { firmId: string; firmKey: string; actor: string; leaverId: string; leaverName: string; prepared?: ReadonlyMap<string, unknown> }, raw: unknown, keepLockOut: boolean): Promise<{ outcome: WorkOutcome; after: (() => Promise<void>)[] } | null> {
  if (raw === undefined) return null;
  const p = WorkChoice.safeParse(raw);
  if (!p.success) refused("Choose who gets their open work, or skip.", "Choose a colleague, or leave their work unassigned.");   // plain words, never zod's (break F8)
  const to = p.data === "skip" ? null : p.data!.to;
  let toName: string | null = null;
  if (to) {
    if (to === c.leaverId) refused("Choose someone other than the person leaving.", "Choose someone else.");
    // The receiver's row is held (for share) to the end, so they cannot be deactivated meanwhile (as PF-29e).
    const [r] = await tx.$queryRaw<{ status: string; name: string }[]>`select status::text, display_name as name from platform_staff where firm_id = ${firmScope(c.firmId).firmId}::uuid and id = ${to}::uuid for share`;
    if (!r) refused("Choose a member of your firm.", "Choose a member of your firm.");
    if (r!.status !== "ACTIVE") refused("Choose an active member of your firm.", "This person is not active: choose someone else.");
    const keys = neededKeys(await kindsOf(tx, c.firmId, c.firmKey, c.leaverId));
    if (!(await workReceivers(tx, c.firmId, c.leaverId, keys)).some((x) => x.id === to)) refused("Choose someone whose permissions cover all of this work.", "This person's permissions do not cover all of this work: choose someone else, or skip.");
    toName = r!.name;
  }
  const ctx = { ...c, to, toName };
  if (keepLockOut) await tx.$executeRawUnsafe("SAVEPOINT ag1_leaver_work");
  try {
    const results: HandoverResult[] = [];
    for (const h of workHandovers()) results.push(await h.apply(tx, ctx));
    if (keepLockOut) await tx.$executeRawUnsafe("RELEASE SAVEPOINT ag1_leaver_work");
    return { outcome: { to, moved: sum(results, "moved"), unassigned: sum(results, "unassigned"), needs: results.flatMap((r) => r.needs.map((n) => ({ kind: r.kind, ...n }))) }, after: results.flatMap((r) => r.after ?? []) };
  } catch (e) {
    if (!keepLockOut) throw e;
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT ag1_leaver_work");
    const why = e instanceof HttpException ? String((e.getResponse() as { detail?: string }).detail ?? e.message) : "a module could not move its records";
    logPort.warn("work_handover_failed", { error: e instanceof Error ? e.name : "error" });   // never the message or an id (PF-23m)
    return { outcome: { to, moved: 0, unassigned: 0, needs: [], failed: `Nothing was moved (${why}). They are deactivated; hand their work over again.` }, after: [] };
  }
}
const sum = (rs: HandoverResult[], k: "moved" | "unassigned") => rs.reduce((n, r) => n + r[k], 0);

/** Runs a hand-over's after-commit work; each step never throws (a booking's emails and calendar events). */
export async function afterWork(after: (() => Promise<void>)[]): Promise<void> {
  for (const f of after) { try { await f(); } catch { /* each step logs its own failure */ } }
}

@Injectable()
export class WorkHandover {
  constructor(@Inject(Db) private readonly db: Db) {}

  open(s: StaffContext, id: string) { return openWork(this.db, s, id); }

  /** POST hand-over: a deactivated person's open work, later (after a failed hand-over, or none chosen). */
  async handOver(s: StaffContext, id: string, body: { work?: unknown }) {
    if (!UUID.test(id)) return notInFirm("staff member");
    // A strict body (break R2-3): only `work`; another field is named and refused, nothing changed.
    const extra = Object.keys(body).filter((k) => k !== "work");
    if (extra.length) throw new HttpException({ type: "https://expatready.local/problems/work-handover-refused", title: "Nothing changed", status: FIELD_ERROR_STATUS, detail: "This request takes only work.", code: "INVALID",
      fields: Object.fromEntries(extra.map((k) => [k, "Not a field of this request."])) }, FIELD_ERROR_STATUS);
    const leaverId = id.toLowerCase();
    const prepared = await prepareWork(this.db, { firmId: s.firmId, firmKey: s.firmKey, leaverId }, body.work);   // outside reads first (fresh-review I1)
    const done = await this.db.$transaction(async (tx) => {
      await lockFirmAsActor(tx, s);   // AG1-LEAVER-LOCK (#6764 break m2): the firm's lock and the actor again under it, as PF-6's staff changes (inFirm)
      const t = await tx.platformStaff.findFirst({ where: firmScope(s.firmId, { id: leaverId }), select: { id: true, displayName: true, status: true } });
      if (!t) return notInFirm("staff member");
      if (t.status !== "DEACTIVATED") problem(409, "Not deactivated", "Their work is handed over when they are deactivated.", { code: "NOT_DEACTIVATED" });
      if (body.work === undefined) refused("Choose who gets their open work, or skip.", "Choose a colleague, or skip.");
      return applyWork(tx, { firmId: s.firmId, firmKey: s.firmKey, actor: actorWord(s.staffId), leaverId: t.id, leaverName: t.displayName, prepared }, body.work, true);   // a module's failure answers "Nothing was moved", never a 500 (break F4)
    });
    await afterWork(done!.after);
    return { staffId: leaverId, work: done!.outcome };
  }
}

@Controller("api/platform/staff")
export class WorkHandoverController {
  constructor(@Inject(WorkHandover) private readonly w: WorkHandover) {}
  @Get(":id/open-work") @PermissionKeys("agent/staff:manage")
  open(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.w.open(staffOf(r), id); }
  @Post(":id/hand-over") @HttpCode(200) @PermissionKeys("agent/staff:manage")
  handOver(@Req() r: { platform?: StaffContext }, @Param("id") id: string, @Body() b: { work?: unknown }) {
    // PF-28: the id, then the body through a zod parse at the door (a missing or wrong-typed work, or another field, is a
    // 422 naming it before any read); the service then checks the choice against the firm (who, active, keys).
    const sid = idParam(id, "staff member");
    parseInput(HandOverBody, b ?? {});
    return this.w.handOver(staffOf(r), sid, b ?? {});
  }
}
