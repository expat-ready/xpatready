// R1.91-3 (PF-16 part 2): our billing emails (plan change confirmation, lower plan booked, yearly to monthly, cancellation
// confirmation) through the messages pipeline (MESSAGES_MAIL), the sweep on PF-14's runner; PlanChanges (platform-billing-
// rules.ts) sends at once after a change. No route.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import type { MailPort } from "../../../ports/mail.ts";
import { BILLING_PORTS } from "../platform/billing/routes.ts";
import type { BillingPorts } from "../platform/billing/webhook.ts";
import { BillingEmails } from "../platform/billing/emails/billing-emails.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { MESSAGES_MAIL } from "./platform-messages.ts";

export default {
  providers: [{ provide: BillingEmails, useFactory: async (db: Db, ports: BillingPorts, mail: MailPort | undefined, jobs: PlatformJobs) => {
    const emails = new BillingEmails({ db, mail: mail ?? null, audit: ports.audit, now: () => ports.clock.now(), appUrl: ports.appUrl });
    await emails.register(jobs);
    return emails;
  }, inject: [Db, BILLING_PORTS, { token: MESSAGES_MAIL, optional: true }, PlatformJobs] }],
} satisfies Feature;
