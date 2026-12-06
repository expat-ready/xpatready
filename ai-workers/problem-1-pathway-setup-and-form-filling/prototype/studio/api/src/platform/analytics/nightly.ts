// PF-118 part 2 (R1.118; SA-9-1, -1a, -4, -5a, -7, -8, -9, -13, -21, -23, -25): the one nightly job that counts the Business
// numbers and writes one snapshot row per number per day. On PF-14's runner at a code constant (NIGHTLY_CRON, America/Toronto). A
// night is tried at most three times (the first try and two retries, SA-9-21 / BR-13), inside the job so the count is
// exact; after the third failure no row is written, the run table keeps the failure with its time and redacted words, and
// the page keeps reading the last good night (`latest`), with that night's "numbers as of" time. Counts only: no person,
// no email, no money amount (SA-9-21, SA-9-25). Demo firms (platform_firm_demo, read at run time) add nothing to any
// number (SA-9-23).
//
// The night counts the day that has just ended in the business time zone (review I1, BR-15): the run at 03:17 on day D writes the rows of day D-1, cut
// off at midnight starting D (the page's "numbers as of"), so the last row of a month covers the whole month.
// Definitions (one each, SA-9-1a; SA-09 v2.5 BR-1, BR-3), for the month of the row's day, up to the cut-off. A firm still
// in set-up (PROVISIONING: a sign-up whose Checkout never finished), abandoned or deleted is in no number (review I3):
//  * active firm: status Active and a live subscription (any not ENDED; on main a cancelled subscription is ENDED) (BR-1);
//  * new firm: out of set-up, and its first subscription began in the month (BR-3: reached Trial or Active in the period);
//  * cancelled firm: billing recorded its subscription moving to ENDED in the month (the firm.subscription_changed event,
//    written once, when the status changes; review I2) and it has no live subscription now, so a firm that cancels and
//    re-subscribes in one month is never both cancelled and active (SA-09 v2.5's edge case);
//  * trial conversion: trials whose trial end fell in the month, and of those the firms now on an Active subscription; the
//    share is converted ÷ ended (worked out on the page, never stored as a money figure);
//  * monthly active users: distinct firm staff whose last sign-in is within the 30 business-zone days before the cut-off
//    (a count only; 30 Toronto days, not 720 hours, breaker round 2 R2-3);
//  * module counts in the month: assessments run (fo_assessment), prospects created (fo_prospect: a lead is fo_lead and
//    is not counted), cases opened (runtime_case), documents uploaded (plat_file), automatic messages sent (an
//    automation step that sent a message: auto_step_run Success with an outbox row);
//  * usage.<feature>: firms that used the feature in the 30 days up to the row's day (SA-9-8).
import type { PrismaClient } from "@prisma/client";
import type { JobPort } from "../../../../ports/jobs.ts";
import { asBypass, touchEachFirm } from "../firm-scope.ts";
import { redact } from "../integrations/redact.ts";
import { logPort } from "../observability/log.ts";
import { ANALYTICS_NIGHTLY_USE } from "./analytics.bypass.ts";
import { BUSINESS_ZONE } from "./zone.ts";

export const NIGHTLY_QUEUE = "platform.analytics.nightly";
/** The business time zone (SA-09 BR-15, SA9-D9), kept in zone.ts (QA-877: the usage port reads it without this file). */
export { BUSINESS_ZONE } from "./zone.ts";
/** The run time, a code constant (SA-9-21): 03:17 every night in the business time zone (Sample), outside the 01:00-03:00
 *  daylight-saving window the jobs port keeps recurring work out of (ports/jobs.ts; review R2-1). */
export const NIGHTLY_CRON = "17 3 * * *";
export const NIGHTLY_ZONE = BUSINESS_ZONE;
/** Breaker B8: with no finished run for this long the job has stopped, and the status line says so. */
export const STOPPED_AFTER_MS = 26 * 3600_000;
/** The first try and two retries (SA-9-21, BR-13). */
export const NIGHTLY_TRIES = 3;
/** Sample: the wait before a retry. */
export const RETRY_WAIT_MS = 60_000;
/** The status page's line (SA-9-13, SA9-X2). */
export const STATUS_LABEL = "Nightly Business numbers";
export const STATUS_WHEN_BROKEN = "The numbers are from the last good night; the job runs again tonight.";

/** Every number the snapshot holds besides usage.<feature> (the migration's check lists the same). */
export const METRICS = ["firms.trial", "firms.active", "firms.payment_hold", "firms.security_lock", "firms.new", "firms.cancelled",
  "trials.ended", "trials.converted", "users.monthly_active", "module.assessments_run", "module.prospects_created",
  "module.cases_opened", "module.documents_uploaded", "module.automatic_messages_sent"] as const;

type Db = Pick<PrismaClient, "$queryRaw" | "$queryRawUnsafe" | "$executeRaw" | "$transaction" | "platformAnalyticsSnapshot" | "platformAnalyticsRun">;
export type Count = { metric: string; value: number };
export type RunOutcome = { written: boolean; ok: boolean; attempts: number; skipped?: true; error?: string };

/** One count query for the whole snapshot; $1 is the cut-off, $2 the business time zone. Demo firms are left out of
 *  every line. */
const COUNTS = `
WITH t AS (SELECT $1::timestamptz AS now, date_trunc('month', ($1::timestamptz - interval '1 microsecond') AT TIME ZONE $2) AT TIME ZONE $2 AS m0,
  ($1::timestamptz AT TIME ZONE $2 - interval '30 days') AT TIME ZONE $2 AS d30, $2::text AS zone),
demo AS (SELECT firm_id FROM platform_firm_demo),
f AS (SELECT p.id, p.status FROM platform_firm p WHERE p.id NOT IN (SELECT firm_id FROM demo) AND p.status NOT IN ('PROVISIONING', 'ABANDONED', 'DELETED')),
live AS (SELECT DISTINCT s.firm_id FROM platform_subscription s, t WHERE s.status <> 'ENDED' AND s.created_at < t.now),
firsts AS (SELECT s.firm_id, min(s.created_at) AS began FROM platform_subscription s GROUP BY s.firm_id),
ended AS (SELECT DISTINCT e.firm_id FROM module_event e, t WHERE e.type = 'firm.subscription_changed' AND e.payload->>'new' = 'ENDED' AND e.occurred_at >= t.m0 AND e.occurred_at < t.now),
trials AS (SELECT DISTINCT s.firm_id FROM platform_subscription s, t WHERE s.trial_ends_at >= t.m0 AND s.trial_ends_at < t.now)
SELECT 'firms.trial' AS metric, count(*)::int AS value FROM f WHERE f.status = 'TRIAL'
UNION ALL SELECT 'firms.active', count(*)::int FROM f WHERE f.status = 'ACTIVE' AND f.id IN (SELECT firm_id FROM live)
UNION ALL SELECT 'firms.payment_hold', count(*)::int FROM f WHERE f.status = 'PAYMENT_HOLD'
UNION ALL SELECT 'firms.security_lock', count(*)::int FROM f WHERE f.status = 'SECURITY_LOCK'
UNION ALL SELECT 'firms.new', count(*)::int FROM f JOIN firsts ON firsts.firm_id = f.id, t WHERE firsts.began >= t.m0 AND firsts.began < t.now
UNION ALL SELECT 'firms.cancelled', count(*)::int FROM f WHERE f.id IN (SELECT firm_id FROM ended) AND f.id NOT IN (SELECT firm_id FROM live)
UNION ALL SELECT 'trials.ended', count(*)::int FROM f WHERE f.id IN (SELECT firm_id FROM trials)
UNION ALL SELECT 'trials.converted', count(*)::int FROM f WHERE f.id IN (SELECT firm_id FROM trials)
  AND EXISTS (SELECT 1 FROM platform_subscription s WHERE s.firm_id = f.id AND s.status = 'ACTIVE')
UNION ALL SELECT 'users.monthly_active', count(DISTINCT st.id)::int FROM platform_staff st, t WHERE st.firm_id IN (SELECT id FROM f)
  AND st.last_sign_in_at >= t.d30 AND st.last_sign_in_at < t.now
UNION ALL SELECT 'module.assessments_run', count(*)::int FROM fo_assessment x, t WHERE x.firm_id IN (SELECT id FROM f) AND x.created_at >= t.m0 AND x.created_at < t.now
UNION ALL SELECT 'module.prospects_created', count(*)::int FROM fo_prospect x, t WHERE x.firm_id IN (SELECT id FROM f) AND x.created_at >= t.m0 AND x.created_at < t.now
UNION ALL SELECT 'module.cases_opened', count(*)::int FROM runtime_case x, t WHERE x.firm_id IN (SELECT id FROM f) AND x.created_at >= t.m0 AND x.created_at < t.now
UNION ALL SELECT 'module.documents_uploaded', count(*)::int FROM plat_file x, t WHERE x.firm_id IN (SELECT id FROM f) AND x.created_at >= t.m0 AND x.created_at < t.now
UNION ALL SELECT 'module.automatic_messages_sent', count(*)::int FROM msg_outbox o, t WHERE o.firm_id IN (SELECT id FROM f)
  AND o.sent_at >= t.m0 AND o.sent_at < t.now AND EXISTS (SELECT 1 FROM auto_step_run x WHERE x.firm_id = o.firm_id AND x.outbox_id = o.id)
UNION ALL SELECT 'usage.' || u.feature, count(DISTINCT u.firm_id)::int FROM platform_feature_usage u, t WHERE u.firm_id IN (SELECT id FROM f)
  AND u.day >= (t.now AT TIME ZONE t.zone)::date - 30 AND u.day < (t.now AT TIME ZONE t.zone)::date GROUP BY u.feature`;
/** The run's cut-off (midnight in the business time zone starting the run's day) and the row's day (the day before). */
const CUT = `SELECT date_trunc('day', $1::timestamptz AT TIME ZONE $2) AT TIME ZONE $2 AS cut, (date_trunc('day', $1::timestamptz AT TIME ZONE $2) - interval '1 day')::date::text AS day`;

const dayOf = (at: Date) => at.toISOString().slice(0, 10);   // utc-day: a @db.Date column arrives as UTC midnight; its ISO date is the stored (Toronto) day

export class NightlyNumbers {
  constructor(private readonly d: { db: Db; now: () => Date; waitMs?: number; sleep?: (ms: number) => Promise<void>;
    /** A test's hook: runs before each try's counting (a throw fails that try). */
    beforeTry?: (attempt: number) => void | Promise<void> }) {}

  /** The numbers as of the cut-off `now` (counts only; everything before it). */
  async count(now: Date): Promise<Count[]> {
    const rows = await this.d.db.$queryRawUnsafe<Count[]>(COUNTS, now.toISOString(), BUSINESS_ZONE);
    return rows.map((r) => ({ metric: r.metric, value: Number(r.value) }));
  }

  /** One night: skipped when the day already has its rows (one row per number per day); else up to three tries, the rows
   *  and the run's outcome written in one transaction by the try that succeeds (breaker B7); two runs at once are ordered
   *  by a lock, and the second finds the rows there (breaker B5). Never throws to the runner (breaker B8). */
  async run(): Promise<RunOutcome> {
    const startedAt = this.d.now();
    try {
      return await asBypass(ANALYTICS_NIGHTLY_USE, () => this.night(startedAt));
    } catch (e) {
      logPort.error("analytics_nightly_not_started", e);
      return { written: false, ok: false, attempts: 0, error: redact(e instanceof Error ? e.message : String(e)).slice(0, 500) };
    }
  }

  private async night(startedAt: Date): Promise<RunOutcome> {
    // The row is the day that has just ended; its cut-off, midnight starting the run's day (business time zone), is its
    // "numbers as of".
    const [{ cut, day }] = await this.d.db.$queryRawUnsafe<{ cut: Date; day: string }[]>(CUT, startedAt.toISOString(), BUSINESS_ZONE);
    const dayDate = new Date(`${day}T00:00:00Z`);
    if (await this.d.db.platformAnalyticsSnapshot.count({ where: { day: dayDate } }) > 0) return { written: false, ok: true, attempts: 0, skipped: true as const };
    const run = await this.d.db.platformAnalyticsRun.create({ data: { day: dayDate, startedAt }, select: { id: true } });
    let error = "";
    for (let attempt = 1; attempt <= NIGHTLY_TRIES; attempt++) {
      if (attempt > 1) await (this.d.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))))(this.d.waitMs ?? RETRY_WAIT_MS);
      try {
        await this.d.beforeTry?.(attempt);
        // PF-12b: the count reads every firm's rows (demo and set-up firms are read to be left out), so every firm gets its
        // platform.bypass line first; a firm whose line cannot be written fails the try (fresh review F2).
        const firms = await this.d.db.$queryRaw<{ id: string }[]>`SELECT id::text AS id FROM platform_firm ORDER BY id`;
        const { error: notRecorded } = await touchEachFirm(this.d.db, firms.map((f) => f.id));
        if (notRecorded) throw notRecorded;
        const counts = await this.count(cut);
        const wrote = await this.d.db.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('platform.analytics.nightly'))`;
          const there = await tx.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM plat_system_analytics_snapshot WHERE day = ${day}::date`;
          if (there[0].n === 0) for (const c of counts) await tx.$executeRaw`INSERT INTO plat_system_analytics_snapshot (day, metric, value, as_of) VALUES (${day}::date, ${c.metric}, ${c.value}, ${cut})`;
          await tx.platformAnalyticsRun.update({ where: { id: run.id }, data: { attempts: attempt, ok: true, finishedAt: this.d.now() } });
          return there[0].n === 0;
        });
        return { written: wrote, ok: true, attempts: attempt };
      } catch (e) {
        error = redact(e instanceof Error ? e.message : String(e)).slice(0, 500);
        logPort.error("analytics_nightly_try_failed", e, { attempt });
      }
    }
    await this.d.db.platformAnalyticsRun.update({ where: { id: run.id }, data: { attempts: NIGHTLY_TRIES, ok: false, error, finishedAt: this.d.now() } });
    return { written: false, ok: false, attempts: NIGHTLY_TRIES, error };
  }

  /** The newest good night's rows and their "numbers as of" time (the page reads only this; SA-9-24). */
  async latest(): Promise<{ day: string; asOf: string; numbers: Count[] } | null> {
    const last = await this.d.db.platformAnalyticsSnapshot.findFirst({ orderBy: { day: "desc" }, select: { day: true } });
    if (!last) return null;
    const rows = await this.d.db.platformAnalyticsSnapshot.findMany({ where: { day: last.day }, orderBy: { metric: "asc" } });
    return { day: dayOf(last.day), asOf: rows[0].asOf.toISOString(), numbers: rows.map((r) => ({ metric: r.metric, value: r.value })) };
  }

  /** The status page's check (PF-119): Working after a good night, Not working (its redacted words) after a failed one. */
  async lastRun(): Promise<{ at: Date; ok: boolean; error: string | null } | null> {
    const r = await this.d.db.platformAnalyticsRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { startedAt: "desc" }, select: { startedAt: true, ok: true, error: true } });
    return r ? { at: r.startedAt, ok: r.ok, error: r.error } : null;
  }

  /** Registers the nightly job (before the runner starts). Its own tries are the retries: it never throws to the runner. */
  async register(jobs: JobPort) {
    await jobs.handle(NIGHTLY_QUEUE, async () => { await this.run(); });
    await jobs.recurring(NIGHTLY_QUEUE, NIGHTLY_CRON, NIGHTLY_ZONE);
  }
}
