// AG1-LEAVER-LOCK (#6764 break m2): the firm's row lock and, under it, the actor checked again. One copy, used by every
// staff change (service.ts inFirm) and by the later hand-over (work-handover.ts), so a request already past the guard
// when its sender was deactivated, signed out everywhere or lost a role changes nothing.
import type { Prisma } from "@prisma/client";
import { firmScope } from "../firm-scope.ts";
import { problem, unauthorized, type StaffContext } from "./keys.ts";

type Tx = Prisma.TransactionClient;

/** Holds the firm's row FOR NO KEY UPDATE (serializes staff changes; never blocks a sign-in's key share, J-5 B1), then
 *  re-reads the actor: not ACTIVE or a session ended since sign-in → 401 SESSION_REVOKED; roles changed since the guard
 *  read them (review m3) → 409 ROLES_CHANGED. Call it first in the transaction. */
export async function lockFirmAsActor(tx: Tx, actor: StaffContext): Promise<void> {
  const id = firmScope(actor.firmId).firmId;
  await tx.$queryRaw`select id from platform_firm where id = ${id}::uuid for no key update`;
  const me = await tx.platformStaff.findFirst({ where: firmScope(id, { id: actor.staffId }), select: { status: true, grants: { where: { endedAt: null }, select: { role: true } } } });
  const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(id, { staffId: actor.staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
  if (me?.status !== "ACTIVE" || (rev && actor.authTime * 1000 <= rev.revokedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
  if ([...me.grants.map((g) => g.role)].sort().join() !== [...actor.roles].sort().join()) problem(409, "Your roles changed", "Your roles changed while this was being sent. Nothing was saved; try again.", { code: "ROLES_CHANGED" });
}
