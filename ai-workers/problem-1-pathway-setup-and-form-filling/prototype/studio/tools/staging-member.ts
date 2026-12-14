// R15-C4 (R1.5 clause 4, QA-1090; Lead 4 on #6509): staging's leaver, a second staff member of the smoke user's own firm
// that the staging walk deactivates and reactivates (tests/check_r15c4_deactivation_walk.ts), made with no email and no
// hand step. Run as a one-off task from the service's own image and settings by tools/staging-wall-user.sh with
// WALL_KIND=leaver (.github/workflows/staging-wall-user.yml, kind "leaver"), the way tools/first-owner.ts --accept-in-task
// makes the wall user:
//   tsx --tsconfig api/tsconfig.json tools/staging-member.ts --accept-in-task --firm <firm key> --email <address> \
//     --inviter <staff id> --expect-pool <pool id> [--dry-run]
// It runs the app's own invite (PlatformIdentity.invite, as the inviter: the smoke user, who the job signed in as and read
// from GET /api/platform/me; every role rule and the seat check stay) with an in-memory mailer (nothing is sent, stored
// or printed), then the app's own accept (PlatformSession.accept) in the same process, so the invitation's plain token
// never leaves memory. The role is fixed: Case officer, never an Owner (an Owner's deactivation needs a step-up, and the
// only Owner is refused). Refused unless this process's own settings say PLATFORM_ENVIRONMENT=test, PLATFORM_IDENTITY=
// cognito and PLATFORM_COGNITO_USER_POOL_ID = --expect-pool (first-owner.ts inTaskSettingsRefusal, the same guard).
// --dry-run writes nothing and says what it would do. Exit codes: 0 made (or, dry, would make); 2 refused; 3 no firm has
// that key; 4 that email is already the firm's active Case officer (made earlier: nothing changed); 1 an error.
// Prints no token, code, link or address. US$0, never calls a model.
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "@prisma/client";
import { Db } from "../api/src/core.ts";
import { platformConfig } from "../api/src/platform/config/settings.ts";
import { withFirm, firmScope } from "../api/src/platform/firm-scope.ts";
import { FIRM_KEY, type StaffContext } from "../api/src/platform/identity/keys.ts";
import { identityConfig, PlatformClock, type IdentityConfig } from "../api/src/platform/identity/port.ts";
import { emailOf, PlatformIdentity, UUID } from "../api/src/platform/identity/service.ts";
import { CognitoIdentityAdmin, LocalIdentityAdmin, type IdentityAdminPort } from "../api/src/platform/identity/session/provider.ts";
import { PlatformSession } from "../api/src/platform/identity/session/service.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import { fakeMail } from "../ports/mail.ts";
import { inTaskSettingsRefusal } from "./first-owner.ts";

/** The leaver's one role (never an Owner). */
export const LEAVER_ROLE = "CASE_OFFICER" as const;
/** The key the invite and the deactivation routes ask for (identity/routes.ts). */
export const STAFF_MANAGE = "agent/staff:manage";
export type MemberArgs = { firm: string; email: string; inviter: string; expectPool: string; dryRun: boolean };
/** The arguments, or the usage words (any argument starting with "-" that is not a known flag is refused). */
export function memberArgsOf(argv: string[]): MemberArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--accept-in-task", "--firm", "--email", "--inviter", "--expect-pool", "--dry-run"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), email = value("--email"), inviter = value("--inviter"), expectPool = value("--expect-pool");
  if (!argv.includes("--accept-in-task") || unknown.length || !firm || !email || !inviter || !UUID.test(inviter) || !expectPool)
    return "usage: staging-member.ts --accept-in-task --firm <firm key> --email <address> --inviter <staff id> --expect-pool <pool id> [--dry-run]";
  return { firm, email, inviter: inviter.toLowerCase(), expectPool, dryRun: argv.includes("--dry-run") };
}

export type MemberResult = { code: 0 | 2 | 3 | 4; words: string };
export type MemberDeps = { db: Db; admin: IdentityAdminPort; identity: Pick<IdentityConfig, "identity" | "environment" | "cognito"> };
/** The leaver invited and accepted in this process (or, dry, what would happen). The plain token is read from the
 *  in-memory mailer and handed to accept; it is never returned, logged or printed. */
export async function memberInTask(d: MemberDeps, a: MemberArgs): Promise<MemberResult> {
  const settings = inTaskSettingsRefusal(d.identity, a.expectPool);
  if (settings) return { code: 2, words: settings };
  let email: string;
  try { email = emailOf(a.email); } catch { return { code: 2, words: "Refused: that is not an email address." }; }
  const firmId = (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  if (!firmId) return { code: 3, words: `Refused: no firm has the key ${a.firm} here, so no leaver can be made.` };
  const db = d.db as unknown as PrismaClient;
  const state = await withFirm(firmId, () => db.$transaction(async (tx) => ({
    firm: await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } }),
    inviter: await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: a.inviter }), select: { id: true, status: true, grants: { where: { endedAt: null }, select: { role: true } } } }),
    staff: await tx.platformStaff.findFirst({ where: firmScope(firmId, { email }), select: { id: true, status: true, grants: { where: { endedAt: null }, select: { role: true } } } }),
    open: (await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_invitation where firm_id = ${firmId}::uuid and email = ${email} and accepted_at is null and revoked_at is null and expires_at > now()`)[0]?.n ?? 0,
  })));
  // break M2: a firm whose staff cannot sign in (locked, closed) gets no invitation (it would hold a seat, its accept fail)
  if (!state.firm || ["SECURITY_LOCK", "DELETED", "ABANDONED", "PROVISIONING"].includes(String(state.firm.status))) return { code: 2, words: `Refused: ${a.firm} is ${String(state.firm?.status ?? "missing").toLowerCase()}, so its staff cannot sign in; nothing was written.` };
  if (!state.inviter || String(state.inviter.status) !== "ACTIVE") return { code: 2, words: `Refused: the inviter is not an active staff member of ${a.firm} (the smoke user must be on this firm); nothing changed.` };
  if (state.inviter.id === state.staff?.id) return { code: 2, words: "Refused: the leaver is the inviter itself (the smoke user is never the leaver); nothing changed." };
  if (state.staff) {
    const roles = state.staff.grants.map((g) => String(g.role));
    // break M1: exit 4 only for exactly the leaver's role, never a Case officer who also holds Admin or another role
    if (String(state.staff.status) === "ACTIVE" && roles.length === 1 && roles[0] === LEAVER_ROLE) return { code: 4, words: `${a.firm}: that email is already its active Case officer (made earlier); nothing changed.` };
    return { code: 2, words: `Refused: that email is on ${a.firm}'s staff, but not as an active Case officer with no other role (${String(state.staff.status).toLowerCase()}, ${roles.join(", ") || "no role"}; a walk that stopped leaves them deactivated: reactivate them in Team); nothing changed (the tech lead decides).` };
  }
  if (state.open > 0) return { code: 2, words: `Refused: ${a.firm} has an open invitation for that email (an earlier run whose accept failed); nothing changed. Tell the tech lead: revoke it in Team, or wait for it to expire.` };
  // The inviter as the guard would see them: their roles and the firm keys those roles hold (service.ts authenticateIn).
  // The invite route's own key (routes.ts: agent/staff:manage) is checked here, as the guard would, since this task calls
  // the service, not the route; the walk deactivates with the same key.
  const roles = state.inviter.grants.map((g) => String(g.role));
  const keys = [...new Set((await db.platformRolePermission.findMany({ where: { role: { in: roles as never[] } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)))].sort();
  if (!keys.includes(STAFF_MANAGE)) return { code: 2, words: `Refused: the inviter does not hold ${STAFF_MANAGE} on ${a.firm}, so it may neither invite nor deactivate anyone (the tech lead decides who manages there); nothing changed.` };
  if (a.dryRun) return { code: 0, words: `Dry run: ${a.firm} exists here and the inviter is its active staff member holding ${STAFF_MANAGE}; a real run would invite one Case officer as the inviter (the app's own role rules and seat check) and accept it in this task (no email). Nothing was written.` };
  const firmKey = a.firm;
  const actor: StaffContext = { staffId: state.inviter.id, firmId, firmKey, roles, keys, duties: [], authTime: Math.floor(Date.now() / 1000), via: "cognito" };
  const mail = fakeMail();   // in memory only: nothing is sent, stored or printed
  const identity = new PlatformIdentity(d.db, undefined as never, new PlatformClock(), mail);
  try { await identity.invite(actor, { email, roles: [LEAVER_ROLE], reason: "R15-C4: the staging walk's leaver (Sample)", displayName: "Sample Leaver" }); }
  catch (e) {
    const p = (e as { getResponse?: () => { detail?: unknown; code?: unknown } })?.getResponse?.();
    return { code: 2, words: `Refused: the invite was refused (${p ? String(p.code ?? p.detail) : e instanceof Error ? e.name : "error"}); nothing was written.` };
  }
  const token = /\/invitation#t=([A-Za-z0-9_-]{43})/.exec(mail.inbox(email).at(-1)?.text ?? "")?.[1];
  if (!token) return { code: 2, words: "Refused: the invitation was written, but its link could not be read in this task; nothing was accepted (tell the tech lead: revoke it in Team)." };
  const session = new PlatformSession(d.db as never, d.admin, mail, new PlatformClock(), undefined as never);
  try { await session.accept(token); }
  catch (e) { return { code: 2, words: `Refused: the invitation was written but its accept failed (${e instanceof Error ? e.name : "error"}); nothing else changed. A rerun is refused while that invitation is open: tell the tech lead (revoke it in Team, or wait for it to expire).` }; }
  return { code: 0, words: `${a.firm}: one Case officer was invited and accepted in this task (no email sent); set the password and the authenticator next (the workflow does).` };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = memberArgsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const config = platformConfig(), id = identityConfig(), db = new Db();
  try {
    const admin = id.identity === "cognito" ? new CognitoIdentityAdmin(id.cognito, { box: config.secretBox ? aesGcmSecretBox(config.secretBox) : null }) : new LocalIdentityAdmin(Date.now);
    const r = await memberInTask({ db, admin, identity: id }, args);
    (r.code === 0 || r.code === 4 ? console.log : console.error)(r.words); process.exitCode = r.code;
  } catch (e) {
    console.error(`staging-member failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
