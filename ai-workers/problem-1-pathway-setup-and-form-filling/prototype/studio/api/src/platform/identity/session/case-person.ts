// IJ-1 (P-841; design/front-door-concept-2026-11-25.md §5, the identity join, part 1): the staff session reader of the
// case side. A case request that carries a firm staff session (the browser sends it as x-staff-session, QA-896) runs as
// that staff member: PF-4's own check (PlatformIdentity.authenticate: deactivated, revoked, no second step, a closed or
// locked firm all refused) finds the person, their firm and their permission keys; this reads their name and their
// actor id (the Sample seed's `user-R`, …; null for an invited person) in their own firm, and gives the person in the
// shape every case route already takes (core.ts StaffActor), with duties from keys (keys.ts dutiesOf). A session that is
// not valid is read as none (null), as QA-896's door reads it. Test: tests/check_ij1_session_actor.ts.
import { HttpException, HttpStatus } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Db, StaffActor } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { simulatedFirmKey } from "../../../firms.ts";
import { dutiesOf, FIRM_KEY, type StaffContext } from "../keys.ts";
import type { PlatformIdentity } from "../service.ts";

/** The words of each role in the person's role line (the role keys are PF-3's; our own words). */
const ROLE_WORDS: Readonly<Record<string, string>> = { OWNER: "Owner", ADMIN: "Admin", CASE_MANAGER: "Case manager", CASE_OFFICER: "Case officer", BILLING_FINANCE: "Billing and finance", READ_ONLY: "Read only", SALES_INTAKE: "Sales / Intake" };

/** The case side's person for a signed-in staff member (pure: the session and their own row). */
export function staffActorOf(s: Pick<StaffContext, "staffId" | "firmId" | "firmKey" | "roles" | "keys">, row: { displayName: string; actorId: string | null }): StaffActor {
  const roles = [...s.roles], keys = [...s.keys];
  return {
    id: row.actorId ?? s.staffId.toLowerCase(), persona: "staff", name: row.displayName,
    role: ["Firm staff", ...roles.map((r) => ROLE_WORDS[r] ?? r)].join(" · "),
    duties: dutiesOf(new Set(keys)), area: "runtime",
    staff: { staffId: s.staffId.toLowerCase(), firmId: s.firmId.toLowerCase(), firmKey: s.firmKey, roles, keys },
  };
}

/** IJ-1 (CI #6409 parts 4 and 8): on a read (GET or HEAD), a staff member whose keys show cases (`agent/case:show`) but
 *  do not edit them (Read only; a Case officer without `agent/case:edit`) reads the case pages with the case duty, as every
 *  case read route asks for it; a write keeps exactly the duties their keys give (no case duty: refused, as before).
 *  Their case scope still decides which cases (case-access.ts). */
export function forRequest(person: StaffActor, method: string | undefined): StaffActor {
  const read = ["GET", "HEAD"].includes(String(method ?? "GET").toUpperCase());
  if (!read || person.duties.includes("case") || !person.staff.keys.includes("agent/case:show")) return person;
  return { ...person, duties: [...person.duties, "case"] };
}

/** The staff member a session token names, as the case side's person; null when the session is not valid (any 401). */
export async function casePersonOf(identity: PlatformIdentity, db: Db, token: string): Promise<StaffActor | null> {
  let s: StaffContext;
  try { s = await identity.authenticate(token); } catch (e) { if (e instanceof HttpException && e.getStatus() === HttpStatus.UNAUTHORIZED) return null; throw e; }
  const row = await withFirm(s.firmId, () => db.platformStaff.findFirst({ where: firmScope(s.firmId, { id: s.staffId }), select: { displayName: true, actorId: true } }));
  return row ? staffActorOf(s, row) : null;
}

/** SELF-SERVE-CASE-DOOR (R1.72; QA-1547): the case person of a staff door (open a case from the offer, New case, a staff
 *  upload, an LMIA file) is the signed-in staff member, read in the session's own firm: active, roles from live grants,
 *  keys from those roles (as PF-4's authenticate reads them, so a role ended since sign-in counts at once), in IJ-1's shape
 *  (staffActorOf). A Sample person keeps the simulated id (actor_id); a person who signed up or was invited has none and
 *  is known by their staff id (IJ-2's caseIdOfStaff). Null when the firm has no such active staff member. The doors' own
 *  checks (keys, walls, conflict check, licence, plan limit) are unchanged. */
export async function staffCaseUser(db: Db | Prisma.TransactionClient, firmId: string, staffId: string): Promise<StaffActor | null> {
  if (typeof staffId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staffId)) return null;
  const s = await db.platformStaff.findFirst({ where: firmScope(firmId, { id: staffId.toLowerCase(), status: "ACTIVE" as const }),
    select: { id: true, firmId: true, displayName: true, actorId: true, firm: { select: { key: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
  if (!s) return null;
  // CS-D1u B6: an actor id that names no firm's Sample staff person (a client login, a configuration person) is a broken
  // link, not a case person: refused as before. (Which firm is the session's: the doors check the case's firm themselves.)
  if (s.actorId && !simulatedFirmKey({ id: s.actorId })) return null;
  const roles = s.grants.map((g) => g.role);
  const keys = roles.length ? (await db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)) : [];
  return staffActorOf({ staffId: s.id, firmId: s.firmId, firmKey: s.firm.key, roles, keys: [...new Set(keys)].sort() }, s);
}
