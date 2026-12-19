// PF-4bs part 4 (concept r3 §5): staging's first Owner, one Owner invitation mailed with an absolute link. Run once by the
// founder as the service's own image (`aws ecs run-task` with a command override), with the service's own settings
// (DATABASE_URL, PLATFORM_ENVIRONMENT, PLATFORM_IDENTITY / Cognito pool, PLATFORM_SECRET_BOX_KEYS, STUDIO_PUBLIC_URL):
//   tsx --tsconfig api/tsconfig.json tools/first-owner.ts --firm <firm key> --email <address> [--name "<name>"]
//   tsx --tsconfig api/tsconfig.json tools/first-owner.ts --firm <firm key> --email <address> --resend
// On the deployed image (compiled, no tsx; DD-3): the same arguments to `node tools/first-owner.js`, e.g.
//   node tools/first-owner.js --firm <firm key> --email <address> [--name "<name>"] [--resend]
// Refused in production, once any staff member of the firm has signed in, and by the seat check (api/src/platform/identity/
// session/first-owner.ts holds the rules; the accept checks them again). --resend: a new invitation while it is still open,
// else a new set-password link for the Owner who accepted it and has not set a password yet.
// The email goes through the app's one send path (MailPort over MessagePort: the consent gate, the outbox, the daily cap);
// this one-off task runs no job worker, so the running service's outbox sweep sends it (within about three minutes,
// messages.ts SWEEP_AFTER_MS). Prints no token, code, link or address. Exit 0 sent, 2 refused, 1 an error.
// STAGING-SEED part 2 (Lead 6 on #6466, (a)): staging's wall user, made with no email and no hand step:
//   tsx --tsconfig api/tsconfig.json tools/first-owner.ts --accept-in-task --firm <firm key> --email <address> --expect-pool <pool id> [--name "<name>"] [--dry-run]
// run as a one-off task from the service's own image and settings (.github/workflows/staging-wall-user.yml). It runs
// the app's own firstOwner() with an in-memory mailer (nothing is sent, stored or printed), then the app's own accept
// (PlatformSession.accept) in the same process, so the invitation's plain token never leaves memory. Refused unless this
// process's own settings say PLATFORM_ENVIRONMENT=test, PLATFORM_IDENTITY=cognito and PLATFORM_COGNITO_USER_POOL_ID =
// --expect-pool (the workflow reads the staging stack's staff pool from the stack, not from this task); the three
// first-owner refusals stay (production, a staff member of the firm has signed in: so never the smoke user's firm, no
// seat). --dry-run writes nothing and says what it would do. Exit codes: 0 made (or, dry, would make); 2 refused;
// 3 no firm has that key; 4 that email is already on the firm's staff (made earlier: nothing changed); 5 (dry run only)
// the Sample firm sample-demo is not here and a real run would add it first (STAGING-DEMO-FIRM); 1 an error.
// STAGING-DEMO-FIRM (R1.5; #6625 makes sample-demo the wall job's default firm): when --firm is the Sample firm
// sample-demo and it is not here, a real run first adds it through seedDemoFirm itself (internal plan, no staff, no
// cases; idempotent; never a hand SQL insert) and then goes on, so one real dispatch of staging-wall-user goes all the
// way; the dry run writes nothing and says so with its own exit code, 5 (so the job's script never says the firm is there). Staging never ran seedDemoFirm (only the start-up seed under
// PLATFORM_SAMPLE_SEED=on calls it, which service-checks.ts refuses on AWS). Refused in production (demoFirmStep).
import { pathToFileURL } from "node:url";
import { Db } from "../api/src/core.ts";
import { platformConfig } from "../api/src/platform/config/settings.ts";
import { boundFiles } from "../api/src/platform/files/choose.ts";
import { gatedFiles } from "../api/src/platform/files/scan/gate.ts";
import { identityConfig } from "../api/src/platform/identity/port.ts";
import { FIRST_OWNER, firstOwner, firstOwnerRefusal, FIRST_OWNER_REFUSED, type FirstOwnerArgs, type FirstOwnerDeps } from "../api/src/platform/identity/session/first-owner.ts";
import { PlatformSession } from "../api/src/platform/identity/session/service.ts";
import { PlatformClock, type IdentityConfig } from "../api/src/platform/identity/port.ts";
import { withFirm, firmScope } from "../api/src/platform/firm-scope.ts";
import { DEMO_FIRM_KEY, seedDemoFirm } from "../api/src/platform/seed-sample-firms.ts";
import type { PrismaClient } from "@prisma/client";
import { emailOf } from "../api/src/platform/identity/service.ts";
import { fakeMail } from "../ports/mail.ts";
import { CognitoIdentityAdmin, LocalIdentityAdmin, type IdentityAdminPort } from "../api/src/platform/identity/session/provider.ts";
import { UnsubscribeTokens } from "../api/src/platform/messages/channels/email/unsubscribe.ts";
import { consentStore } from "../api/src/platform/messages/consent/index.ts";
import { appChannels, emailAdapter } from "../api/src/platform/messages/send/channels.ts";
import { MessagesMail } from "../api/src/platform/messages/send/mail.ts";
import { Messages } from "../api/src/platform/messages/send/messages.ts";
import { currentAlerts } from "../api/src/platform/observability/alerts.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import type { JobPort } from "../ports/jobs.ts";

/** The arguments, or the usage words. */
export function argsOf(argv: string[]): FirstOwnerArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined; };
  const known = new Set(["--firm", "--email", "--name", "--resend"]), unknown = argv.filter((a) => a.startsWith("--") && !known.has(a));
  const firm = value("--firm"), email = value("--email");
  if (unknown.length || !firm || !email) return "usage: first-owner.ts --firm <firm key> --email <address> [--name \"<name>\"] [--resend]";
  return { firm, email, name: value("--name") ?? null, resend: argv.includes("--resend") };
}

/** STAGING-SEED part 2: --accept-in-task's arguments, or the usage words (--resend is not offered here). */
export type InTaskArgs = { firm: string; email: string; name: string | null; expectPool: string; dryRun: boolean };
export function inTaskArgsOf(argv: string[]): InTaskArgs | string {
  // Break B9: any argument starting with "-" that is not a known flag is refused (a "-dry-run" never becomes a real run)
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--accept-in-task", "--firm", "--email", "--name", "--expect-pool", "--dry-run"]), unknown = argv.filter((a) => a.startsWith("-") && !known.has(a));
  const firm = value("--firm"), email = value("--email"), expectPool = value("--expect-pool");
  if (!argv.includes("--accept-in-task") || unknown.length || !firm || !email || !expectPool) return "usage: first-owner.ts --accept-in-task --firm <firm key> --email <address> --expect-pool <pool id> [--name \"<name>\"] [--dry-run]";
  return { firm, email, name: value("--name") ?? null, expectPool, dryRun: argv.includes("--dry-run") };
}

/** Why this process may not make a wall user, from its own settings (never from a flag alone), else null. */
export function inTaskSettingsRefusal(id: Pick<IdentityConfig, "identity" | "environment" | "cognito">, expectPool: string): string | null {
  if (id.environment !== "test") return `Refused: --accept-in-task runs only where PLATFORM_ENVIRONMENT is test (staging); here it is ${id.environment}.`;
  if (id.identity !== "cognito") return "Refused: --accept-in-task needs PLATFORM_IDENTITY=cognito (staging's staff pool).";
  if (!id.cognito.userPoolId || id.cognito.userPoolId !== expectPool) return "Refused: this task's staff pool (PLATFORM_COGNITO_USER_POOL_ID) is not the staging stack's staff pool given as --expect-pool.";
  return null;
}

/** STAGING-DEMO-FIRM: adds the Sample firm sample-demo through seedDemoFirm (once; a second call adds nothing). Refused,
 *  writing nothing, where the environment is production. No other firm's row, seat, plan or invitation is touched. */
export async function demoFirmStep(db: PrismaClient, environment: string): Promise<{ refused: string } | { added: boolean }> {
  if (environment === "production") return { refused: `Refused: the Sample firm ${DEMO_FIRM_KEY} is never added in production.` };
  return seedDemoFirm(db);
}

export type InTaskResult = { code: 0 | 2 | 3 | 4 | 5; words: string };
/** The first-owner invitation made and accepted in this process (or, dry, what would happen). The plain token is read
 *  from the in-memory mailer and handed to accept; it is never returned, logged or printed. */
export async function acceptInTask(d: Omit<FirstOwnerDeps, "mail" | "environment"> & { identity: Pick<IdentityConfig, "identity" | "environment" | "cognito"> }, a: InTaskArgs): Promise<InTaskResult> {
  const settings = inTaskSettingsRefusal(d.identity, a.expectPool);
  if (settings) return { code: 2, words: settings };
  let email: string;
  try { email = emailOf(a.email); } catch { return { code: 2, words: "Refused: that is not an email address." }; }
  const firmOf = async () => (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  let firmId = await firmOf(), demoAdded = false;
  if (!firmId && a.firm === DEMO_FIRM_KEY) {
    if (a.dryRun) return { code: 5, words: `Dry run: the Sample firm ${DEMO_FIRM_KEY} is not here yet; a real run first adds it through seedDemoFirm (internal plan, no staff), then writes one first-Owner invitation and accepts it in this task (no email). Nothing was written.` };
    const step = await demoFirmStep(d.db, d.identity.environment);
    if ("refused" in step) return { code: 2, words: step.refused };
    demoAdded = step.added; firmId = await firmOf();
  }
  if (!firmId) return { code: 3, words: `Refused: no firm has the key ${a.firm} here, so no wall user can be made (the tech lead decides how a second firm comes to staging).` };
  const state = await withFirm(firmId, () => d.db.$transaction(async (tx) => ({
    staff: await tx.platformStaff.findFirst({ where: firmScope(firmId, { email }), select: { id: true, status: true } }),
    owner: (await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_staff s join platform_role_grant r on r.staff_id = s.id and r.ended_at is null and r.role = 'OWNER' where s.firm_id = ${firmId}::uuid and s.email = ${email}`)[0]?.n ?? 0,
    open: (await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_invitation where firm_id = ${firmId}::uuid and email = ${email} and invited_by = ${FIRST_OWNER} and accepted_at is null and revoked_at is null and expires_at > now()`)[0]?.n ?? 0,
    why: await firstOwnerRefusal(tx, firmId, d.identity.environment, 1, d.now),
  })));
  // Break B5: exit 4 ("made earlier") only for an active Owner with that email; anyone else with it is the tech lead's
  if (state.staff && String(state.staff.status) === "ACTIVE" && state.owner > 0) return { code: 4, words: `${a.firm}: that email is already its active Owner (made earlier); nothing changed.` };
  if (state.staff) return { code: 2, words: `Refused: that email is on ${a.firm}'s staff but not as an active Owner; nothing changed (the tech lead decides).` };
  // Break B3/B4: an open invitation (an earlier run's failed accept, or the hand path) is said the same in the dry run and
  // the real one; this job never revokes it (--resend is not offered here)
  // (break R2-4, Copilot on #6561: only an open first-Owner invitation for this email, firstOwner()'s own predicate, so
  // --resend clears it; another invitation is the seat check's or firstOwner()'s own refusal)
  if (state.open > 0) return { code: 2, words: `Refused: ${a.firm} has an open first-Owner invitation for that email (an earlier run whose accept failed, or the hand path); nothing changed. Tell the tech lead: revoke it with first-owner.ts --resend, or wait for it to expire.` };
  if (state.why) return { code: 2, words: FIRST_OWNER_REFUSED[state.why] };
  if (a.dryRun) return { code: 0, words: `Dry run: ${a.firm} exists here and may take its first Owner; a real run would write one first-Owner invitation and accept it in this task (no email). Nothing was written.` };
  const mail = fakeMail();   // in memory only: nothing is sent, stored or printed
  const out = await firstOwner({ ...d, mail, environment: d.identity.environment }, { firm: a.firm, email, name: a.name });
  if (!out.ok) return { code: 2, words: out.words };
  const token = /\/invitation#t=([A-Za-z0-9_-]{43})/.exec(mail.inbox(email).at(-1)?.text ?? "")?.[1];
  if (!token) return { code: 2, words: "Refused: the invitation was written, but its link could not be read in this task; nothing was accepted (run again: the open invitation is revoked by --resend only, so tell the tech lead)." };
  // The app's own accept: one staff member, one provider user (its email suppressed), the invitation used. Only its db
  // and its identity admin are read on this path; the sign-in identity is not.
  const session = new PlatformSession(d.db as never, d.admin as IdentityAdminPort, mail, new PlatformClock(), undefined as never);
  // Review N2: an accept that fails leaves the invitation open, and a rerun is refused until it expires or is revoked
  // (--resend); say so, never a bare stack trace
  try { await session.accept(token); }
  catch (e) { return { code: 2, words: `Refused: the invitation was written but its accept failed (${e instanceof Error ? e.name : "error"}); nothing else changed. A rerun is refused while that invitation is open: tell the tech lead (revoke it with --resend, or wait for it to expire).` }; }
  return { code: 0, words: `${demoAdded ? `The Sample firm ${DEMO_FIRM_KEY} was added (seedDemoFirm). ` : ""}${a.firm}: its first Owner was invited and accepted in this task (no email sent); set the password and the authenticator next (the workflow does).` };
}

/** No job worker in this task: the outbox row is written and the service's sweep sends it. */
const noWorker: JobPort = {
  enqueue: async () => { throw new Error("no job worker in this one-off task"); },
  schedule: async () => { throw new Error("no job worker in this one-off task"); },
  cancel: async () => false, recurring: async () => {}, handle: async () => {},
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), inTask = argv.includes("--accept-in-task");
  const args = inTask ? inTaskArgsOf(argv) : argsOf(argv);
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const config = platformConfig(), id = identityConfig(), db = new Db();
  try {
    if (inTask) {
      const admin = id.identity === "cognito" ? new CognitoIdentityAdmin(id.cognito, { box: config.secretBox ? aesGcmSecretBox(config.secretBox) : null }) : new LocalIdentityAdmin(Date.now);
      const r = await acceptInTask({ db, admin, identity: id, env: process.env }, args as InTaskArgs);
      (r.code === 0 || r.code === 4 || r.code === 5 ? console.log : console.error)(r.words); process.exitCode = r.code;
    } else {
    const box = config.secretBox ? aesGcmSecretBox(config.secretBox) : null;
    const admin = id.identity === "local" ? new LocalIdentityAdmin(Date.now) : new CognitoIdentityAdmin(id.cognito, { box });
    const files = boundFiles(), publicBase = process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;
    const channels = appChannels(emailAdapter(config, { files, tokens: new UnsubscribeTokens(config.secretBox), publicBase }));
    const messages = new Messages({ db, consent: consentStore, files: gatedFiles(db, files), jobs: noWorker, alerts: currentAlerts, channels, log: () => {} });
    const mail = new MessagesMail({ db, messages, files: gatedFiles(db, files), log: () => {} });
    const out = await firstOwner({ db, mail, admin, environment: config.environment }, args as FirstOwnerArgs);
    if (!out.ok) { console.error(out.words); process.exitCode = 2; }
    else console.log(`${out.sent === "invitation" ? "One Owner invitation written" : "A new set-password link written"} and queued to email${out.held ? " (held: the firm's daily email limit; it goes tomorrow)" : ""}; the running service's outbox sweep sends it within about three minutes.`);
    }
  } catch (e) {
    const p = (e as { getResponse?: () => { detail?: unknown; code?: unknown } })?.getResponse?.();
    console.error(p ? `Refused: ${String(p.detail ?? p.code)}` : `first-owner failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
