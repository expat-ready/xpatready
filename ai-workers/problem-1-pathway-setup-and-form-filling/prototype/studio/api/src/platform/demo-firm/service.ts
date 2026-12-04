// PF-118 part 1 (R1.118; SA-2-40, SA-9-23): the Demo firm marker. A demo firm is left out of every Business number
// (part 2 reads platform_firm_demo at run time). Only our staff holding system/firm:edit (the Platform Owner and the
// Admin: SA-07 Appendix A's Firms row that edits a firm record) set or clear it, each with a written reason; the firm's
// own users never can (a firm session is refused on /api/system by PF-4s's guard, and the database grants a firm's role no
// write on the table).
//   * Set: only while the firm's live subscription is on an Internal ($0) plan (Sample reading: both prices 0 or empty;
//     main has no plan coded Internal). Already marked: 409.
//   * Clear: the marker goes; the firm counts again from the next nightly run.
//   * A marked firm never moves to a paid plan: refused in words by PF-16's plan change (409 DEMO_FIRM, billing/plan-change/service.ts) and, on every path that writes plan_id, by the database (trigger
//     platform_subscription_demo_paid, migration 20261204124500_shared__pf118_demo_firm).
//   * Each: one audit line on the firm's chain (actor ourstaff:<id>, before and after; the reason stays on our console's own
//     line, as PF-27's lock keeps the firm's trail neutral), our console's line (ALLOWED in the change's transaction, or
//     REFUSED with its code), and the firm's platform.bypass line, in one transaction.
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { Db } from "../../core.ts";
import { asBypass, touchFirm } from "../firm-scope.ts";
import { parseInput } from "../http/input.ts";
import { problem } from "../identity/keys.ts";
import type { SystemIdentity } from "../system-identity/service.ts";
import type { SystemStaffContext } from "../system-identity/keys.ts";
import { ReasonBody, type CallLine } from "../system-identity/staff.ts";
import { DEMO_FIRM } from "./demo-firm.bypass.ts";

type Tx = Prisma.TransactionClient;
/** SA-07 Appendix A, Firms: "Create firms · sign-up links · edit contact, address, billing email, web address" (Own, Adm). */
export const FIRM_EDIT_KEY = "system/firm:edit";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (): never => problem(404, "Not found", "No such firm.", { code: "NOT_FOUND" });
export type DemoView = { firmId: string; demo: boolean; reason?: string; setAt?: string };

import { isFreePlan } from "./plan.ts";
export { isFreePlan };

export class DemoFirms {
  constructor(private readonly d: { db: Db; identity: Pick<SystemIdentity, "audit">; audit: AuditPort<Tx>; now: () => Date }) {}

  /** One change: the firm row FOR NO KEY UPDATE, the change, the firm's line, our console's line, in one transaction; a
   *  refusal writes our console's REFUSED line (the guard leaves the line to the change, SystemChange). */
  private async change(line: CallLine, rawId: string, body: unknown, fn: (tx: Tx, id: string) => Promise<DemoView>): Promise<DemoView> {
    try {
      if (typeof rawId !== "string" || !UUID.test(rawId)) notFound();
      parseInput(ReasonBody, body ?? {});   // strict: the reason only (PF-28)
      const id = rawId.toLowerCase();
      return await asBypass(DEMO_FIRM, () => this.d.db.$transaction(async (tx) => {
        // Review r2 I4: billing's lock first, as PF-27 (firm-lock/service.ts:58): the billing webhook takes it before the
        // subscription and the firm row, so taking the firm row first here could deadlock against it.
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`plat_billing:${id}`}))`;
        const [f] = await tx.$queryRaw<{ id: string }[]>`select id::text from platform_firm where id = ${id}::uuid for no key update`;
        if (!f) return notFound();
        // Break M1: never while PF-16's plan change for this firm is in flight (it holds this lock through Stripe's charge
        // and its own write), and a plan change waits for no marker: whichever comes second is refused in words.
        const [l] = await tx.$queryRaw<{ ok: boolean }[]>`select pg_try_advisory_xact_lock(hashtext(${`plan-change:${id}`})) as ok`;
        if (!l?.ok) problem(409, "A plan change is in progress", "This firm's plan is being changed right now. Nothing was changed: try again in a minute.", { code: "PLAN_CHANGE_IN_PROGRESS" });
        await touchFirm(tx, id);
        const v = await fn(tx, id);
        await this.d.identity.audit({ ...line, target: { ...line.target, firmId: id, demo: v.demo }, outcome: "ALLOWED", code: null }, tx);
        return v;
      }));
    } catch (e) {
      await this.d.identity.audit({ ...line, outcome: "REFUSED", code: (e as { response?: { code?: string } })?.response?.code ?? "ERROR" });
      throw e;
    }
  }

  /** POST /api/system/firms/:id/demo { reason }. */
  set(c: SystemStaffContext, line: CallLine, rawId: string, body?: unknown): Promise<DemoView> {
    return this.change(line, rawId, body, async (tx, id) => {
      if (await tx.platformFirmDemo.findUnique({ where: { firmId: id }, select: { firmId: true } })) problem(409, "Already a demo firm", "This firm is already marked Demo. Nothing was changed.", { code: "ALREADY_DEMO" });
      // Break M2: a plan write in flight on this firm's subscription commits first; its committed plan is then judged here.
      await tx.$queryRaw`select 1 from platform_subscription where firm_id = ${id}::uuid for share`;
      const sub = await tx.platformSubscription.findFirst({ where: { firmId: id, status: { not: "ENDED" } }, orderBy: { createdAt: "desc" }, select: { plan: { select: { name: true, monthlyPriceCents: true, yearlyPriceCents: true, stripeMonthlyPrice: true, stripeYearlyPrice: true } } } });
      if (!sub || !isFreePlan(sub.plan)) problem(409, "Not on an Internal plan", `A firm is marked Demo only while it is on an Internal ($0) plan${sub ? `; this firm is on ${sub.plan.name}` : "; this firm has no live plan"}. Nothing was changed.`, { code: "DEMO_NEEDS_INTERNAL_PLAN" });
      const now = this.d.now(), reason = line.reason ?? "";
      await tx.platformFirmDemo.create({ data: { firmId: id, reason, setBy: `ourstaff:${c.staffId}`, setAt: now }, select: { firmId: true } });
      await this.d.audit.record(tx, { firmId: id, actor: `ourstaff:${c.staffId}`, action: "platform.firm.demo_marked", entity: "platform_firm", entityKey: id,
        summary: "ExpatReady marked the firm as a demo firm (left out of platform analytics)", detail: { demo: true }, before: { demo: false }, after: { demo: true } });
      return { firmId: id, demo: true, reason, setAt: now.toISOString() };
    });
  }

  /** POST /api/system/firms/:id/demo/clear { reason }. */
  clear(c: SystemStaffContext, line: CallLine, rawId: string, body?: unknown): Promise<DemoView> {
    return this.change(line, rawId, body, async (tx, id) => {
      const gone = await tx.platformFirmDemo.deleteMany({ where: { firmId: id } });
      if (!gone.count) problem(409, "Not a demo firm", "This firm is not marked Demo. Nothing was changed.", { code: "NOT_DEMO" });
      await this.d.audit.record(tx, { firmId: id, actor: `ourstaff:${c.staffId}`, action: "platform.firm.demo_cleared", entity: "platform_firm", entityKey: id,
        summary: "ExpatReady cleared the firm's Demo marker (counted in platform analytics again)", detail: { demo: false }, before: { demo: true }, after: { demo: false } });
      return { firmId: id, demo: false };
    });
  }
}
