// The firms the case side works in (C6.11, BR-20). IJ-2 (P-841; design/front-door-concept-2026-11-25.md §5, the identity
// join, part 2): a firm and its people are read from the platform tables (PF-3's platform_firm, platform_staff,
// platform_staff_credential, platform_role_grant and platform_role_permission), never from samples/firms.json, so a firm
// made by sign-up opens cases as the seeded Sample firms do. samples/firms.json is read only by the Local seed
// (platform/seed-sample-firms.ts), which writes those rows. Each read runs as that firm (PF-12's walls; withFirm).
//   * a person's id on the case side is their actor id where the Sample seed gave one (`user-R`), else their staff id in
//     lower case (as IJ-1's staffActorOf), so the case team, the audit trail and earlier cases read as before;
//   * their duties come from their roles' permission keys (keys.ts dutiesOf, as their session's); a person who is not
//     active holds none and shows no licence (they keep their name on the case team's history);
//   * their licence is their own licence record (body, category = representative type, number);
//   * solo: the firm has one active person; the default representative: AG1-LICENCE's firm setting "Default lead
//     representative for new cases" while it names a person who may represent (AG-1-68); unset (or no longer licensed),
//     the one active licensed representative who also runs the firm's staff (firm_admin), when there is exactly one
//     (else "Open a case" asks, as engine openingTeam).
// A simulated case person (Local, until IJ-3) is in the firm core.ts RUNTIME_ACTORS gives them (`firmKey`).
// Test: tests/check_ij2_firm_from_platform.ts.
import type { Prisma } from "@prisma/client";
import { cannotRepresent, type Duty, type Firm, type FirmUser, type Office } from "../../engine/runtime/team.ts";
import { DEFAULT_LEAD_REPRESENTATIVE, readSetting } from "./platform/settings.ts";
import { isStaffActor, RUNTIME_ACTORS, type Actor } from "./core.ts";
import { currentFirm, firmScope, withFirm } from "./platform/firm-scope.ts";
import { dutiesOf, FIRM_KEY } from "./platform/identity/keys.ts";
import { logPort } from "./platform/observability/log.ts";
import { dbRuleOf } from "./platform/observability/redact.ts";

export const STAND_IN = { id: "SI-9", words: "Today: the firm and its people as the platform keeps them (sign-up, invitations, licence records). Later: AG-07's case team." } as const;

/** What a firm read needs: Prisma's client or a transaction. */
export type FirmReader = Pick<Prisma.TransactionClient, "platformFirm" | "platformStaff" | "platformRolePermission" | "platformFirmSetting" | "$queryRaw">;

/** The case side's id for a staff member (IJ-1's staffActorOf, the same rule). */
export const caseIdOfStaff = (s: { id: string; actorId: string | null }) => s.actorId ?? s.id.toLowerCase();

/** IJ-2: one firm, as the case side reads it, from the platform tables (null: no such firm). */
export async function firmById(db: FirmReader, firmId: string): Promise<Firm | null> {
  // Already this firm (a request, a transaction): no new scope. Inside ANOTHER firm's scope nothing is read (review N2):
  // a request reads only its own firm's people, as enterFirm refuses a second firm.
  const now = currentFirm()?.toLowerCase(), id = firmId.toLowerCase();
  if (now && now !== id) return null;
  return (now ? (fn: () => Promise<Firm | null>) => fn() : (fn: () => Promise<Firm | null>) => withFirm(firmId, fn))(async () => {
    const f = await db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, operatingName: true, businessAddress: true } });
    if (!f) return null;
    const staff = await db.platformStaff.findMany({ where: firmScope(firmId), orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, actorId: true, displayName: true, familyName: true, givenNames: true, email: true, status: true,
        credential: { select: { licensingBody: true, representativeType: true, licenceNumber: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
    const roles = [...new Set(staff.flatMap((s) => s.grants.map((g) => g.role)))];
    const perms = roles.length ? await db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { role: true, permissionKey: true } }) : [];
    const keysOf = (rs: string[]) => new Set(perms.filter((p) => rs.includes(p.role) && FIRM_KEY.test(p.permissionKey)).map((p) => p.permissionKey));
    const users: FirmUser[] = staff.map((s) => {
      const active = s.status === "ACTIVE", c = s.credential;
      return { id: caseIdOfStaff(s), name: s.displayName, duties: active ? (dutiesOf(keysOf(s.grants.map((g) => g.role))) as Duty[]) : [],
        licence: active && c ? { body: c.licensingBody, category: c.representativeType, number: c.licenceNumber } : null,
        ...(s.familyName ? { family_name: s.familyName } : {}), ...(s.givenNames ? { given_names: s.givenNames } : {}), email: s.email, ...(active ? {} : { left: true as const }) };
    });
    const live = staff.filter((s) => s.status === "ACTIVE").length;
    const heads = users.filter((u) => u.duties.includes("represent") && u.duties.includes("firm_admin") && !!u.licence?.number && !!u.licence.body);
    // AG1-LICENCE (AG-1-68): the firm's own choice first, used only while that person may still represent.
    const chosenStaff = await readSetting<string | null>(db as never, firmId, DEFAULT_LEAD_REPRESENTATIVE.key);
    const chosenRow = chosenStaff ? staff.find((s) => s.id.toLowerCase() === chosenStaff.toLowerCase()) : undefined;
    const chosen = chosenRow ? caseIdOfStaff(chosenRow) : null;
    const draft: Firm = { key: f.key, name: f.operatingName, solo: live === 1, users };
    const defaultRepresentative = chosen && !cannotRepresent(draft, chosen) ? chosen : heads.length === 1 ? heads[0].id : null;
    return { key: f.key, name: f.operatingName, solo: live === 1, ...(defaultRepresentative ? { defaultRepresentative } : {}),
      ...(f.businessAddress && typeof f.businessAddress === "object" ? { office: f.businessAddress as Office } : {}), users };
  });
}
/** F-10 (QA-1306): only the firm's name, for words a client reads (null: no such firm, or another firm's scope). */
export async function firmNameById(db: Pick<FirmReader, "platformFirm">, firmId: string): Promise<string | null> {
  const now = currentFirm()?.toLowerCase();
  if (now && now !== firmId.toLowerCase()) return null;
  const read = async () => (await db.platformFirm.findUnique({ where: { id: firmId }, select: { operatingName: true } }))?.operatingName ?? null;
  return now ? read() : withFirm(firmId, read);
}
/** IJ-2: a firm by its key (null: no platform firm for it). */
export async function firmByKey(db: FirmReader, key: string): Promise<Firm | null> {
  const id = await firmIdByKey(db, key);
  return id ? firmById(db, id) : null;
}
/** IJ-2: the firm key of a simulated case person (core.ts RUNTIME_ACTORS; null: a client or a configuration person). */
export const simulatedFirmKey = (a: Pick<Actor, "id">): string | null => (RUNTIME_ACTORS.find((x) => x.id === a.id) as { firmKey?: string } | undefined)?.firmKey ?? null;
/** IJ-2: the key of the firm a person works in, with no read (a signed-in staff member's session's; a simulated case
 *  person's own; null: none). */
export const firmKeyOfActor = (a: Actor): string | null => (isStaffActor(a) ? a.staff.firmKey : simulatedFirmKey(a));
/** The firm a staff member works in (case people only; configuration people and clients have none). IJ-1: a signed-in
 *  staff member's firm is their session's, never looked up by their id. */
export async function firmOfActor(db: FirmReader, a: Actor): Promise<Firm | null> {
  if (isStaffActor(a)) return firmById(db, a.staff.firmId);
  const key = simulatedFirmKey(a);
  return key ? firmByKey(db, key) : null;
}

// CS-W1 (contract §8 step 1, P-588 (4)): a firm key's platform firm id, through the database's one narrow lookup
// (case_lookup.case_firm_id_of_key, migration 20261118090000_csw1_firm_id), which reads past PF-12's wall on platform_firm
// and returns nothing but the id. Kept per process once found (a firm's id never changes); a key with no platform firm yet
// is not kept, so the next call finds it once the Sample seed has run. The demo reset clears it (forgetFirmIds).
type Raw = { $queryRaw<T>(q: TemplateStringsArray, ...v: unknown[]): Promise<T> };
const firmIds = new Map<string, string>();
export async function firmIdByKey(db: Raw, key: string): Promise<string | null> {
  const known = firmIds.get(key);
  if (known) return known;
  const [row] = await db.$queryRaw<{ id: string | null }[]>`select case_lookup.case_firm_id_of_key(${key})::text as id`;
  if (row?.id) firmIds.set(key, row.id);
  return row?.id ?? null;
}
/** The platform firm id of the firm a staff member works in (null: no firm, or none registered for its key). */
export async function firmIdOfActor(db: Raw, a: Actor): Promise<string | null> {
  if (isStaffActor(a)) return a.staff.firmId;   // IJ-1: the session's own platform firm (PF-4 found it)
  const key = simulatedFirmKey(a);
  return key ? firmIdByKey(db, key) : null;
}
export const forgetFirmIds = () => firmIds.clear();
/** CS-W1 (breaker M1): fills the firm id of every case, stage and counter still without one whose key now has a platform
 *  firm (case_firm_backfill(), the migration's own backfill); a second run changes nothing. Run after each Sample seed:
 *  at start (main.ts) and by the demo (demo.ts). Returns the number of rows filled. */
export async function fillCaseFirmIds(db: Raw): Promise<number> {
  const [row] = await db.$queryRaw<{ n: number }[]>`select case_firm_backfill() as n`;
  return Number(row?.n ?? 0);
}
/** At start, after the start-up seed, on the owner's address as that seed uses (no request, no firm). Never stops the
 *  start: a failure is logged in words and the next start or demo reset tries again. */
export async function fillCaseFirmIdsOnStart(url = process.env.DATABASE_URL ?? "postgresql://xr_studio@127.0.0.1:54329/xr_studio_demo") {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, options: "-c TimeZone=UTC" }) });
  try {
    // Bounded (breaker R2-m2): a row held by another session never holds up the start for more than a few seconds.
    const n = await db.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config('lock_timeout', '5s', true), set_config('statement_timeout', '60s', true)`;
      return fillCaseFirmIds(tx);
    });
    if (n) console.warn(`cases: filled the platform firm of ${n} case, stage and counter row(s) (CS-W1)`);
  } catch (e) { logPort.error("case_firm_fill_failed", e, { at: "start", rule: dbRuleOf(e) }); }   /* CS-W1: the next start or demo reset tries again */
  finally { await db.$disconnect(); }
}
