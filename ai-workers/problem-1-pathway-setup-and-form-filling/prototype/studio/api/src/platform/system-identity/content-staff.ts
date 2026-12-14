// IJ-4 (P-841 ruling 4): our own content staff as the Studio's person. `contentActorOf` makes the person from a signed-in
// session (the Studio door, features/studio-staff-door.ts); `contentActorById` makes the same person again from the
// database for a step that runs after the request that started it (breaker M1 on #6888: the form finder's and the AI
// draft's background steps, which read their starter from `startedBy`): their current name and content keys, so a
// starter who was deactivated or lost their content role meanwhile holds no Studio duty, and their step is refused
// (core.ts need), never run as a simulated person.
import type { PrismaClient } from "@prisma/client";
import type { ContentStaffActor } from "../../core.ts";
import { contentDutiesOf, SYSTEM_KEY, SYSTEM_ROLES, type SystemStaffContext } from "./keys.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const OURSTAFF = "ourstaff:";

/** The Studio's person for one of our staff (pure: their session and their content keys). */
export function contentActorOf(s: Pick<SystemStaffContext, "staffId" | "name" | "roles" | "keys">): ContentStaffActor {
  const roles = [...s.roles], keys = [...s.keys];
  return {
    id: `${OURSTAFF}${s.staffId.toLowerCase()}`, persona: "content-staff", name: s.name,
    role: ["ExpatReady staff", ...roles.map((r) => SYSTEM_ROLES[r as keyof typeof SYSTEM_ROLES] ?? r)].join(" · "),
    duties: contentDutiesOf(keys), area: "studio",
    systemStaff: { staffId: s.staffId.toLowerCase(), roles, keys },
  };
}

/** The person an `ourstaff:<id>` word names, as they are now; null when no such staff member exists. A staff member who
 *  is not active holds no key (no duty). */
export async function contentActorById(db: Pick<PrismaClient, "platSystemStaff" | "platSystemRolePermission">, word: string): Promise<ContentStaffActor | null> {
  const id = word.startsWith(OURSTAFF) ? word.slice(OURSTAFF.length) : word;
  if (!UUID.test(id)) return null;
  const staff = await db.platSystemStaff.findUnique({ where: { id: id.toLowerCase() }, select: { id: true, displayName: true, status: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
  if (!staff) return null;
  const roles = staff.status === "ACTIVE" ? staff.grants.map((g) => g.roleCode).filter((r) => Object.hasOwn(SYSTEM_ROLES, r)).sort() : [];
  const keys = roles.length ? (await db.platSystemRolePermission.findMany({ where: { roleCode: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => SYSTEM_KEY.test(k)) : [];
  return contentActorOf({ staffId: staff.id, name: staff.displayName, roles, keys: [...new Set(keys)].sort() });
}

/** IJ-5 (P-841): what a reader shows for the staff the given actor words name (`ourstaff:<id>`), keyed by core.ts actorKey,
 *  for a reader that names the people of a release, a sign-off or an activity line. Lead 8's ruling on #6888 (Question 9):
 *  a staff member's name shows only to our own staff (the Studio's readers, `"name"`); a reader firm staff also reach (the
 *  case side's /api/releases) shows their role (`"role"`: their content roles' display names, e.g. "Content approver"),
 *  never their name. In a firm's own request the wall hides our staff (plat_system_* "no firm"): nothing is found, and
 *  the reader says "ExpatReady staff member" (studio.ts activity). Other words are skipped; one query. A staff member no longer here is left out
 *  (the reader says "ExpatReady staff member"). */
export async function ourStaffNames(db: Pick<PrismaClient, "platSystemStaff">, words: readonly (string | null | undefined)[], show: "name" | "role" = "name"): Promise<Map<string, string>> {
  const ids = [...new Set(words.flatMap((w) => String(w ?? "").split(",")).map((w) => w.trim()).filter((w) => /^ourstaff:/i.test(w)).map((w) => w.slice(OURSTAFF.length).toLowerCase()).filter((id) => UUID.test(id)))];
  if (!ids.length) return new Map();
  const rows = await db.platSystemStaff.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
  const roleOf = (codes: string[]) => [...new Set(codes.filter((c) => c.startsWith("platform-content-") && Object.hasOwn(SYSTEM_ROLES, c)).map((c) => SYSTEM_ROLES[c as keyof typeof SYSTEM_ROLES]))].sort().join(" · ") || "ExpatReady staff member";
  return new Map(rows.map((r) => [`${OURSTAFF}${r.id.toLowerCase()}`, show === "name" ? r.displayName : roleOf(r.grants.map((g) => g.roleCode))]));
}
