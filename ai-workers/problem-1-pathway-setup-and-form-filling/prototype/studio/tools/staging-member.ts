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
// STAGING-PRODUCTION-READY (R1.1, 17 Dec): the job no longer runs --accept-in-task (its kind "leaver" is retired: the
// Case officer is now Film 1's own, attached below with --email); the invite path stays for a hand run only.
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
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { seatLimitOf, seatsUsed } from "../api/src/platform/entitlements/limits.ts";
import { lockFirm } from "../api/src/platform/identity/session/firm-lock.ts";
import { readSampleFirms, rolesOf } from "../api/src/platform/seed-sample-firms.ts";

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
  try { await identity.invite(actor, { email, roles: [LEAVER_ROLE], reason: "R15-C4: the staging walk's leaver (Sample)", displayName: "Case officer" }); }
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

// SE-4a (R1.80, R1.5; concept product/screens/SE-4/concept.md §3 (b), Lead approval 9f8ebb2a48): a sign-in for one staff
// member the Sample seed made (seed-sample-firms.ts), so the estate's people sign in on staging for real. An invitation
// cannot reach a seeded row (session/service.ts accept refuses an email already on the firm's staff), so this binds the
// staff pool's user to the row instead:
//   tsx --tsconfig api/tsconfig.json tools/staging-member.ts --attach-in-task --firm <Sample firm key> --actor <actor id> \
//     --expect-pool <pool id> [--dry-run]
// One task per person (staging-wall-user.sh WALL_KIND=estate runs it; the job reads only the exit code). Refused unless
// this process's own settings say test, cognito and --expect-pool (inTaskSettingsRefusal). It binds only when all hold:
// the firm is a Sample firm of samples/firms.json, not locked or closed; the actor is that firm's user in the file; the
// row is ACTIVE, has no identitySubject, and its email is still the file's own address (an example.com address). Then it
// calls the app's own admin.createUser (AdminCreateUser, message suppressed; idempotent) and, under the firm's lock,
// checks the row again, refuses a provider subject already bound to any staff row (platform_staff_firm(null, sub); the
// unique identity_subject stays the last guard), sets identitySubject and writes exactly one audit line as
// system:staging-estate. It adds no person, role, grant, invitation or seat, and sends no STAFF_JOINED (nobody joins).
// Exit codes, as the leaver's: 0 bound (dry: would bind), 2 refused, 3 no such firm or person here, 4 already bound
// (made earlier: nothing changed), 1 an error. Prints no email, token or code; prints the firm's seats used and limit
// (the concept's Question 2). Sample people only, staging only; the terms they meet at sign-in are Sample acceptances,
// "Unconfirmed: no counsel". US$0, never calls a model.
/** A Sample address: example.com or one of its own subdomains, anchored (review I-1: never notexample.com). */
export const SAMPLE_ADDRESS = /^[^@\s]+@(?:[a-z0-9-]+\.)*example\.com$/;
export const ESTATE_ACTOR = "system:staging-estate";
export const ESTATE_BOUND = "platform.staff.sign_in_bound";
const CLOSED = ["SECURITY_LOCK", "DELETED", "ABANDONED", "PROVISIONING"];
// STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec; P-1045): staging's people are Film 1's own people (the
// Film 1 copy's firm file, samples/firms.json), each signing in on a plus-alias of the address the staging Owner's
// secret already uses (read by the job inside the workflow run, never written in git). tools/staging-wall-user.sh
// WALL_KIND=people runs --attach-in-task --email <alias> for each; tests/check_staging_people_names.ts holds the list.
/** The six role suffixes (D1: "My address + role"); content staff are tools/staging-content-staff.ts's. */
export const ALIAS_SUFFIXES = Object.freeze(["owner", "caseofficer", "firm2", "author", "reviewer", "approver"] as const);
/** Staging's firm people: the suffix, the Film 1 person (firm and actor of samples/firms.json) and the field of
 *  xr/staging/SMOKE_STAFF_TOTP the job writes ("" = the top level, the smoke user's own keys): the same keys as before. */
export const STAGING_PEOPLE = Object.freeze([
  { suffix: "owner", firm: "sample-firm", actor: "user-R", field: "" },
  { suffix: "caseofficer", firm: "sample-firm", actor: "user-O", field: "leaver" },
  { suffix: "firm2", firm: "sample-solo", actor: "user-S", field: "wall" },
] as const);
/** <local>+<suffix>@<domain> from the base address (an existing +tag replaced, never stacked; lower case). Throws on
 *  anything but one plain address, on a Sample example.com base and on a suffix not in ALIAS_SUFFIXES. */
export function aliasOf(base: string, suffix: string): string {
  if (!(ALIAS_SUFFIXES as readonly string[]).includes(suffix)) throw new Error("not a staging role suffix");
  const m = /^([A-Za-z0-9._%-]{1,64})(?:\+[A-Za-z0-9._%-]*)?@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)$/.exec(base.trim());
  if (!m || /[\s,]/.test(base.trim())) throw new Error("the base is not one plain email address");
  const domain = m[2].toLowerCase();
  if (/(^|\.)example\.com$/.test(domain)) throw new Error("the base is a Sample example.com address");
  return `${m[1].toLowerCase()}+${suffix}@${domain}`;
}
/** A plus-alias of a real address with one of the six suffixes (the shape --email takes). */
export const isStagingAlias = (e: string) => { const m = /^([^+@\s]+)\+([a-z0-9]+)@([^@\s]+)$/.exec(e); if (!m) return false; try { return aliasOf(`${m[1]}@${m[3]}`, m[2]) === e; } catch { return false; } };

export type AttachArgs = { firm: string; actor: string; expectPool: string; dryRun: boolean; email?: string };
export function attachArgsOf(argv: string[]): AttachArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--attach-in-task", "--firm", "--actor", "--expect-pool", "--dry-run", "--email"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), actor = value("--actor"), expectPool = value("--expect-pool"), email = value("--email");
  const name = /^[A-Za-z0-9_-]{1,40}$/;   // fresh review F-4: --firm is echoed in a refusal, so it is a key, never an address
  if (!argv.includes("--attach-in-task") || unknown.length || !firm || !name.test(firm) || !actor || !name.test(actor) || !expectPool || (argv.includes("--email") && !email))
    return "usage: staging-member.ts --attach-in-task --firm <Sample firm key> --actor <actor id> --expect-pool <pool id> [--email <staging plus-alias>] [--dry-run]";
  if (email !== undefined && !isStagingAlias(email.toLowerCase())) return "Refused: --email must be a plus-alias of a real address with one of the six staging role suffixes.";
  return { firm, actor, expectPool, dryRun: argv.includes("--dry-run"), ...(email !== undefined ? { email: email.toLowerCase() } : {}) };
}
/** The seed's own address for a Sample user (seed-sample-firms.ts emailOf, the same rule; the test compares them). */
export const seedEmailOf = (u: { id: string; email?: string }, firmKey: string) => (u.email ?? `${u.id}@${firmKey}.example.com`).toLowerCase();

export async function attachInTask(d: MemberDeps, a: AttachArgs, firms = readSampleFirms()): Promise<MemberResult> {
  const settings = inTaskSettingsRefusal(d.identity, a.expectPool);
  if (settings) return { code: 2, words: settings.replaceAll("--accept-in-task", "--attach-in-task") };   // review N-1: the flag this run took
  const file = firms.find((f) => f.key === a.firm);
  if (!file) return { code: 2, words: `Refused: ${a.firm} is not a Sample firm of samples/firms.json; nothing changed.` };
  const user = file.users.find((u) => u.id === a.actor);
  if (!user) return { code: 2, words: `Refused: ${a.actor} is not a user of ${a.firm} in samples/firms.json; nothing changed.` };
  const email = seedEmailOf(user, a.firm), roles = rolesOf(user as never).map(String).sort();
  // R1.1: with --email the row's sign-in is made on that alias and the row's email moves to it (one audit line)
  const signIn = a.email ?? email, moves = a.email !== undefined;
  if (moves && !isStagingAlias(signIn)) return { code: 2, words: "Refused: --email is not a staging plus-alias; nothing changed." };
  if (!SAMPLE_ADDRESS.test(email)) return { code: 2, words: `Refused: ${a.actor}'s address in the file is not a Sample example.com address; nothing changed.` };
  const firmId = (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  if (!firmId) return { code: 3, words: `${a.firm} is not here; ${a.actor} is missing on this server (the seed carrier adds it, never a hand insert).` };
  const db = d.db as unknown as PrismaClient;
  const read = () => withFirm(firmId, () => db.$transaction(async (tx) => ({
    firm: await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } }),
    staff: await tx.platformStaff.findFirst({ where: firmScope(firmId, { actorId: a.actor }), select: { id: true, status: true, email: true, identitySubject: true, grants: { where: { endedAt: null }, select: { role: true } } } }),
    seats: await seatsUsed(tx as never, firmId),
    limit: (await seatLimitOf(tx as never, firmId)).limit,
  })));
  const s = await read();
  const seats = `seats ${s.seats} of ${s.limit ?? "no limit"}`;
  const head = `${a.actor} (${roles.join(" + ") || "no role"}) on ${a.firm}, ${seats}`;
  if (!s.firm || CLOSED.includes(String(s.firm.status))) return { code: 2, words: `Refused: ${a.firm} is ${String(s.firm?.status ?? "missing").toLowerCase()}, so its staff cannot sign in; nothing changed.` };
  if (!s.staff) return { code: 3, words: `${head}: missing on this server (the seed carrier adds it, never a hand insert); nothing changed.` };
  const have = s.staff.grants.map((g) => String(g.role)).sort();
  if (String(s.staff.status) !== "ACTIVE") return { code: 2, words: `Refused: ${head}: the row is ${String(s.staff.status).toLowerCase()}; nothing changed.` };
  const rowEmail = s.staff.email.toLowerCase();
  if (rowEmail !== email && !(moves && rowEmail === signIn)) return { code: 2, words: `Refused: ${head}: the row's email is no longer the file's Sample address${moves ? " or the alias given" : ""} (a person changed it); nothing changed.` };
  if (moves && rowEmail === signIn && !s.staff.identitySubject) return { code: 2, words: `Refused: ${head}: the row is on the alias but has no sign-in (a person changed it); nothing changed.` };
  // break M1: the live roles must be the file's (BR-3), so the job's line never names roles the person does not hold
  if (have.join("+") !== roles.join("+")) return { code: 2, words: `Refused: ${head}: the row now holds ${have.join(" + ") || "no role"}, not the file's roles (a person changed them); nothing changed.` };
  if (s.staff.identitySubject && moves && rowEmail !== signIn) return { code: 2, words: `Refused: ${head}: it signs in already on its Sample address, not the alias (the tech lead decides); nothing changed.` };
  if (s.staff.identitySubject) return { code: 4, words: `${head}: signs in already (bound earlier); nothing changed.` };
  if (a.dryRun) return { code: 0, words: `Dry run: ${head}, holding ${have.join(" + ") || "no role"}: a real run would give it a staff-pool sign-in (message suppressed)${moves ? " on the alias given, move its email to that alias" : ""} and bind it; nothing was written.` };
  const { subject } = await d.admin.createUser(signIn);   // idempotent; a Cognito user with no binding opens nothing (the guard finds staff by subject)
  return withFirm(firmId, () => db.$transaction(async (tx) => {
    await lockFirm(tx, firmId);
    const firm = await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } });
    if (!firm || CLOSED.includes(String(firm.status))) return { code: 2 as const, words: `Refused: ${a.firm} was locked or closed meanwhile; nothing was bound.` };
    const row = await tx.platformStaff.findFirst({ where: firmScope(firmId, { actorId: a.actor }), select: { id: true, status: true, email: true, identitySubject: true, grants: { where: { endedAt: null }, select: { role: true } } } });
    if (!row || String(row.status) !== "ACTIVE" || row.email.toLowerCase() !== email || row.grants.map((g) => String(g.role)).sort().join("+") !== roles.join("+")) return { code: 2 as const, words: `Refused: ${head}: the row changed meanwhile; nothing was bound.` };
    if (row.identitySubject) return { code: 4 as const, words: `${head}: bound meanwhile by another run; nothing changed.` };
    const taken = (await tx.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(null, ${subject}) as f`)[0]?.f ?? null;
    if (taken) return { code: 2 as const, words: `Refused: ${head}: that sign-in already belongs to another staff member; nothing was bound.` };
    if (moves && (await tx.platformStaff.findFirst({ where: firmScope(firmId, { email: signIn }), select: { id: true } }))) return { code: 2 as const, words: `Refused: ${head}: another staff member of ${a.firm} already has that alias; nothing was bound.` };
    await tx.platformStaff.update({ where: { id: row.id }, data: { identitySubject: subject, ...(moves ? { email: signIn } : {}) } });
    await auditEvent.record(tx, { firmId, actor: ESTATE_ACTOR, action: ESTATE_BOUND, entity: "platform_staff", entityKey: row.id,
      summary: moves ? "a seeded Sample staff member was given a staff-pool sign-in on a staging plus-alias (SE-4, R1.1)" : "a seeded Sample staff member was given a staff-pool sign-in on staging (SE-4)", detail: { staffId: row.id, actorId: a.actor },
      before: { signIn: false, ...(moves ? { email: "the file's Sample address" } : {}) }, after: { signIn: true, ...(moves ? { email: "a staging plus-alias" } : {}) } });
    return { code: 0 as const, words: `${head}: a staff-pool sign-in was made (message suppressed)${moves ? " on the alias, the row's email moved to it," : ""} and bound; set the password and the authenticator next (the job does).` };
  }));
}

// STAGING-PRODUCTION-READY (R1.1): the person a Film 1 person replaces (the old smoke user, the old leaver) is deactivated
// once the new one signs in, through the app's own deactivation (PlatformIdentity.deactivate: its Owner rules, the
// only-Owner guard, the session revocation, the audit line and the event), as the new Film 1 Owner:
//   tsx --tsconfig api/tsconfig.json tools/staging-member.ts --retire-in-task --firm <Sample firm key> --staff <old id> \
//     --by <new Owner's staff id> --expect-pool <pool id> [--dry-run]
// Refused (exit 2, nothing changed) unless the settings guard passes, the firm is a Sample firm of the file, --by is an
// active Film 1 person of that firm (a seeded row, actor id set) holding agent/staff:manage and signing in, and --staff is
// another, active staff member that is NOT a person the seed made (the reset owns those). Exit 3: the firm or a staff
// member is not here; 4: already deactivated (nothing changed); 0 deactivated (dry: would). Prints no email.
export type RetireArgs = { firm: string; staff: string; by: string; expectPool: string; dryRun: boolean };
export function retireArgsOf(argv: string[]): RetireArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--retire-in-task", "--firm", "--staff", "--by", "--expect-pool", "--dry-run"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), staff = value("--staff"), by = value("--by"), expectPool = value("--expect-pool");
  if (!argv.includes("--retire-in-task") || unknown.length || !firm || !/^[a-z0-9-]{1,40}$/.test(firm) || !staff || !UUID.test(staff) || !by || !UUID.test(by) || !expectPool)
    return "usage: staging-member.ts --retire-in-task --firm <Sample firm key> --staff <staff id> --by <staff id> --expect-pool <pool id> [--dry-run]";
  return { firm, staff: staff.toLowerCase(), by: by.toLowerCase(), expectPool, dryRun: argv.includes("--dry-run") };
}
export const RETIRE_REASON = "Replaced on staging by a Film 1 person (STAGING-PRODUCTION-READY)";
export async function retireInTask(d: MemberDeps, a: RetireArgs, firms = readSampleFirms()): Promise<MemberResult> {
  const settings = inTaskSettingsRefusal(d.identity, a.expectPool);
  if (settings) return { code: 2, words: settings.replaceAll("--accept-in-task", "--retire-in-task") };
  if (!firms.some((f) => f.key === a.firm)) return { code: 2, words: `Refused: ${a.firm} is not a Sample firm of samples/firms.json; nothing changed.` };
  if (a.staff === a.by) return { code: 2, words: "Refused: a person never retires themself; nothing changed." };
  const firmId = (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  if (!firmId) return { code: 3, words: `${a.firm} is not here; nothing changed.` };
  const db = d.db as unknown as PrismaClient;
  const pick = { id: true, status: true, actorId: true, identitySubject: true, grants: { where: { endedAt: null }, select: { role: true } } } as const;
  const s = await withFirm(firmId, () => db.$transaction(async (tx) => ({
    by: await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: a.by }), select: pick }),
    old: await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: a.staff }), select: pick }),
  })));
  if (!s.by || !s.old) return { code: 3, words: `${a.firm}: ${!s.by ? "the new Owner" : "the person to retire"} is not on its staff here; nothing changed.` };
  if (String(s.by.status) !== "ACTIVE" || !s.by.actorId || !s.by.identitySubject) return { code: 2, words: `Refused: --by is not an active Film 1 person of ${a.firm} who signs in; nothing changed.` };
  if (s.old.actorId) return { code: 2, words: `Refused: the person to retire is ${s.old.actorId}, a person the Sample seed made (the reset owns them); nothing changed.` };
  if (String(s.old.status) === "DEACTIVATED") return { code: 4, words: `${a.firm}: the person replaced is already deactivated; nothing changed.` };
  const roles = s.by.grants.map((g) => String(g.role));
  const keys = [...new Set((await db.platformRolePermission.findMany({ where: { role: { in: roles as never[] } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)))].sort();
  if (!keys.includes(STAFF_MANAGE)) return { code: 2, words: `Refused: --by does not hold ${STAFF_MANAGE} on ${a.firm}; nothing changed.` };
  const oldRoles = s.old.grants.map((g) => String(g.role)).sort().join(" + ") || "no role";
  if (a.dryRun) return { code: 0, words: `Dry run: ${a.firm}: the person replaced (${oldRoles}) is active; a real run would deactivate them as the Film 1 Owner (their sessions end; one audit line). Nothing was written.` };
  const actor: StaffContext = { staffId: s.by.id, firmId, firmKey: a.firm, roles, keys, duties: [], authTime: Math.floor(Date.now() / 1000), via: "cognito" };
  const identity = new PlatformIdentity(d.db, undefined as never, new PlatformClock(), fakeMail());
  try { await identity.deactivate(actor, s.old.id, { reason: RETIRE_REASON }); }
  catch (e) {
    const p = (e as { getResponse?: () => { detail?: unknown; code?: unknown } })?.getResponse?.();
    return { code: 2, words: `Refused: the deactivation was refused (${p ? String(p.code ?? p.detail) : e instanceof Error ? e.name : "error"}); nothing changed.` };
  }
  return { code: 0, words: `${a.firm}: the person replaced (${oldRoles}) was deactivated as the Film 1 Owner; their sessions ended (one audit line).` };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), attach = argv.includes("--attach-in-task"), retire = argv.includes("--retire-in-task");
  const args = retire ? retireArgsOf(argv) : attach ? attachArgsOf(argv) : memberArgsOf(argv);
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const config = platformConfig(), id = identityConfig(), db = new Db();
  try {
    const admin = id.identity === "cognito" ? new CognitoIdentityAdmin(id.cognito, { box: config.secretBox ? aesGcmSecretBox(config.secretBox) : null }) : new LocalIdentityAdmin(Date.now);
    const r = retire ? await retireInTask({ db, admin, identity: id }, args as RetireArgs) : attach ? await attachInTask({ db, admin, identity: id }, args as AttachArgs) : await memberInTask({ db, admin, identity: id }, args as MemberArgs);
    (r.code === 0 || r.code === 4 ? console.log : console.error)(r.words); process.exitCode = r.code;
  } catch (e) {
    console.error(`staging-member failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
