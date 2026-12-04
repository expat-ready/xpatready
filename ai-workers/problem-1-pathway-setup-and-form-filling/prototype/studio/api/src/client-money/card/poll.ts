// FO-7c part 2b, part 1 (R1.57 DW7; row FO-7c2b; shape row 2): the hourly poll on PF-14's runner. A paid card whose event
// never reached the hook (the processor gave up, the hook was down) is found here and recorded once, through the same
// path as the event (CardPayments.paid → InvoiceMoney.recordCard: the intent's id is the key, so the poll twice, or an
// event after the poll, make no second payment). Only intents our pay page made for this firm (`firm_id` and
// `invoice_id` metadata) are looked at: the firm's other charges on its own account are not ours to record.
// The list of accounts is read through the job's declared bypass use (card/poll.bypass.ts: firm id and account id only,
// one per-firm line each); each account's work runs as its own firm (withFirm), one firm's failure never stops the rest.
import type { PrismaClient } from "@prisma/client";
import type { JobPort } from "../../../../ports/jobs.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../../platform/firm-scope.ts";
import { logPort } from "../../platform/observability/log.ts";
import { UUID } from "../invoices/drafts.ts";
import { CARD_POLL_BYPASS } from "./poll.bypass.ts";
import type { CardPayments } from "./payments.ts";
import { RailAccountGone, type CardRail } from "./rail.ts";

export const CARD_POLL_QUEUE = "client_money.card_poll", CARD_POLL_CRON = "23 * * * *";
/** How far back each run looks (Sample): the processor retries an event for up to three days, so three days and an hour. */
export const CARD_POLL_LOOKBACK_MS = 73 * 3600_000;

export type PollResult = { accounts: number; recorded: number; failed: number };

export class CardPoll {
  constructor(private readonly d: { db: PrismaClient; rail: CardRail; clock: ClockPort; payments: CardPayments; notReady?: string | null }) {}

  async register(jobs: Pick<JobPort, "handle" | "recurring">) {
    await jobs.handle(CARD_POLL_QUEUE, async () => { await this.run(); });
    await jobs.recurring(CARD_POLL_QUEUE, CARD_POLL_CRON, "UTC");
  }

  /** One run: every connected account that can take or has taken cards, each in its own firm's scope. */
  async run(): Promise<PollResult> {
    const out: PollResult = { accounts: 0, recorded: 0, failed: 0 };
    if (this.d.notReady) return out;   // no rail: nothing to ask
    const { list, lost } = await asBypass(CARD_POLL_BYPASS, async () => {
      const all = await this.d.db.moneyPaymentAccount.findMany({ where: { stripeAccountId: { not: null }, status: { in: ["ACTIVE", "RESTRICTED"] } }, select: { firmId: true, stripeAccountId: true }, orderBy: { firmId: "asc" } });
      const { failed } = await touchEachFirm(this.d.db, all.map((a) => a.firmId));
      return { list: all.filter((a) => !failed.has(a.firmId.toLowerCase())), lost: failed.size };
    });
    out.failed += lost;
    const since = new Date(this.d.clock.now().getTime() - CARD_POLL_LOOKBACK_MS);
    for (const a of list) {
      const firmId = firmScope(a.firmId).firmId, account = a.stripeAccountId!;
      out.accounts++;
      try { out.recorded += await withFirm(firmId, () => this.account(firmId, account, since)); }
      catch (e) { out.failed++; logPort.error("card_poll_failed", e, { firmId }); }
    }
    return out;
  }

  private async account(firmId: string, account: string, since: Date): Promise<number> {
    let intents;
    try { intents = await this.d.rail.listSucceededIntents(account, since); } catch (e) { if (e instanceof RailAccountGone) return 0; throw e; }
    let n = 0;
    for (const intent of intents) {
      if (String(intent.metadata.firm_id ?? "").toLowerCase() !== firmId || !UUID.test(String(intent.metadata.invoice_id ?? ""))) continue;   // not one of our pay pages for this firm
      if (await this.d.db.moneyPayment.findFirst({ where: firmScope(firmId, { stripePaymentIntentId: intent.id }), select: { id: true } })) continue;
      // Break round 1 (M2, m2): one intent's failure is logged and the account's other intents still run.
      try {
        const after: (() => Promise<void>)[] = [];
        const said = await this.d.db.$transaction((tx) => this.d.payments.paid(tx, firmId, intent, "the hourly poll", after), { timeout: 30_000 });
        for (const f of after) await f();
        if (said.startsWith("recorded")) { n++; logPort.info("card_poll_recorded", { firmId, intentId: intent.id }); }
      } catch (e) { logPort.error("card_poll_intent_failed", e, { firmId, intentId: intent.id }); }
    }
    return n;
  }
}
