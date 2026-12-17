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
export type AttachArgs = { firm: string; actor: string; expectPool: string; dryRun: boolean };
export function attachArgsOf(argv: string[]): AttachArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--attach-in-task", "--firm", "--actor", "--expect-pool", "--dry-run"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), actor = value("--actor"), expectPool = value("--expect-pool");
  const name = /^[A-Za-z0-9_-]{1,40}$/;   // fresh review F-4: --firm is echoed in a refusal, so it is a key, never an address
  if (!argv.includes("--attach-in-task") || unknown.length || !firm || !name.test(firm) || !actor || !name.test(actor) || !expectPool)
    return "usage: staging-member.ts --attach-in-task --firm <Sample firm key> --actor <actor id> --expect-pool <pool id> [--dry-run]";
  return { firm, actor, expectPool, dryRun: argv.includes("--dry-run") };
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
  if (s.staff.email.toLowerCase() !== email) return { code: 2, words: `Refused: ${head}: the row's email is no longer the file's Sample address (a person changed it); nothing changed.` };
  // break M1: the live roles must be the file's (BR-3), so the job's line never names roles the person does not hold
  if (have.join("+") !== roles.join("+")) return { code: 2, words: `Refused: ${head}: the row now holds ${have.join(" + ") || "no role"}, not the file's roles (a person changed them); nothing changed.` };
  if (s.staff.identitySubject) return { code: 4, words: `${head}: signs in already (bound earlier); nothing changed.` };
  if (a.dryRun) return { code: 0, words: `Dry run: ${head}, holding ${have.join(" + ") || "no role"}: a real run would give it a staff-pool sign-in (message suppressed) and bind it; nothing was written.` };
  const { subject } = await d.admin.createUser(email);   // idempotent; a Cognito user with no binding opens nothing (the guard finds staff by subject)
  return withFirm(firmId, () => db.$transaction(async (tx) => {
    await lockFirm(tx, firmId);
    const firm = await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } });
    if (!firm || CLOSED.includes(String(firm.status))) return { code: 2 as const, words: `Refused: ${a.firm} was locked or closed meanwhile; nothing was bound.` };
    const row = await tx.platformStaff.findFirst({ where: firmScope(firmId, { actorId: a.actor }), select: { id: true, status: true, email: true, identitySubject: true, grants: { where: { endedAt: null }, select: { role: true } } } });
    if (!row || String(row.status) !== "ACTIVE" || row.email.toLowerCase() !== email || row.grants.map((g) => String(g.role)).sort().join("+") !== roles.join("+")) return { code: 2 as const, words: `Refused: ${head}: the row changed meanwhile; nothing was bound.` };
    if (row.identitySubject) return { code: 4 as const, words: `${head}: bound meanwhile by another run; nothing changed.` };
    const taken = (await tx.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(null, ${subject}) as f`)[0]?.f ?? null;
    if (taken) return { code: 2 as const, words: `Refused: ${head}: that sign-in already belongs to another staff member; nothing was bound.` };
    await tx.platformStaff.update({ where: { id: row.id }, data: { identitySubject: subject } });
    await auditEvent.record(tx, { firmId, actor: ESTATE_ACTOR, action: ESTATE_BOUND, entity: "platform_staff", entityKey: row.id,
      summary: "a seeded Sample staff member was given a staff-pool sign-in on staging (SE-4)", detail: { staffId: row.id, actorId: a.actor },
      before: { signIn: false }, after: { signIn: true } });
    return { code: 0 as const, words: `${head}: a staff-pool sign-in was made (message suppressed) and bound; set the password and the authenticator next (the job does).` };
  }));
}

// STAGING-OWNER-NAME (R1.80; Lead 7, 17 Dec, after FILM-STAGING-SIGNIN's hand run: the film's Home said "Smoke staff",
// the film copy's Owner is the Sample Owner of samples/firms.json): the staging smoke user's display name becomes a
// Sample person's name from the file. Only the name: the email, the sign-in, the roles and the secret stay.
//   tsx --tsconfig api/tsconfig.json tools/staging-member.ts --rename-in-task --firm <Sample firm key> --staff <staff id> \
//     --like <actor id> --expect-pool <pool id> [--dry-run]
// One task (staging-wall-user.sh WALL_KIND=owner-name runs it; --staff is the smoke user's own id, read by the job from
// GET /api/platform/me after signing in as it, so no email reaches a command line). Refused unless this process's own
// settings say test, cognito and --expect-pool (inTaskSettingsRefusal). It renames only when all hold: the firm is a
// Sample firm of the file, not locked or closed; --like is that firm's user in the file, with a name; the staff row is
// on that firm, ACTIVE, signs in (has an identitySubject) and is not itself a person the seed made (the reset owns
// their names: demo-reset.ts). Under the firm's lock it checks the row again, sets displayName and writes exactly one
// audit line (platform.staff.renamed, actor system:staging-owner-name, before and after). It adds no person, role,
// grant or seat. Exit codes: 0 renamed (dry: would rename), 2 refused, 3 no such firm or staff member here, 4 already
// that name (nothing changed), 1 an error. Prints no email, token or code. Sample people only, staging only. US$0.
export const RENAME_ACTOR = "system:staging-owner-name";
export const RENAMED = "platform.staff.renamed";
export type RenameArgs = { firm: string; staff: string; like: string; expectPool: string; dryRun: boolean };
export function renameArgsOf(argv: string[]): RenameArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--rename-in-task", "--firm", "--staff", "--like", "--expect-pool", "--dry-run"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), staff = value("--staff"), like = value("--like"), expectPool = value("--expect-pool");
  const name = /^[A-Za-z0-9_-]{1,40}$/;
  if (!argv.includes("--rename-in-task") || unknown.length || !firm || !name.test(firm) || !staff || !UUID.test(staff) || !like || !name.test(like) || !expectPool)
    return "usage: staging-member.ts --rename-in-task --firm <Sample firm key> --staff <staff id> --like <actor id> --expect-pool <pool id> [--dry-run]";
  return { firm, staff: staff.toLowerCase(), like, expectPool, dryRun: argv.includes("--dry-run") };
}

export async function renameInTask(d: Pick<MemberDeps, "db" | "identity">, a: RenameArgs, firms = readSampleFirms()): Promise<MemberResult> {
  const settings = inTaskSettingsRefusal(d.identity, a.expectPool);
  if (settings) return { code: 2, words: settings.replaceAll("--accept-in-task", "--rename-in-task") };
  const file = firms.find((f) => f.key === a.firm);
  if (!file) return { code: 2, words: `Refused: ${a.firm} is not a Sample firm of samples/firms.json; nothing changed.` };
  const name = String((file.users.find((u) => u.id === a.like) as { name?: unknown } | undefined)?.name ?? "").trim();
  if (!name) return { code: 2, words: `Refused: ${a.like} is not a user of ${a.firm} with a name in samples/firms.json; nothing changed.` };
  const seeded = new Set(file.users.map((u) => u.id));
  const firmId = (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  if (!firmId) return { code: 3, words: `${a.firm} is not here; nothing changed.` };
  const db = d.db as unknown as PrismaClient;
  const select = { id: true, status: true, displayName: true, actorId: true, identitySubject: true } as const;
  /** Why this row is not renamed, or null. */
  const refusal = (firm: { status: unknown } | null, row: { status: unknown; actorId: string | null; identitySubject: string | null } | null): MemberResult | null => {
    if (!firm || CLOSED.includes(String(firm.status))) return { code: 2, words: `Refused: ${a.firm} is ${String(firm?.status ?? "missing").toLowerCase()}, so its staff cannot sign in; nothing changed.` };
    if (!row) return { code: 3, words: `That staff member is not on ${a.firm} here; nothing changed.` };
    if (String(row.status) !== "ACTIVE") return { code: 2, words: `Refused: that staff member of ${a.firm} is ${String(row.status).toLowerCase()}; nothing changed.` };
    if (row.actorId && seeded.has(row.actorId)) return { code: 2, words: `Refused: that staff member is ${row.actorId}, a person the Sample seed made (the reset owns their names); nothing changed.` };
    if (!row.identitySubject) return { code: 2, words: `Refused: that staff member of ${a.firm} has no sign-in (never the smoke user); nothing changed.` };
    return null;
  };
  const s = await withFirm(firmId, () => db.$transaction(async (tx) => ({
    firm: await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } }),
    row: await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: a.staff }), select }),
  })));
  const no = refusal(s.firm, s.row);
  if (no) return no;
  if (s.row!.displayName === name) return { code: 4, words: `${a.firm}: that staff member is already named as ${a.like} is in samples/firms.json; nothing changed.` };
  if (a.dryRun) return { code: 0, words: `Dry run: ${a.firm}: that staff member is active and signs in; a real run would give it ${a.like}'s name from samples/firms.json (one audit line; the email, sign-in and roles stay). Nothing was written.` };
  return withFirm(firmId, () => db.$transaction(async (tx) => {
    await lockFirm(tx, firmId);
    const row = await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: a.staff }), select });
    const again = refusal(await tx.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } }), row);
    if (again) return again;
    if (row!.displayName === name) return { code: 4 as const, words: `${a.firm}: renamed meanwhile by another run; nothing changed.` };
    await tx.platformStaff.update({ where: { id: row!.id }, data: { displayName: name } });
    await auditEvent.record(tx, { firmId, actor: RENAME_ACTOR, action: RENAMED, entity: "platform_staff", entityKey: row!.id,
      summary: "the staging smoke user's display name was set to a Sample person's name from samples/firms.json (STAGING-OWNER-NAME)", detail: { staffId: row!.id, like: a.like },
      before: { displayName: row!.displayName }, after: { displayName: name } });
    return { code: 0 as const, words: `${a.firm}: that staff member now carries ${a.like}'s name from samples/firms.json (one audit line; the email, sign-in and roles are unchanged).` };
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), attach = argv.includes("--attach-in-task"), rename = argv.includes("--rename-in-task");
  const args = rename ? renameArgsOf(argv) : attach ? attachArgsOf(argv) : memberArgsOf(argv);
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const config = platformConfig(), id = identityConfig(), db = new Db();
  try {
    const admin = id.identity === "cognito" ? new CognitoIdentityAdmin(id.cognito, { box: config.secretBox ? aesGcmSecretBox(config.secretBox) : null }) : new LocalIdentityAdmin(Date.now);
    const r = rename ? await renameInTask({ db, identity: id }, args as RenameArgs) : attach ? await attachInTask({ db, admin, identity: id }, args as AttachArgs) : await memberInTask({ db, admin, identity: id }, args as MemberArgs);
    (r.code === 0 || r.code === 4 ? console.log : console.error)(r.words); process.exitCode = r.code;
  } catch (e) {
    console.error(`staging-member failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
