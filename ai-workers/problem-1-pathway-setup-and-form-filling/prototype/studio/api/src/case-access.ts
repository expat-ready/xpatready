// CS-S1 part 2 (ruled by the tech lead on #2879, comment 7070317623; AG-7-88@c8e49d73 rules 1, 4, 5, 7): `caseScope`,
// the one rule for which cases a staff member may see. Built once here; later rows import it and nobody re-derives it.
//   * `agent/case:view.all` → every case of the person's firm;
//   * else `agent/case:view.own` → the cases whose client's file owner they are (case_client.file_owner, a staff id), or
//     where they hold an open team row (case_team_member, ended_at null; user_id is the person's actor id on main, and
//     their staff id is read too);
//   * neither key → no case; a person who is not a staff member of the firm named has no scope at all.
// A case is of the firm by runtime_case.firm_id (the platform firm, CS-W1). Another firm's case is never in a scope.
// On main every seeded role holds view.all (PF-3's seed), so the own rule bites only when a firm removes that key.
import { Prisma, type PrismaClient } from "@prisma/client";
import { firmScope } from "./platform/firm-scope.ts";
import { holdsKey } from "./platform/identity/catalogue.ts";
// Types only (CI #6409 parts (3), check_fo7q_parties.ts): a value import would load core.ts, which reads DATABASE_URL once
// when loaded, from every module that imports this rule (the money reads), before a suite sets its own database.
import type { Actor, StaffActor } from "./core.ts";
/** The same test as core.ts isStaffActor, kept here so this rule module never loads core.ts. */
const isStaffActor = (a: Actor): a is StaffActor => (a as { persona: string }).persona === "staff" && "staff" in a;

export const CASE_VIEW_ALL = "agent/case:view.all", CASE_VIEW_OWN = "agent/case:view.own";
type Reader = PrismaClient | Prisma.TransactionClient;
/** Who asks. `keys` are the session's (PF-4's StaffContext); a caller with none (a port called with ids only) has them
 *  read from the person's live role grants, the tables the guard itself reads. */
export type CaseViewer = { firmId: string; staffId: string; keys?: readonly string[] };
/** The scope, read once per request: the firm, whether every case of it is seen, whether the person's own are, and the
 *  ids a team row may name them by. */
export type CaseScope = { firmId: string; staffId: string; member: boolean; all: boolean; own: boolean; teamIds: string[] };

export async function caseScope(db: Reader, ctx: CaseViewer): Promise<CaseScope> {
  const firmId = firmScope(ctx.firmId).firmId, staffId = ctx.staffId.toLowerCase();
  // The person must be a staff member of the firm named, whatever keys the caller passes (breaker m4): anyone else has
  // no scope at all, so a search for them names nothing and counts nothing.
  const me = /^[0-9a-f-]{36}$/.test(staffId) ? await db.platformStaff.findFirst({ where: firmScope(firmId, { id: staffId }), select: { actorId: true } }) : null;
  if (!me) return { firmId, staffId, member: false, all: false, own: false, teamIds: [] };
  const holds = (key: string) => (ctx.keys ? Promise.resolve(ctx.keys.includes(key)) : holdsKey(db, firmId, staffId, key));
  const all = await holds(CASE_VIEW_ALL), own = all || (await holds(CASE_VIEW_OWN));
  return { firmId, staffId, member: true, all, own, teamIds: all || !own ? [] : [staffId, ...(me.actorId ? [me.actorId] : [])] };
}

/** The scope as a Prisma filter on Case. */
export function caseScopeWhere(s: CaseScope): Prisma.CaseWhereInput {
  if (s.member && s.all) return { firmId: s.firmId };
  if (!s.member || !s.own) return { firmId: s.firmId, id: { in: [] } };
  return { firmId: s.firmId, OR: [{ client: { fileOwner: s.staffId } }, { team: { some: { endedAt: null, userId: { in: s.teamIds } } } }] };
}

/** The same rule as a SQL condition on a runtime_case row named `c` (the caller's query already keeps to the firm:
 *  `c.firm_id = <scope.firmId>`), so a search can count what is outside the scope without naming it. */
export function caseVisibleSql(s: CaseScope, c: Prisma.Sql = Prisma.raw("c")): Prisma.Sql {
  if (s.member && s.all) return Prisma.sql`true`;
  if (!s.member || !s.own) return Prisma.sql`false`;
  return Prisma.sql`(exists (select 1 from case_client o where o.id = ${c}.client_id and o.file_owner = ${s.staffId})
    or exists (select 1 from case_team_member t where t.case_id = ${c}.id and t.ended_at is null and t.user_id = any(${s.teamIds}::text[])))`;
}

/** The firm's active staff who may see one case, by the same rule as `caseScope` and `caseVisibleSql` (view.all, or
 *  view.own and the client's file owner or an open team row naming their staff or actor id), in one query, so a
 *  picker over many staff makes no call per person (CS-NT1 part 4, review M3). `onCase`: the file owner or a team row. */
export async function staffWhoMaySee(db: Reader, firmId: string, caseId: string): Promise<{ staffId: string; name: string; onCase: boolean }[]> {
  const holds = (key: string) => Prisma.sql`exists (select 1 from platform_role_grant g join platform_role_permission rp on rp.role = g.role
    where g.firm_id = s.firm_id and g.staff_id = s.id and g.ended_at is null and rp.permission_key = ${key})`;
  const rows = await db.$queryRaw<{ id: string; name: string; on_case: boolean }[]>`
    select s.id::text, s.display_name as name, (own.file_owner or own.team) as on_case
      from platform_staff s
      join runtime_case c on c.id = ${caseId}::uuid and c.firm_id = s.firm_id
      cross join lateral (select
        exists (select 1 from case_client o where o.id = c.client_id and o.file_owner = s.id::text) as file_owner,
        exists (select 1 from case_team_member t where t.case_id = c.id and t.ended_at is null and t.user_id = any(array_remove(array[s.id::text, s.actor_id], null))) as team) own
     where s.firm_id = ${firmScope(firmId).firmId}::uuid and s.status = 'ACTIVE'
       and (${holds(CASE_VIEW_ALL)} or (${holds(CASE_VIEW_OWN)} and (own.file_owner or own.team)))
     order by (own.file_owner or own.team) desc, s.display_name, s.id`;
  return rows.map((r) => ({ staffId: r.id, name: r.name, onCase: r.on_case }));
}

// IJ-1 (P-841): a signed-in staff member (core.ts StaffActor) sees the cases their keys allow, by the one rule above, with
// the session's own keys; a simulated person keeps today's firm rule (these add nothing for them).
/** The person's scope as a filter on Case: none for a simulated person; the session's `caseScope` for a staff member. */
export async function staffCaseWhere(db: Reader, a: Actor): Promise<Prisma.CaseWhereInput> {
  if (!isStaffActor(a)) return {};
  return caseScopeWhere(await caseScope(db, { firmId: a.staff.firmId, staffId: a.staff.staffId, keys: a.staff.keys }));
}
/** SIGNIN-LANDING (R1.80): "my cases", whatever else the person may see: the open cases where they are the client's file
 *  owner or hold an open team row, by the same own rule as `caseScope` (its view.own branch, asked as if view.all were not
 *  held). A simulated person: their own team rows by actor id. Used by GET /api/runtime/cases?mine=1 (Home's My cases). */
export async function staffOwnCaseWhere(db: Reader, a: Actor): Promise<Prisma.CaseWhereInput> {
  const own = isStaffActor(a)
    ? caseScopeWhere(await caseScope(db, { firmId: a.staff.firmId, staffId: a.staff.staffId, keys: [CASE_VIEW_OWN] }))
    : { team: { some: { endedAt: null, userId: a.id } } };
  return { AND: [own, { status: "OPEN" }] };
}
/** May this person see this case? Always for a simulated person (the firm rule decides, as today); for a staff member,
 *  their scope, in one read. */
export async function staffMaySee(db: Reader, a: Actor, caseId: string): Promise<boolean> {
  if (!isStaffActor(a)) return true;
  return !!(await db.case.findFirst({ where: { AND: [{ id: caseId }, await staffCaseWhere(db, a)] }, select: { id: true } }));
}
/** IJ-1 (breaker M2): a staff member who sees only their own cases opens a case only when they are on its opening team
 *  (by their staff or actor id), so a case they open is never written out of their sight. True: refuse the opening. */
export async function staffWouldNotSee(db: Reader, a: Actor, team: readonly string[]): Promise<boolean> {
  if (!isStaffActor(a)) return false;
  const s = await caseScope(db, { firmId: a.staff.firmId, staffId: a.staff.staffId, keys: a.staff.keys });
  if (s.all) return false;
  return !s.own || !team.some((t) => t === a.staff.staffId || t === a.id);
}
