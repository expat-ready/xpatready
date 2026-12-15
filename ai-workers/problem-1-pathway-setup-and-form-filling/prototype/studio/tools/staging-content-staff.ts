// STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): the rows of IJ-4's three Sample content staff (author,
// reviewer, approver) on staging, linked to their users in staging's OWN-STAFF Cognito pool. Run inside one task of the
// service's own task definition by tools/staging-content-staff.sh (the job makes the pool users and keeps their sign-ins
// in xr/staging/CONTENT_STAFF; this task sees no password, key or token, only each person's pool `sub`):
//   tsx --tsconfig api/tsconfig.json tools/staging-content-staff.ts --in-task --expect-pool <pool id> \
//     --staff <email>=<sub>[,<email>=<sub>...] [--dry-run]
// Refused unless this process's own settings say PLATFORM_ENVIRONMENT=test, PLATFORM_SYSTEM_IDENTITY=cognito and
// PLATFORM_SYSTEM_COGNITO_USER_POOL_ID = --expect-pool (the job reads the stack's own-staff pool from the stack, never
// from this task), and unless every --staff email is one of the three Sample content staff (SAMPLE_SYSTEM_STAFF). For
// each person: a plat_system_staff row (their Sample name, ACTIVE, identity_subject = their pool `sub`) and an open grant
// of their one content role. Idempotent: what is there is kept; what is missing is added. Never changes another role,
// a deactivated person, or a row linked to another pool user (those are refused: the tech lead decides). --dry-run reads
// only (a person not yet in the pool may be given as <email>= with no sub). No sign-in happens here: the guard verifies
// a pool token by `sub` (system-identity/service.ts), so this link is what makes their sign-in theirs.
// Also says, as a WARN, when the Sample addresses' domain is not on staff.approved_email_domains (PF-115): the guard then
// refuses their sessions (SA-12-28); this task never changes that setting.
// Prints counts and emails only (Sample addresses), never a sub. Exit 0 done (or, dry, nothing refused), 2 refused, 1 an error.
import type { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";
import { Db } from "../api/src/core.ts";
import { platformConfig } from "../api/src/platform/config/settings.ts";
import { SAMPLE_SYSTEM_STAFF } from "../api/src/platform/system-identity/sample-staff.ts";

/** IJ-4's three Sample content staff: email, Sample name, their one content role. */
export const CONTENT_STAFF = SAMPLE_SYSTEM_STAFF.filter((p) => p.role.startsWith("platform-content-"));
/** A Cognito `sub` (a UUID). */
const SUB = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Args = { expectPool: string; staff: { email: string; sub: string | null }[]; dryRun: boolean };
/** The arguments, or the usage words. Any argument starting with "-" that is not a known flag is refused (a
 *  "-dry-run" never becomes a real run, as first-owner.ts break B9). */
export function argsOf(argv: string[]): Args | string {
  const usage = "usage: staging-content-staff.ts --in-task --expect-pool <pool id> --staff <email>=<sub>[,<email>=<sub>...] [--dry-run]";
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--in-task", "--expect-pool", "--staff", "--dry-run"]);
  if (!argv.includes("--in-task") || argv.some((a) => a.startsWith("-") && !known.has(a))) return usage;
  const expectPool = value("--expect-pool"), list = value("--staff"), dryRun = argv.includes("--dry-run");
  if (!expectPool || !list) return usage;
  const staff: Args["staff"] = [];
  for (const part of list.split(",")) {
    const at = part.indexOf("=");
    if (at <= 0) return usage;
    const email = part.slice(0, at).trim().toLowerCase(), sub = part.slice(at + 1).trim().toLowerCase();
    if (!CONTENT_STAFF.some((p) => p.email === email)) return `Refused: ${email} is not one of the three Sample content staff (${CONTENT_STAFF.map((p) => p.email).join(", ")}).`;
    if (staff.some((s) => s.email === email)) return `Refused: ${email} is named twice.`;
    if (sub ? !SUB.test(sub) : !dryRun) return `Refused: ${email} needs its pool user's sub (a UUID)${dryRun ? "" : "; only --dry-run takes <email>= with none"}.`;
    staff.push({ email, sub: sub || null });
  }
  if (new Set(staff.filter((s) => s.sub).map((s) => s.sub)).size !== staff.filter((s) => s.sub).length) return "Refused: two people are given one pool sub.";
  return { expectPool, staff, dryRun };
}

type Settings = { environment: string; systemIdentity: { via: string; userPoolId?: string | null } };
/** Why this process may not link our staff, from its own settings (never from a flag alone), else null. */
export function settingsRefusal(c: Settings, expectPool: string): string | null {
  if (c.environment !== "test") return `Refused: this runs only where PLATFORM_ENVIRONMENT is test (staging); here it is ${c.environment}.`;
  if (c.systemIdentity.via !== "cognito") return "Refused: this task does not sign our own staff in with Cognito (PLATFORM_SYSTEM_IDENTITY is not cognito): deploy the stack first.";
  if (!c.systemIdentity.userPoolId || c.systemIdentity.userPoolId !== expectPool) return "Refused: this task's own-staff pool (PLATFORM_SYSTEM_COGNITO_USER_POOL_ID) is not the staging stack's own-staff pool given as --expect-pool.";
  return null;
}

export type Result = { code: 0 | 1 | 2; lines: string[] };
type DbLike = Pick<PrismaClient, "platSystemStaff" | "platSystemRoleGrant" | "platSettingVersion" | "$transaction">;

/** The rows made or checked (or, dry, what would be). Read and written in one serializable transaction (break m3: a row
 *  deactivated or granted between the read and the write fails the run instead); any refusal writes nothing. */
export async function linkContentStaff(db: DbLike, c: Settings, a: Args): Promise<Result> {
  const settings = settingsRefusal(c, a.expectPool);
  if (settings) return { code: 2, lines: [settings] };
  const lines: string[] = [];
  const refused = await db.$transaction(async (db) => {   // db: the transaction
    const refusals: string[] = [];
    type Plan = { email: string; sub: string | null; name: string; role: string; staffId: string | null; setSubject: boolean; addGrant: boolean };
    const plans: Plan[] = [];
    for (const s of a.staff) {
      const p = CONTENT_STAFF.find((x) => x.email === s.email)!;
      const row = await db.platSystemStaff.findUnique({ where: { email: s.email }, select: { id: true, status: true, identitySubject: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
      const taken = s.sub ? await db.platSystemStaff.findUnique({ where: { identitySubject: s.sub }, select: { email: true } }) : null;
      if (taken && taken.email !== s.email) { refusals.push(`Refused: ${s.email}'s pool user is already linked to another staff member; nothing changed (the tech lead decides).`); continue; }
      if (!row) { plans.push({ ...s, name: p.displayName, role: p.role, staffId: null, setSubject: false, addGrant: false }); continue; }
      if (String(row.status) !== "ACTIVE") { refusals.push(`Refused: ${s.email} is on our staff but not active; nothing changed (a Platform Owner reactivates, or the tech lead decides).`); continue; }
      if (row.identitySubject && s.sub && row.identitySubject !== s.sub) { refusals.push(`Refused: ${s.email} is linked to another pool user; nothing changed (the tech lead decides).`); continue; }
      // break M1: a row holding any other open role is never adopted (its pool user's password sits in a secret CI reads)
      const others = row.grants.map((g) => g.roleCode).filter((r) => r !== p.role);
      if (others.length) { refusals.push(`Refused: ${s.email} holds another role (${others.sort().join(", ")}); only its one content role may be linked to the job's pool user; nothing changed (the tech lead decides).`); continue; }
      if (row.identitySubject && !s.sub) { refusals.push(`Refused: ${s.email} is already linked to a pool user, but the job found none in the pool; nothing changed (the tech lead decides).`); continue; }
      plans.push({ ...s, name: p.displayName, role: p.role, staffId: row.id, setSubject: !row.identitySubject, addGrant: !row.grants.some((g) => g.roleCode === p.role) });
    }
    if (refusals.length) return refusals;
    if (!a.dryRun) {
        for (const p of plans) {
        if (p.staffId === null) await db.platSystemStaff.create({ data: { email: p.email, displayName: p.name, identitySubject: p.sub, grants: { create: [{ roleCode: p.role }] } }, select: { id: true } });
        else {
          if (p.setSubject) await db.platSystemStaff.update({ where: { id: p.staffId }, data: { identitySubject: p.sub }, select: { id: true } });
          if (p.addGrant) await db.platSystemRoleGrant.create({ data: { staffId: p.staffId, roleCode: p.role }, select: { id: true } });
        }
      }
    }
    for (const p of plans) {
      const todo = p.staffId === null ? `add ${p.email} (${p.name}, ${p.role})` : [p.setSubject && `link ${p.email} to its pool user`, p.addGrant && `grant ${p.email} ${p.role}`].filter(Boolean).join(" and ");
      lines.push(todo ? `${a.dryRun ? "Would " : ""}${todo}${a.dryRun ? "" : ": done"}` : `${p.email}: already here, active, linked to its pool user, holding ${p.role}; nothing changed`);
    }
    return null;
  }, { isolationLevel: "Serializable" });
  if (refused) return { code: 2, lines: refused };
  // SA-12-28: the guard refuses a pool session whose email's domain is not approved; said, never changed here
  const setting = await db.platSettingVersion.findFirst({ where: { key: "staff.approved_email_domains" }, orderBy: { version: "desc" }, select: { value: true } }).catch(() => null);
  const domains = Array.isArray(setting?.value) ? (setting!.value as unknown[]).map((d) => String(d).toLowerCase()) : null;
  for (const d of new Set(a.staff.map((s) => s.email.slice(s.email.lastIndexOf("@") + 1))))
    if (!domains?.includes(d)) lines.push(`WARN  ${d} is not on staff.approved_email_domains${domains ? ` (${domains.join(", ")})` : " (unreadable)"}: our guard refuses these people's sessions (EMAIL_DOMAIN_NOT_APPROVED, SA-12-28) until a Platform Owner adds it; this task never changes that setting`);
  return { code: 0, lines };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = argsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const db = new Db();
  try {
    const c = platformConfig();
    const r = await linkContentStaff(db, { environment: c.environment, systemIdentity: { via: c.systemIdentity.via, userPoolId: c.systemIdentity.userPoolId ?? null } }, args);
    for (const l of r.lines) (r.code === 0 ? console.log : console.error)(l);
    process.exitCode = r.code;
  } catch (e) {
    console.error(`staging-content-staff failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
