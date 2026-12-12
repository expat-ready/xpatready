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
import { pathToFileURL } from "node:url";
import { Db } from "../api/src/core.ts";
import { platformConfig } from "../api/src/platform/config/settings.ts";
import { boundFiles } from "../api/src/platform/files/choose.ts";
import { gatedFiles } from "../api/src/platform/files/scan/gate.ts";
import { identityConfig } from "../api/src/platform/identity/port.ts";
import { firstOwner, type FirstOwnerArgs } from "../api/src/platform/identity/session/first-owner.ts";
import { CognitoIdentityAdmin, LocalIdentityAdmin } from "../api/src/platform/identity/session/provider.ts";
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

/** No job worker in this task: the outbox row is written and the service's sweep sends it. */
const noWorker: JobPort = {
  enqueue: async () => { throw new Error("no job worker in this one-off task"); },
  schedule: async () => { throw new Error("no job worker in this one-off task"); },
  cancel: async () => false, recurring: async () => {}, handle: async () => {},
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = argsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const config = platformConfig(), id = identityConfig(), db = new Db();
  try {
    const box = config.secretBox ? aesGcmSecretBox(config.secretBox) : null;
    const admin = id.identity === "local" ? new LocalIdentityAdmin(Date.now) : new CognitoIdentityAdmin(id.cognito, { box });
    const files = boundFiles(), publicBase = process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;
    const channels = appChannels(emailAdapter(config, { files, tokens: new UnsubscribeTokens(config.secretBox), publicBase }));
    const messages = new Messages({ db, consent: consentStore, files: gatedFiles(db, files), jobs: noWorker, alerts: currentAlerts, channels, log: () => {} });
    const mail = new MessagesMail({ db, messages, files: gatedFiles(db, files), log: () => {} });
    const out = await firstOwner({ db, mail, admin, environment: config.environment }, args);
    if (!out.ok) { console.error(out.words); process.exitCode = 2; }
    else console.log(`${out.sent === "invitation" ? "One Owner invitation written" : "A new set-password link written"} and queued to email${out.held ? " (held: the firm's daily email limit; it goes tomorrow)" : ""}; the running service's outbox sweep sends it within about three minutes.`);
  } catch (e) {
    const p = (e as { getResponse?: () => { detail?: unknown; code?: unknown } })?.getResponse?.();
    console.error(p ? `Refused: ${String(p.detail ?? p.code)}` : `first-owner failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
