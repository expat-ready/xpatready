// IJ-1 (P-841; design/front-door-concept-2026-11-25.md §5, the identity join, part 1): the staff session reader of the
// case side. A case request that carries a firm staff session (the browser sends it as x-staff-session, QA-896) runs as
// that staff member: PF-4's own check (PlatformIdentity.authenticate: deactivated, revoked, no second step, a closed or
// locked firm all refused) finds the person, their firm and their permission keys; this reads their name and their
// actor id (the Sample seed's `user-R`, …; null for an invited person) in their own firm, and gives the person in the
// shape every case route already takes (core.ts StaffActor), with duties from keys (keys.ts dutiesOf). A session that is
// not valid is read as none (null), as QA-896's door reads it. Test: tests/check_ij1_session_actor.ts.
import { HttpException, HttpStatus } from "@nestjs/common";
import type { Db, StaffActor } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { dutiesOf, type StaffContext } from "../keys.ts";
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
