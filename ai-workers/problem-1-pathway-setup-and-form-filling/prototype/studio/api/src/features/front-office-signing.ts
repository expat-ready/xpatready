// FO-6 part 3 and part 4a: retainer signing on the fake vendor (api/src/front-office/signing/): the state read and the provider's
// webhook door; the platform's MailPort for "Your signed agreement"; the file store is the retainer feature's
// (LocalFiles, front-office-retainers.ts) and the clock the platform's. The send step is called from FO-5's Send.
// Part 4c: the firm signer's link (on the state read's controller), and on a lane copy (PLATFORM_ENVIRONMENT=local) or staging
// (test; STAGING-STAND-IN-SIGNING) only the stand-in signing page with the fake's links pointing at it; anywhere else
// (production) the page is not registered, and a start that registers it fails (`assertStandInPageAllowed`, Lead 29 on #3490).
// FO-6v part 2 (R1.54, QA-851): the adapter comes from the chooser (front-office/signing/choose.ts): BoldSign when its API
// key and webhook secret are both set (any environment; the stand-in page is then not registered), else the fake as before.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { CardPay } from "../client-money/card/pay.ts";
import type { MailPort } from "../../../ports/mail.ts";
import { LocalFiles } from "../front-office/files.ts";
import "../front-office/signing/email-code.ts";   // part 4a: registers the firm's email-code setting (P-564) at start
import { SigningDoorController } from "../front-office/signing/door.controller.ts";
import { SigningDoor } from "../front-office/signing/door.ts";
import { assertStandInPageAllowed, FakeSigningPageController } from "../front-office/signing/fake-page.ts";
import { useSigningMail, useSigningNotifications, useSigningPort } from "../front-office/signing/handlers.ts";
import { RetainerNotificationLabels } from "../front-office/retainers/notification-labels.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { NOTIFICATION_PORT as NOTIFY_PORT } from "../platform/notifications/store.ts";   // aliased: the push guard reads "token: <16+ characters>" as a possible secret
import { SigningHooksController } from "../front-office/signing/hooks.ts";
import { signingPublicBase } from "../front-office/signing/link-mail.ts";
import { chooseSigning, signingChoiceOf, signingFrameOrigin, type BoldSignSettings } from "../front-office/signing/choose.ts";
import { SigningController } from "../front-office/signing/routes.ts";
import { Signing } from "../front-office/signing/service.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { MESSAGES_MAIL } from "./platform-messages.ts";

/** The feature for one environment (plan challenge m6: testable without a start). */
export function signingFeatureFor(env: string | undefined, boldsign: BoldSignSettings | null = null) {
  const choice = signingChoiceOf(env, boldsign);
  if (choice.note) console.warn(choice.note);   // setting names only, never a value
  const feature = {
    controllers: [SigningController, SigningHooksController, SigningDoorController, ...(choice.adapter === "fake-page" ? [FakeSigningPageController] : [])],   // 4b: the public door; 4c: the stand-in page (local or staging, on the fake only)
    providers: [{ provide: Signing, useFactory: (db: Db, files: LocalFiles, clock: PlatformClock, mail: MailPort, notifications?: NotificationPort) => {
      useSigningMail(mail);
      useSigningNotifications(notifications ?? null);   // FO-5d: a retainer's decline tells the prospect's owner (none bound: nobody)
      const now = () => new Date(clock.now());
      // Part 4c: on a lane copy or staging the fake's embedded links open the server's own stand-in page at
      // signingPublicBase (STUDIO_PUBLIC_URL on staging; else signing.fake.invalid);
      // FO-6v part 2: BoldSign when both its secrets are set. Null keeps the process's default fake.
      const port = chooseSigning(choice, boldsign, { now, linkBase: signingPublicBase });
      if (port) useSigningPort(port);
      return new Signing(db, files, { now });
    }, inject: [Db, LocalFiles, PlatformClock, MESSAGES_MAIL, { token: NOTIFY_PORT, optional: true }] },
    RetainerNotificationLabels,   // FO-5d: names `retainer` items in a person's notification list
    // FO-6j: a signed link's pay step is client money's (CardPay, the client-money-card feature's provider; none bound: no pay step).
    { provide: SigningDoor, useFactory: (db: Db, clock: PlatformClock, pay?: CardPay) => new SigningDoor(db, { now: () => new Date(clock.now()), pay: pay ?? undefined }), inject: [Db, PlatformClock, { token: CardPay, optional: true }] }],
  } satisfies Feature;
  assertStandInPageAllowed(feature.controllers, env);
  return feature;
}

/** PF-24w: PLATFORM_ENVIRONMENT is read once per process, by the one loader (config/settings.ts), never from process.env
 *  again (#3490's merge batch: check_pf24w_environment counted this module's read). Unset (an app of this feature alone, as
 *  the tests build) is not local, as platform/files/choose.ts treats it; any other configuration fault stops here. */
function loadedEnvironment(): string | undefined {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
}

/** FO-6v part 2: the loader's BoldSign settings (null when the configuration is not loaded: an app of this feature alone). */
function loadedBoldSign(): BoldSignSettings | null {
  try { return platformConfig().boldsign; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return null; throw e; }
}

export default signingFeatureFor(loadedEnvironment(), loadedBoldSign());

/** SEC-2c: the bound signing page's origin for this process (null: same-origin stand-in or none), for frame-src in main.ts. */
export function signerFrameOrigin(): string | null {
  return signingFrameOrigin(signingChoiceOf(loadedEnvironment(), loadedBoldSign()));
}
