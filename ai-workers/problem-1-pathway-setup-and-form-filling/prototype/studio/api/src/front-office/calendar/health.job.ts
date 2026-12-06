// FO-3s4 (3), (4) (R1.43; AG-4-43, AG-16-16): the calendar health check, every 10 minutes on PF-14's runner.
//   * Each connection is checked with CalendarPort.health (one cheap call): CONNECTED, DEGRADED (no answer in time:
//     bookings unchanged) or FAILED (the provider refused the token).
//   * A FAILED connection whose person has not been told yet gets ONE email (MailPort, the same words in the person's
//     language of the product) and ONE home item (NotificationPort, kind calendar-disconnected, opening My account →
//     Calendar), and `broken_notified_at` is set in the same transaction, so the next check tells no one again. A busy
//     read or event write that found the token revoked first leaves the telling to this check (it marks FAILED only).
//     From then on nothing reads or writes that calendar (CalendarConnections.usable); reconnecting clears the mark.
//   * A deactivated person's connection is dropped here (its tokens deleted, FO-3s4 (4)).
// Under PF-12's walls the list is read on its declared bypass use (health.bypass.ts, firm and connection ids only) and
// each connection is checked as its own firm.
import type { PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { healthAfter, type CalendarHealth as Health } from "../../../../ports/calendar.port.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { JobPort } from "../../../../ports/jobs.ts";
import type { MailPort } from "../../../../ports/mail.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../../platform/firm-scope.ts";
import { SYSTEM_REPLY_TO } from "../../platform/identity/session/mail.ts";
import { mailIn } from "../../platform/messages/send/mail.ts";
import type { CalendarConnections } from "./connections.ts";
import { CALENDAR_HEALTH_BYPASS } from "./health.bypass.ts";

export const CALENDAR_HEALTH_QUEUE = "front_office.calendar_health", CALENDAR_HEALTH_CRON = "*/10 * * * *";
const ACTOR = "system:calendar-health";
export const BROKEN_MAIL = {
  subject: "Your calendar needs reconnecting",
  text: (url: string) => `Expat Ready can no longer read or write your calendar: the connection was refused.\n\nUntil you reconnect it, your booking times use your Expat Ready hours only, and new bookings are not added to your calendar.\n\nTo reconnect, sign in and open My account, Calendar: ${url}/account/calendar`,
};

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export type HealthDeps = { db: PrismaClient; connections: CalendarConnections; clock: ClockPort; audit: AuditPort<Tx>; mail?: MailPort | null; notifications?: NotificationPort<Tx> | null; appUrl: string; warn?: (m: string) => void };

export class CalendarHealthCheck {
  constructor(private readonly d: HealthDeps) {}

  async register(jobs: Pick<JobPort, "handle" | "recurring">) {
    await jobs.handle(CALENDAR_HEALTH_QUEUE, async () => { await this.run(); });
    await jobs.recurring(CALENDAR_HEALTH_QUEUE, CALENDAR_HEALTH_CRON, "UTC");
  }

  /** One run over every firm's connections, each as its own firm. Returns the count checked. */
  async run(): Promise<{ checked: number; failed: number }> {
    const list = await asBypass(CALENDAR_HEALTH_BYPASS, async () => {
      const all = await this.d.db.foCalendarConnection.findMany({ select: { firmId: true, id: true }, orderBy: [{ firmId: "asc" }, { id: "asc" }] });
      const { failed } = await touchEachFirm(this.d.db, all.map((a) => a.firmId));
      return all.filter((a) => !failed.has(a.firmId.toLowerCase()));
    });
    let checked = 0, failed = 0;
    for (const c of list) {
      const firmId = firmScope(c.firmId).firmId;
      try { await withFirm(firmId, () => this.checkOne(firmId, c.id)); checked++; }
      catch (e) { failed++; (this.d.warn ?? console.warn)(`calendar health check failed for a connection: ${e instanceof Error ? e.name : "error"}`); }
    }
    return { checked, failed };
  }

  /** One connection (in its firm's scope). */
  async checkOne(firmId: string, connectionId: string): Promise<Health | "DROPPED" | null> {
    const db = this.d.db;
    const row = await db.foCalendarConnection.findFirst({ where: firmScope(firmId, { id: connectionId }), include: { staff: { select: { status: true, email: true } } } });
    if (!row) return null;
    if (row.staff.status !== "ACTIVE") { await this.d.connections.disconnect(db, firmId, row.staffId, ACTOR, "deactivated"); return "DROPPED"; }
    let h: Health, conn;
    try { conn = this.d.connections.conn(row); } catch { conn = null; }   // tokens that no longer open (a retired key) are a broken connection too
    if (!conn) h = "FAILED";
    else {
      // Review N2 (round 1): only a refusal is a break (healthAfter: REVOKED → FAILED, TIMEOUT → DEGRADED); any other
      // error (a network blip) keeps the status it had, so it never sends the break email.
      try { h = await this.d.connections.d.calendar.health(conn); }
      catch (e) { h = healthAfter(e, row.status); }
    }
    const now = this.d.clock.now();
    if (h !== "FAILED" || row.brokenNotifiedAt) {
      // Review I2 (round 1): anything but FAILED ends the break, so the next break is new and told again (AG-16-16 rule 3).
      // Fresh review I3: only while the row still holds the tokens this check read (a reconnect meanwhile wins).
      const n = await db.foCalendarConnection.updateMany({ where: firmScope(firmId, { id: row.id, tokenCredential: row.tokenCredential }), data: { status: h, lastCheckedAt: now, ...(h !== "FAILED" ? { brokenNotifiedAt: null } : {}) } });
      if (n.count !== 1) return null;
      if (h !== row.status) this.d.connections.forget(firmId, row.staffId);
      // Break m3 (round 1): back from a break without a reconnect, the bookings missed meanwhile are written now.
      if (row.status === "FAILED" && h !== "FAILED" && this.d.connections.d.resync) {
        try { await this.d.connections.d.resync(firmId, row.staffId); } catch (e) { (this.d.warn ?? console.warn)(`resync after recovery failed: ${e instanceof Error ? e.name : "error"}`); }
      }
      return h;
    }
    // A new break: one email and one home item, marked in the same transaction (AG-16-16 rules 2-4, AG-4-43).
    let dispatch: (() => Promise<void>) | null = null;
    await db.$transaction(async (tx) => {
      const n = await tx.foCalendarConnection.updateMany({ where: firmScope(firmId, { id: row.id, brokenNotifiedAt: null, tokenCredential: row.tokenCredential }), data: { status: "FAILED", lastCheckedAt: now, brokenNotifiedAt: now } });
      if (n.count !== 1) return;   // told by a check running at the same time, or reconnected meanwhile (fresh review I3)
      await this.d.notifications?.notify(tx, { staffId: row.staffId }, NOTIFICATION_KIND.CALENDAR_DISCONNECTED, { kind: "calendar-connection", id: row.id });
      await this.d.audit.record(tx, { firmId, actor: ACTOR, action: "calendar.broke", entity: "fo_calendar_connection", entityKey: row.staffId, summary: "A calendar connection was refused by its provider; the person was told once.",
        detail: { staffId: row.staffId, provider: row.provider }, before: { status: row.status }, after: { status: "FAILED" } });
      if (this.d.mail) {
        try { dispatch = (await mailIn(this.d.mail, tx, { firmId, to: row.staff.email, replyTo: SYSTEM_REPLY_TO, class: "SERVICE", person: { kind: "STAFF", id: row.staffId }, templateKey: "front_office.calendar_disconnected",
          idempotencyKey: `calendar-break:${row.id}:${now.getTime()}`, subject: BROKEN_MAIL.subject, text: BROKEN_MAIL.text(this.d.appUrl) })).dispatch; }
        catch (e) { (this.d.warn ?? console.warn)(`calendar break email not sent: ${e instanceof Error ? e.name : "error"}`); }
      }
    });
    this.d.connections.forget(firmId, row.staffId);
    if (dispatch) await (dispatch as () => Promise<void>)();
    return "FAILED";
  }
}
