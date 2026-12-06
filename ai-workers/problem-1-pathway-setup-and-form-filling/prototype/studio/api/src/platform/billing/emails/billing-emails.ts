// R1.91-3 (PF-16 part 2; SA-4-53, SA-4-70, SA-4-76, SA-4-91, SA-4-31; SA-05 Appendix B.3; P-916): every plan change and
// every cancel sends our billing email, once, to SA-4-53's set for a notice (SA4-D33: the billing email, the Owners and the
// Admins; deduplicated). The firm's own audit line of the change is the outbox: it is written in the change's own
// transaction (plan-change/service.ts, entitlements/plan-booking.ts, webhook.ts for a cancel), so a change that happened
// always has its line, and a line that is not emailed yet is sent by the next call:
//   * at once, after a plan change commits (PlanChanges calls `sendFor`, a failure only logged: the change stands);
//   * by the sweep on PF-14's runner (every 5 minutes), the path for a cancel made in Stripe's portal (read from Stripe's
//     customer.subscription.updated by webhook.ts) and the retry for any send that failed.
// One email per line: each recipient's send carries the key `billing-email:<line id>:<staff id | billing>` (MessagePort
// sends a key once), and when every recipient was sent or refused one `platform.billing.email_sent` line records it, keyed
// by the source line; a line already recorded is never sent again. A refusal (a suppressed address) is final for that
// recipient and never holds back the others; any other failure leaves the line unrecorded for the next run. Lines older
// than SEND_WINDOW_DAYS are not sent late. Which lines send which email: EMAIL_OF below. Not sent (said in the PR): the
// renewal applying a move already emailed when booked (actor system), a withdrawn booking and an undone cancel (no B.3
// email names them), the card-expiring notice (SA-4-55; not in P-916's narrowed Done when).
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../../ports/audit.ts";
import type { JobPort } from "../../../../../ports/jobs.ts";
import type { MailPort } from "../../../../../ports/mail.ts";
import { auditContext } from "../../audit/context.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../../firm-scope.ts";
import { SYSTEM_REPLY_TO } from "../../identity/session/mail.ts";
import { currentAlerts } from "../../observability/alerts.ts";
import { logPort } from "../../observability/log.ts";
import { heldOf } from "../../messages/send/mail.ts";
import { TIME_ZONE, readSetting } from "../../settings.ts";
import { dateWords } from "../exit-notices.ts";
import { CANCEL_SET_ACTION, CANCEL_UNDONE_ACTION } from "./actions.ts";
import { BILLING_EMAILS_SWEEP } from "./billing-emails.bypass.ts";
import { BILLING_EMAIL, BILLING_EMAIL_VERSION, billingEmailWords, type BillingEmailFacts, type BillingEmailKey } from "./words.ts";

type Tx = Prisma.TransactionClient;
export const BILLING_EMAILS_QUEUE = "platform.billing.emails", BILLING_EMAILS_CRON = "*/5 * * * *";
export const EMAIL_SENT_ACTION = "platform.billing.email_sent";
/** Break M1, m1, m2: a line no longer true when its turn comes (a cancel undone, a booking withdrawn) is closed unsent. */
export const EMAIL_NOT_SENT_ACTION = "platform.billing.email_not_sent";
const CLOSED = [EMAIL_SENT_ACTION, EMAIL_NOT_SENT_ACTION];
export const SEND_WINDOW_DAYS = 7;
const ACTOR = "system:platform.billing.emails";
/** R1.91-5 (j_91 W9 on main, run 47614267808: no email_sent line after either plan change): AuditPort refuses, in a
 *  signed-in request, any line whose actor is not that request's own (audit-event.ts, AUD-1b), so the send PlanChanges
 *  runs at once inside the Owner's request had its line refused (the email itself already sent) and only the sweep, up to
 *  5 minutes later, recorded it. In a request the line names that request's person, and sendFor there handles only the
 *  source lines that person wrote (review Nit 1, break m1): a line someone or something else wrote (a webhook's cancel,
 *  another person's change) waits for the sweep, which records it in the system's word. */
const requestActor = () => auditContext()?.actor;
const actorNow = () => requestActor() ?? ACTOR;
/** The audit lines that send an email (the action, and for plan.change.applied only a person's own move: a trial switch). */
export const SOURCE_ACTIONS = ["platform.plan.changed", "plan.change.applied", "plan.change.booked", "platform.plan.period_booked", CANCEL_SET_ACTION] as const;
export const sentKey = (lineId: string) => `billing-email:${lineId.toLowerCase()}`;

export type BillingEmailDeps = { db: PrismaClient; mail: MailPort | null; audit: AuditPort<Tx>; now: () => Date; appUrl: string };
type Line = { id: string; action: string; actor: string; at: Date; detail: unknown; entityKey: string | null };
type Recipient = { email: string; staffId: string | null };
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** The email a source line sends, or null (a line that sends none). */
export function emailOf(l: Pick<Line, "action" | "actor">): BillingEmailKey | null {
  switch (l.action) {
    case "platform.plan.changed": return BILLING_EMAIL.PLAN_CHANGED;
    case "plan.change.applied": return l.actor.startsWith("staff:") ? BILLING_EMAIL.PLAN_CHANGED : null;   // a trial switch; the renewal's own apply was emailed when booked
    case "plan.change.booked": return BILLING_EMAIL.LOWER_BOOKED;
    case "platform.plan.period_booked": return BILLING_EMAIL.YEARLY_TO_MONTHLY;
    case CANCEL_SET_ACTION: return BILLING_EMAIL.CANCEL_CONFIRMED;
    default: return null;
  }
}

const refusedFinally = (e: unknown) => e instanceof Error && e.name === "MessageRefused";
const METRIC_WORDS: Record<string, string> = { ACTIVE_INDIVIDUAL_CASES: "active individual cases", ACTIVE_CORPORATE_CASES: "active corporate cases", STORAGE_MB: "MB of storage" };

export class BillingEmails {
  constructor(private readonly d: BillingEmailDeps) {}

  /** Sends every billing email of one firm not sent yet, in the caller's firm scope (a request's, the sweep's withFirm, a
   *  test's). Returns how many lines were emailed (recorded) and how many still wait for a retry. */
  async sendFor(firmId: string): Promise<{ emailed: number; waiting: number }> {
    const id = firmScope(firmId).firmId;
    if (!this.d.mail) return { emailed: 0, waiting: 0 };   // no mail wired: nothing is recorded as sent
    const who = requestActor();
    const lines = (await this.pending(this.d.db, id)).filter((l) => !who || l.actor === who);   // R1.91-5: in a request, its own person's lines only
    let emailed = 0, waiting = 0;
    for (const l of lines) {
      try { if (await this.sendLine(id, l)) emailed++; } catch (e) { waiting++; logPort.error("billing_email_failed", e, { firmId: id }); }
    }
    return { emailed, waiting };
  }

  /** The firm's source lines in the window with no email_sent line yet, oldest first. */
  private async pending(c: Tx | PrismaClient, firmId: string): Promise<Line[]> {
    const since = new Date(this.d.now().getTime() - SEND_WINDOW_DAYS * 86_400_000);
    const lines = await c.auditEvent.findMany({ where: { firmId, action: { in: [...SOURCE_ACTIONS] }, at: { gte: since } }, select: { id: true, action: true, actor: true, at: true, detail: true, entityKey: true }, orderBy: { at: "asc" } });
    const want = lines.filter((l) => emailOf(l));
    if (!want.length) return [];
    // An email_sent line is written after its source line, so it is in the window too (review Important 2: the (firm_id, at) index).
    const done = new Set((await c.auditEvent.findMany({ where: { firmId, at: { gte: since }, action: { in: CLOSED }, entityKey: { in: want.map((l) => sentKey(l.id)) } }, select: { entityKey: true } })).map((x) => x.entityKey));
    return want.filter((l) => !done.has(sentKey(l.id)));
  }

  /** One line: its words, each recipient's send, then its email_sent line (once, under the firm's lock). */
  private async sendLine(firmId: string, l: Line): Promise<boolean> {
    const key = emailOf(l)!, mail = this.d.mail!;
    const read = await this.d.db.$transaction(async (tx) => ({ stale: await this.stale(tx, firmId, l), facts: await this.facts(tx, firmId, l), to: await this.recipients(tx, firmId) }));
    if (read.stale) { await this.close(firmId, l, key, read.stale); return false; }
    const { subject, text } = billingEmailWords(key, read.facts, `${this.d.appUrl}/settings/billing`);
    let refused = 0, retry = 0, held = 0;
    for (const r of read.to) {
      try {
        const answer = await mail.send({ firmId, to: r.email, replyTo: SYSTEM_REPLY_TO, templateKey: key, idempotencyKey: `${sentKey(l.id)}:${r.staffId ?? "billing"}`, subject, text,
          // As the exit notices: a SERVICE email names its person; the billing email of no staff member is an account notice.
          ...(r.staffId ? { class: "SERVICE" as const, person: { kind: "STAFF" as const, id: r.staffId } } : { class: "TRANSACTIONAL" as const }) });
        // PR comment (Copilot): an email the firm's daily cap holds is written and QUEUED; the outbox sends it the next day
        // (PF-19r), and a resend under the same key would only find that row. So it is not retried here, and the line says
        // "held by the daily limit", never "sent" (PF-19r: the caller says so).
        if (heldOf(answer)) held++;
      } catch (e) {
        if (refusedFinally(e)) refused++; else retry++;
        logPort.error(refusedFinally(e) ? "billing_email_refused" : "billing_email_send_failed", e, { firmId });
      }
    }
    if (retry) throw new Error(`billing email ${key}: ${retry} send(s) failed; the next run sends to them`);
    return this.d.db.$transaction(async (tx) => {
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`billing-email:${firmId}`}))`;
      if (await tx.auditEvent.count({ where: { firmId, action: { in: CLOSED }, entityKey: sentKey(l.id) } })) return false;
      const sent = read.to.length - refused - held;
      await this.d.audit.record(tx, { firmId, actor: actorNow(), action: EMAIL_SENT_ACTION, entity: "platform_subscription", entityKey: sentKey(l.id),   // an area entity (AREA_ENTITY); the key names the source line
        summary: `The billing email "${subject}" was sent to ${sent} recipient(s)${held ? `; ${held} held by the firm's daily email limit, queued for the next day` : ""}${refused ? `; ${refused} refused it (a suppressed or withdrawn address)` : ""}.`,
        detail: { email: key, version: BILLING_EMAIL_VERSION, source: l.action, recipients: read.to.length, refused, held },
        before: null, after: { email: key, sent, held, refused } });
      return true;
    });
  }

  /** Why a line is no longer true (break M1, m1, m2), or null: a cancel line that is not the subscription's newest cancel
   *  line (undone, or set again: only the newest is sent); a booking withdrawn; a period change withdrawn. By the chain's
   *  seq (sealed at commit), not `at`. */
  private async stale(tx: Tx, firmId: string, l: Line): Promise<string | null> {
    const detail = obj(l.detail);
    const withdrawn = async (bookingId: string | null) => !!bookingId && !!(await tx.platformSubscriptionChange.findFirst({ where: firmScope(firmId, { id: bookingId, withdrawnAt: { not: null } }), select: { id: true } }));
    if (l.action === CANCEL_SET_ACTION) {
      const newest = (await tx.$queryRaw<{ id: string }[]>`select id::text from audit_event where firm_id = ${firmId}::uuid and entity_key = ${l.entityKey} and action in (${CANCEL_SET_ACTION}, ${CANCEL_UNDONE_ACTION}) order by seq desc nulls first, at desc limit 1`)[0];
      return newest && newest.id !== l.id ? "the cancel was undone or set again since" : null;
    }
    if (l.action === "plan.change.booked") return (await withdrawn(l.entityKey)) ? "the booked move was withdrawn" : null;
    if (l.action === "platform.plan.period_booked") {
      if (await withdrawn(str(detail.bookingId))) return "the booked move was withdrawn";
      const later = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from audit_event w where w.firm_id = ${firmId}::uuid and w.entity_key = ${l.entityKey} and w.action = 'platform.plan.period_withdrawn'
        and w.seq > (select s.seq from audit_event s where s.id = ${l.id}::uuid)`;
      return (later[0]?.n ?? 0) > 0 ? "the change of billing period was withdrawn" : null;
    }
    return null;
  }

  /** Closes a line that is no longer true, unsent: one email_not_sent line, so no run sends it later. */
  private async close(firmId: string, l: Line, key: BillingEmailKey, why: string) {
    await this.d.db.$transaction(async (tx) => {
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`billing-email:${firmId}`}))`;
      if (await tx.auditEvent.count({ where: { firmId, action: { in: CLOSED }, entityKey: sentKey(l.id) } })) return;
      await this.d.audit.record(tx, { firmId, actor: actorNow(), action: EMAIL_NOT_SENT_ACTION, entity: "platform_subscription", entityKey: sentKey(l.id),
        summary: `The billing email for "${l.action}" was not sent: ${why}.`, detail: { email: key, source: l.action, reason: why },
        before: null, after: { email: key, sent: 0 } });
    });
  }

  /** The facts the words need, from the line itself and the plan catalogue. */
  private async facts(tx: Tx, firmId: string, l: Line): Promise<BillingEmailFacts> {
    const firm = await tx.platformFirm.findFirst({ where: { id: firmId }, select: { operatingName: true } });
    const zone = await readSetting<string>(tx, firmId, TIME_ZONE.key);
    const sub = await tx.platformSubscription.findFirst({ where: firmScope(firmId, { status: { not: "ENDED" as const } }), include: { plan: true }, orderBy: { createdAt: "desc" } });
    const nameOf = async (code: string | null) => (code ? (await tx.platformPlan.findFirst({ where: { code }, select: { name: true } }))?.name ?? code : null);
    const day = (v: unknown) => { const s = str(v); const d = s ? new Date(s) : null; return d && !Number.isNaN(d.getTime()) ? dateWords(d, zone) : null; };
    const detail = obj(l.detail);   // AuditPort keeps an entry's before and after in detail as <field>_before / <field>_after
    // PR comment (Copilot): a cancel names the subscription it was set on (its line's key), ended or not, so a retry after
    // the period end still names the plan that was cancelled.
    const cancelled = l.action === CANCEL_SET_ACTION && l.entityKey ? await tx.platformSubscription.findFirst({ where: firmScope(firmId, { id: l.entityKey }), include: { plan: true } }) : null;
    const base = { firmName: firm?.operatingName ?? "Your firm", plan: (cancelled ?? sub)?.plan.name ?? "your plan" };
    switch (l.action) {
      case "platform.plan.changed": {
        const period = str(detail.period_after);   // present only when the period changed (flattenValues leaves out what did not)
        return { ...base, plan: (await nameOf(str(detail.plan_after))) ?? base.plan, fromPlan: await nameOf(str(detail.plan_before)), period: period === "month" || period === "year" ? period : null,
          chargedCents: typeof detail.chargedCents === "number" ? detail.chargedCents : null, currency: sub?.plan.currency ?? "CAD" };
      }
      case "plan.change.applied": return { ...base, plan: (await nameOf(str(detail.toPlan))) ?? base.plan, fromPlan: await nameOf(str(detail.fromPlan)) };
      case "plan.change.booked": {
        const to = str(detail.toPlan), from = str(detail.fromPlan);
        return { ...base, plan: (await nameOf(to)) ?? base.plan, effectiveDate: day(detail.effectiveAt), featuresLost: to && from ? await this.lower(tx, from, to) : null };
      }
      case "platform.plan.period_booked": return { ...base, plan: (await nameOf(str(detail.toPlan))) ?? base.plan, period: "month", effectiveDate: day(detail.effectiveAt) };   // break M2: a move to another plan names it
      default: return { ...base, effectiveDate: day(detail.cancelAt) };   // the cancel: use runs to the period's end
    }
  }

  /** SA-4-76's {featuresLost}: each limit the lower plan sets below the current one (seats and the plan limits; null is
   *  Unlimited, no row 0). Main has no plan feature list (FEATURES_NOTE, PF-17), so the limits are what is lost. */
  private async lower(tx: Tx, fromCode: string, toCode: string): Promise<string[]> {
    const [from, to] = await Promise.all([fromCode, toCode].map((code) => tx.platformPlan.findFirst({ where: { code }, select: { seatsLimit: true, limits: { select: { metric: true, limitValue: true } } } })));
    if (!from || !to) return [];
    const of = (p: NonNullable<typeof from>, m: string) => { const r = p.limits.find((x) => x.metric === m); return r ? r.limitValue : 0; };
    const out: string[] = [];
    if (to.seatsLimit < from.seatsLimit) out.push(`${to.seatsLimit} staff seats (now ${from.seatsLimit})`);
    for (const m of Object.keys(METRIC_WORDS)) {
      const a = of(from, m), b = of(to, m);
      if (b !== null && (a === null || b < a)) out.push(`${b} ${METRIC_WORDS[m]} (now ${a === null ? "unlimited" : a})`);
    }
    return out;
  }

  /** SA-4-53 (SA4-D33): the firm's active Owners and Admins (a live grant), then the billing email when it is none of theirs. */
  private async recipients(tx: Tx, firmId: string): Promise<Recipient[]> {
    const staff = await tx.platformStaff.findMany({ where: firmScope(firmId, { status: "ACTIVE" as const, grants: { some: { firmId, role: { in: ["OWNER" as const, "ADMIN" as const] }, endedAt: null } } }), select: { id: true, email: true }, orderBy: { id: "asc" } });
    const firm = await tx.platformFirm.findFirst({ where: { id: firmId }, select: { billingEmail: true } });
    const out: Recipient[] = staff.map((s) => ({ email: s.email, staffId: s.id }));
    const billing = firm?.billingEmail?.trim();
    if (billing && !out.some((r) => r.email.toLowerCase() === billing.toLowerCase())) out.push({ email: billing, staffId: null });
    return out;
  }

  /** The sweep: every firm with a source line in the window, each in its own firm scope; one firm's failure never stops the rest. */
  async sweep(): Promise<{ emailed: number; failed: number }> {
    const since = new Date(this.d.now().getTime() - SEND_WINDOW_DAYS * 86_400_000);
    const { firms, unrecorded } = await asBypass(BILLING_EMAILS_SWEEP, async () => {
      // Review Important 2 (STANDARDS "read paths indexed"): firm by firm from platform_firm, each firm's lines read on the
      // (firm_id, at) index within the window only; the trail itself is never scanned.
      const rows = await this.d.db.$queryRaw<{ firm_id: string }[]>`select f.id::text as firm_id from platform_firm f where exists (select 1 from audit_event a where a.firm_id = f.id and a.at >= ${since}
        and a.action in (${SOURCE_ACTIONS[0]}, ${SOURCE_ACTIONS[1]}, ${SOURCE_ACTIONS[2]}, ${SOURCE_ACTIONS[3]}, ${SOURCE_ACTIONS[4]})
        and (a.action <> 'plan.change.applied' or a.actor like 'staff:%')   -- PR comment (Copilot): as emailOf, the renewal's own apply sends none, so it never picks a firm
        and not exists (select 1 from audit_event m where m.firm_id = f.id and m.at >= ${since} and m.action in (${EMAIL_SENT_ACTION}, ${EMAIL_NOT_SENT_ACTION}) and m.entity_key = 'billing-email:' || a.id::text)) order by 1`;
      const { failed: lost } = await touchEachFirm(this.d.db, rows.map((r) => r.firm_id));
      return { firms: rows.map((r) => r.firm_id).filter((f) => !lost.has(f.toLowerCase())), unrecorded: lost.size };
    });
    let emailed = 0, failed = unrecorded;
    for (const f of firms) {
      try { const r = await withFirm(f, () => this.sendFor(f)); emailed += r.emailed; if (r.waiting) failed++; } catch (e) { failed++; logPort.error("billing_email_sweep_failed", e, { firmId: f }); }
    }
    // Break m6: a firm whose emails keep failing is not dropped silently: one alert (repeats held back by the alert port).
    if (failed) await currentAlerts().raise("job_stuck", { rule: "R1.91-3.billing-emails", queue: BILLING_EMAILS_QUEUE }).catch(() => undefined);
    return { emailed, failed };
  }

  /** Registers the sweep on PF-14's runner (before it starts). */
  async register(jobs: JobPort) {
    await jobs.handle(BILLING_EMAILS_QUEUE, async () => { await this.sweep(); });
    await jobs.recurring(BILLING_EMAILS_QUEUE, BILLING_EMAILS_CRON, "UTC");
  }
}
