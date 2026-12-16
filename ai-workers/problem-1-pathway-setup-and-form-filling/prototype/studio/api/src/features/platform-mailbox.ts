// PF-19mc (R1.52): connecting a mailbox. MailboxConnections (api/src/platform/messages/mailbox/connections.ts) over
// MailboxPort's Gmail adapter, bound only when this server has Google's OAuth client (PLATFORM_GOOGLE_CLIENT_ID and
// _SECRET, R1.43 part 0) and a credential-sealing key; without them every connect answers "not set up" in plain words and
// nothing reaches Google. The redirect address is this server's own (STUDIO_PUBLIC_URL, as features/platform-messages.ts).
// PF-19ms (R1.52 PR 1; challenge B1, M1, #5432 question 1): the sync (PF-19mi part 1's MailboxSync) is bound here with the
// files store set, so bodies are kept; the front office's matcher is registered on the one MailMatchRegistry; a new
// connection queues its firm's sync (the job re-queues itself every 5 minutes, Sample); the Unmatched inbox and a record's
// email read get their routes (inbox-routes.ts). On PLATFORM_ENVIRONMENT=local without a Gmail client, and only there,
// MailboxPort's fake is bound with the copy's own stand-in consent page and "deliver + sync now" door
// (fake-mailbox-page.ts); tokens are sealed by the key ring's box when set, else the fake box (local only). Off local a
// missing client still leaves connections off, as before; the stand-in routes are never registered there.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { FilesPort } from "../../../ports/files.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import { MailMatchRegistry } from "../../../ports/mail-match.ts";
import { fakeMailbox, type FakeMailbox, type MailboxPort } from "../../../ports/mailbox.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { fakeSecretBox, type SecretBoxPort } from "../../../ports/secret-box.ts";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { LocalFiles } from "../front-office/files.ts";
import { FrontOfficeMailMatcher } from "../front-office/mail-match/matcher.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";
import { PlatformConfigService } from "../platform/config/service.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { GmailMailbox } from "../platform/messages/mailbox/gmail.ts";
import { MailboxConnections } from "../platform/messages/mailbox/connections.ts";
import { assertFakeMailboxAllowed, FAKE_MAILBOX_ROUTE, FAKE_MAILBOX_SOURCE, FakeMailboxDeliverController, FakeMailboxPageController } from "../platform/messages/mailbox/fake-mailbox-page.ts";
import { MailInboxController } from "../platform/messages/mailbox/inbox-routes.ts";
import { CALLBACK_PATH, MailboxCallbackController, MailboxController } from "../platform/messages/mailbox/routes.ts";
import { MailboxSync } from "../platform/messages/mailbox/sync/sync.ts";
import { UnmatchedInbox } from "../platform/messages/mailbox/sync/unmatched.ts";
import { RecordEmails } from "../platform/messages/mailbox/threads.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";

const publicBase = () => process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;

/** The Gmail adapter when the server has Google's client and a sealing key; else null (connections off). */
export function gmailFor(cfg: PlatformConfigService): GmailMailbox | null {
  const g = cfg.config.google;
  if (!g.clientId || !g.clientSecret || !cfg.config.secretBox) return null;
  return new GmailMailbox({ clientId: g.clientId, clientSecret: g.clientSecret, redirectUri: `${publicBase()}${CALLBACK_PATH}`, box: cfg.secretBox() });
}

/** The server's one mailbox binding: the provider, the fake when it is the copy's stand-in, and the sealing box. */
export type MailboxBinding = { port: MailboxPort | null; fake: FakeMailbox | null; box: () => SecretBoxPort };
/** The binding for one server (testable without a start): Gmail with its client; else, on `local` only, the fake, whose
 *  consent page is the copy's own (`<appUrl>/api/public/fake-mailbox/consent?state=…`); else none. */
export function makeMailboxBinding(s: { environment: string | undefined; gmail: MailboxPort | null; box: () => SecretBoxPort; ring: boolean; appUrl: string }): MailboxBinding {
  if (s.gmail) return { port: s.gmail, fake: null, box: s.box };
  if (s.environment !== "local") return { port: null, fake: null, box: s.box };
  const fake = fakeMailbox(), auth = fake.authUrl.bind(fake);
  fake.authUrl = async (who) => {
    const state = new URL((await auth(who)).url).searchParams.get("state") ?? "";
    return { url: `${s.appUrl}/${FAKE_MAILBOX_ROUTE}/consent?state=${encodeURIComponent(state)}` };
  };
  const local = fakeSecretBox();
  return { port: fake, fake, box: s.ring ? s.box : () => local };
}
function loadedEnvironment(): string | undefined {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
}
export const MAILBOX_BINDING = Symbol.for("platform.MailboxBinding");
const matchRegistry = (db: Db) => { const r = new MailMatchRegistry(); r.register("front-office", new FrontOfficeMailMatcher(db)); return r; };

/** Registers the sync job on PF-14's runner, once per runner, when a provider is bound. */
const registered = new WeakSet<JobPort>();
@Injectable()
export class MailboxSyncJobs implements OnModuleInit {
  constructor(@Inject(MailboxSync) private readonly sync: MailboxSync, @Inject(MAILBOX_BINDING) private readonly binding: MailboxBinding, @Optional() @Inject(PlatformJobs) private readonly jobs?: JobPort) {}
  async onModuleInit() {
    if (!this.jobs || !this.binding.port || registered.has(this.jobs)) return;
    registered.add(this.jobs);
    try { await MailboxSync.start(this.jobs, this.sync); }
    catch (e) { registered.delete(this.jobs); throw e; }
  }
}

/** The feature for one environment: the copy's stand-in routes on `local` only, the start refused otherwise. */
export function mailboxFeatureFor(env: string | undefined) {
  const local = env === "local";
  const feature = {
    controllers: [MailboxController, MailboxCallbackController, MailInboxController, ...(local ? [FakeMailboxPageController, FakeMailboxDeliverController] : [])],
    providers: [
      { provide: "MAILBOX_APP_URL", useFactory: publicBase },
      { provide: MAILBOX_BINDING, useFactory: (cfg: PlatformConfigService) => makeMailboxBinding({ environment: env, gmail: gmailFor(cfg), box: () => cfg.secretBox(), ring: !!cfg.config.secretBox, appUrl: publicBase() }), inject: [PlatformConfigService] },
      { provide: MailMatchRegistry, useFactory: matchRegistry, inject: [Db] },
      // PF-19mi part 3 (AG-10-11, AG-10-69 rule 9): a filed inbound email tells its record's owner, in the filing's transaction.
      { provide: MailboxSync, useFactory: (db: Db, b: MailboxBinding, match: MailMatchRegistry, notifications: NotificationPort<never>, files?: FilesPort) =>
        new MailboxSync({ db, port: b.port, box: b.box, audit: auditEvent, match, files, notifications }), inject: [Db, MAILBOX_BINDING, MailMatchRegistry, NOTIFICATION_PORT, { token: LocalFiles, optional: true }] },
      { provide: MailboxConnections, useFactory: (db: Db, b: MailboxBinding, notifications: NotificationPort<never>, sync: MailboxSync, jobs?: JobPort) =>
        new MailboxConnections({ db, port: b.port, box: b.box, audit: auditEvent, notifications, onConnected: jobs ? (firmId) => sync.queue(jobs, firmId) : undefined }),
      inject: [Db, MAILBOX_BINDING, NOTIFICATION_PORT, MailboxSync, { token: PlatformJobs, optional: true }] },
      { provide: UnmatchedInbox, useFactory: (db: Db, match: MailMatchRegistry) => new UnmatchedInbox({ db, audit: auditEvent, match }), inject: [Db, MailMatchRegistry] },
      { provide: RecordEmails, useFactory: (db: Db, match: MailMatchRegistry, files?: FilesPort) => new RecordEmails({ db, match, files: files ?? null }), inject: [Db, MailMatchRegistry, { token: LocalFiles, optional: true }] },
      { provide: FAKE_MAILBOX_SOURCE, useFactory: (db: Db, b: MailboxBinding, jobs?: JobPort) => () => ({ environment: env, fake: b.fake, jobs: jobs ?? null, db }), inject: [Db, MAILBOX_BINDING, { token: PlatformJobs, optional: true }] },
      MailboxSyncJobs,
    ],
  } satisfies Feature;
  assertFakeMailboxAllowed(feature.controllers, env);
  return feature;
}

export default mailboxFeatureFor(loadedEnvironment());
