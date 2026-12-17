// FO-7c part 1 (R1.57): the firm's payment account (api/src/client-money/card/) on the app's database, AuditPort's adapter
// over audit_event, the app's mail and notification ports when bound, and the card rail: Stripe with the platform's key
// and the connected-accounts signing secret (both through PF-24's Secret, revealed only to the adapter), else the fake
// with `notReady`, so a server without them connects nothing and its door answers 503 (never a fake account by mistake).
// FO-7c part 2a: the pay link and the client's pay door (card/pay.ts) on the same rail; C5-scoped by PgMoneyVisibility
// as the other money routes; with no rail the door offers no card (the offline details instead, AG-6-49).
// FO-7c part 2b, part 1: the hook records payment events through FO-7b's recorder (card/payments.ts), and the hourly poll
// (card/poll.ts) registers on PF-14's runner at start; with no rail it asks nothing.
// FO-7c2b part 2: on PLATFORM_ENVIRONMENT=local with the fake rail bound (and only there), the card is offered and the
// fake's hosted page is the copy's own (card/fake-pay-page.ts), registered on local only, the start refused otherwise;
// in test and production a missing setting still leaves the card off (notReady), as before.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { JobPort } from "../../../ports/jobs.ts";
import type { MailPort } from "../../../ports/mail.ts";
import { systemClock } from "../../../ports/clock.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { PaymentAccounts } from "../client-money/card/account.ts";
import { fakeCardRail, type CardRail, type FakeCardRail } from "../client-money/card/rail.ts";
import { assertFakePayPageAllowed, FAKE_PAY_ROUTE, FAKE_PAY_SOURCE, FakePayPageController } from "../client-money/card/fake-pay-page.ts";
import { CardPay } from "../client-money/card/pay.ts";
import { CardDisputes } from "../client-money/card/disputes.ts";
import { CardPayments } from "../client-money/card/payments.ts";
import { CardPoll } from "../client-money/card/poll.ts";
import { InvoiceMoney } from "../client-money/invoices/money.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { PayLinkController, PaymentAccountController, PublicPayController, StripeConnectHookController } from "../client-money/card/routes.ts";
import { PgMoneyVisibility } from "../client-money/visibility-adapter.ts";
import { StripeCardRail } from "../client-money/card/stripe-rail.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";
import { MAIL_PORT } from "../platform/identity/session/mail.ts";
import { NOTIFICATION_PORT as NOTES } from "../platform/notifications/store.ts";

/** The narrow lookup (money_firm_of_stripe_account: the firm id only, null when unknown), made before the firm is known. */
export const firmOfAccount = (db: Db) => async (account: string) => (await db.$queryRaw<{ f: string | null }[]>`select money_firm_of_stripe_account(${account}) as f`)[0]?.f ?? null;

const NOT_SET = "Stripe's key and its connected-accounts webhook secret are not set on this server (PLATFORM_STRIPE_SECRET_KEY, PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET).";
/** The rail for one server's settings (testable without a start): Stripe with both settings; else the fake, with
 *  `notReady` (the card off) unless the environment is `local`, where the fake is the copy's whole card path (FO-7c2b
 *  part 2): its hosted page is `<appUrl>/api/public/fake-rail/pay/<id>` and `fakePay` is set for that page. */
export function makeCardRail(s: { environment: string | undefined; secretKey: string | null; connectWebhookSecret: string | null; appUrl: string }): { rail: CardRail; notReady: string | null; onboardNotReady: string | null; fakePay: FakeCardRail | null } {
  if (s.secretKey && s.connectWebhookSecret) return { rail: StripeCardRail.fromKey(s.secretKey, s.connectWebhookSecret), notReady: null, onboardNotReady: null, fakePay: null };
  if (s.environment === "local") {
    const fake = fakeCardRail({ webhookSecret: randomBytes(32).toString("hex"), payBase: `${s.appUrl}/${FAKE_PAY_ROUTE}`, anyAccount: true });
    // Review I1: connecting an account stays refused (the fake's onboarding host cannot be reached); the walk's account is
    // written by SQL. The pay side, the hook and the poll work.
    return { rail: fake, notReady: null, onboardNotReady: NOT_SET, fakePay: fake };
  }
  return { rail: fakeCardRail({ webhookSecret: randomBytes(32).toString("hex") }), notReady: NOT_SET, onboardNotReady: NOT_SET, fakePay: null };
}
/** The server's one card rail (made once). */
let made: ReturnType<typeof makeCardRail> | null = null;
export function cardRail() {
  if (made) return made;
  const { secretKey: key, connectWebhookSecret: hook } = platformConfig().stripe;
  return (made = makeCardRail({ environment: loadedEnvironment(), secretKey: key ? key.reveal() : null, connectWebhookSecret: hook ? hook.reveal() : null, appUrl: appUrl() }));
}
/** As the signing feature (PF-24w): the one loader's environment; unset (an app of this feature alone) is not local. */
function loadedEnvironment(): string | undefined {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
}
/** The payment events' recorder on the server's rail (made once). */
let recorder: CardPayments | null = null;
const paymentsOf = (money: InvoiceMoney, db: Db) => (recorder ??= new CardPayments({ rail: cardRail().rail, audit: auditEvent, money, clientActs: db }));

/** Registers the hourly card poll on PF-14's runner, once per runner. */
const registered = new WeakSet<JobPort>();
@Injectable()
export class CardPollJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformJobs) private readonly jobs: JobPort, @Inject(InvoiceMoney) private readonly money: InvoiceMoney) {}
  async onModuleInit() {
    if (registered.has(this.jobs)) return;
    registered.add(this.jobs);
    const { rail, notReady } = cardRail();
    try { await new CardPoll({ db: this.db, rail, notReady, clock: systemClock, payments: paymentsOf(this.money, this.db) }).register(this.jobs); }
    catch (e) { registered.delete(this.jobs); throw e; }
  }
}
const appUrl = () => process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;

/** The feature for one environment: the fake pay page on `local` only (FO-7c2b part 2), the start refused otherwise. */
export function cardFeatureFor(env: string | undefined) {
  const local = env === "local";
  const feature = {
  controllers: [PaymentAccountController, StripeConnectHookController, PayLinkController, PublicPayController, ...(local ? [FakePayPageController] : [])],
  providers: [{ provide: PaymentAccounts, useFactory: (db: Db, money?: InvoiceMoney, mail?: MailPort, notifications?: NotificationPort<never>) => {
    const { rail, notReady, onboardNotReady } = cardRail();
    return new PaymentAccounts(db, { rail, notReady, onboardNotReady, audit: auditEvent, clock: systemClock, mail: mail ?? null, notifications: notifications ?? null, appUrl: appUrl(), firmOfAccount: firmOfAccount(db), payments: money ? paymentsOf(money, db) : null,
      disputes: new CardDisputes({ rail, audit: auditEvent, notifications: notifications ?? null, payments: money ? paymentsOf(money, db) : null }) });
  }, inject: [Db, { token: InvoiceMoney, optional: true }, { token: MAIL_PORT, optional: true }, { token: NOTES, optional: true }] }, CardPollJobs,
  { provide: CardPay, useFactory: (db: Db) => {
    const { rail, notReady } = cardRail(), v = new PgMoneyVisibility(db);
    return new CardPay(db, { rail, notReady, audit: auditEvent, clock: systemClock, appUrl: appUrl(), scopeOf: (ctx) => v.scopeOf(ctx) });
  }, inject: [Db] },
  { provide: FAKE_PAY_SOURCE, useValue: () => ({ environment: env, fake: cardRail().fakePay }) }],
  } satisfies Feature;
  assertFakePayPageAllowed(feature.controllers, env);
  return feature;
}

export default cardFeatureFor(loadedEnvironment());
