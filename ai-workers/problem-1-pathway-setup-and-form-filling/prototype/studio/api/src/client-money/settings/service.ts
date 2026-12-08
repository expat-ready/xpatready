// L-60 (R1.60 back to Partial, P-488; human sample 7 Dec): nothing created a firm's `money_payment_settings` row, so a fresh
// firm could never answer the trust question (`PUT …/trust/answer` refuses PAYMENTS_NOT_SET_UP) nor connect card payments.
// This is the one write that creates it, with the schema's defaults (CAD, due in 14 days, not registered for tax, trust
// Unanswered, payments to Operating). Rules: the firm's Owner only (the trust answer's rule, AG-6-59 r8), with a sign-in in
// the last 5 minutes (step-up, as connecting the payment account asks); the firm comes from the session only, never the body
// (PF-12's walls); a second call changes nothing and writes no second audit line (idempotent: insert … on conflict do nothing);
// the first writes one audit line `payment_settings.created`. Its fields are edited by their own sections (concept gap G1).
import { type PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { forbidden, type StaffContext } from "../../platform/identity/keys.ts";
import { requireStepUp } from "../../platform/identity/session/step-up.ts";
import { parse } from "../invoices/drafts.ts";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
/** The set-up says so (`{ "setUp": true }`): an empty or missing body changes nothing (PF-28: "an empty body may pass only
 *  when it changes nothing"); any other field, a firm named in it included, is refused (never another firm's settings). */
const SetUpIn = z.strictObject({ setUp: z.literal(true) });   // strictObject, not .strict(): J-10 W3 reads its fields
export const OWNER_ONLY_WORDS = "Only the firm's Owner sets up payments.";

export class PaymentSettingsSetUp {
  constructor(private readonly db: PrismaClient, private readonly audit: AuditPort<Tx>, private readonly clock: ClockPort) {}

  /** GET /payment-settings: any staff member reads whether the firm's payment settings are saved (no field leaves here). */
  async read(ctx: StaffContext) {
    const s = await this.db.moneyPaymentSettings.findFirst({ where: firmScope(ctx.firmId), select: { createdAt: true } });
    return { saved: !!s, savedAt: s?.createdAt.toISOString() ?? null };
  }

  /** POST /payment-settings `{ "setUp": true }`: the Owner creates the firm's payment settings once; again answers the same, changing nothing. */
  async setUp(ctx: StaffContext, body: unknown) {
    if (!ctx.roles.includes("OWNER")) forbidden(OWNER_ONLY_WORDS, "OWNER_ONLY");
    parse(SetUpIn, body);
    requireStepUp(ctx, this.clock.now().getTime(), "setting up payments");
    const firmId = firmScope(ctx.firmId).firmId, by = `staff:${ctx.staffId}`;
    return this.db.$transaction(async (tx) => {
      const made = await tx.moneyPaymentSettings.createMany({ data: [{ firmId, updatedBy: by }], skipDuplicates: true });
      // The row as stored (review Nit 3, break n2): the audit line states the database's defaults, never a copy of them.
      const s = await tx.moneyPaymentSettings.findFirst({ where: firmScope(firmId), select: { createdAt: true, trustAnswer: true, defaultCurrency: true, dueInDays: true, taxRegistered: true, invoicePaymentsGoTo: true } });
      if (made.count === 1 && s)
        await this.audit.record(tx, { firmId, actor: by, action: "payment_settings.created", entity: "money_payment_settings", entityKey: firmId,
          summary: "The Owner set up the firm's payment settings.", before: null,
          after: { trustAnswer: s.trustAnswer, defaultCurrency: s.defaultCurrency, dueInDays: s.dueInDays, taxRegistered: s.taxRegistered, invoicePaymentsGoTo: s.invoicePaymentsGoTo } });
      return { saved: true, created: made.count === 1, savedAt: s?.createdAt.toISOString() ?? null };
    });
  }
}
