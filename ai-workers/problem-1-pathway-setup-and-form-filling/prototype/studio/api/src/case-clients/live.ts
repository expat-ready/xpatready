// CS-K1 part 2 (Build Lead C (4)'s ruling 2 of 20 Nov): live delivery of `prospect.won` to the case side, a polling
// publisher over the outbox (Transactional Outbox, polling-publisher variant). At app start, and then every
// PROSPECT_WON_POLL_MS (default 10000 ms, Sample), FO-8's catch-up runs (prospect-won.ts catchUpProspectsWon): the due
// prospects are listed on the one bypass use `cases.prospect-won.catch-up`, and each is made a client as its own firm
// (withFirm), never on the bypass. Single-flight: a run never starts while the last one is still going; it stops on
// shutdown. A prospect that fails is logged by id and the poll goes on. The case side reads the outbox only: no import
// from the front office, no in-process call from it. While the job runner runs, each run queues the client-link job
// (client-link.ts) of each firm with a client still waiting, keyed on its oldest one (so once per waiting set; a job
// that fails a client throws, and pg-boss retries it); with none waiting, the link check is validated once. When PF-14's JobPort gets a schedule
// finer than a minute, a later row moves the poll onto it (its cron is minute-level, so not now).
import { Inject, Injectable, Optional, type OnApplicationBootstrap, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { FO_PERSON_PORT, type FoPersonPort } from "../../../ports/fo-person.ts";
import { Db, Workspace } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { asBypass, touchEachFirm, touchFirms, withFirm } from "../platform/firm-scope.ts";
import { LINK_WAITING_USE } from "./client-link.bypass.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { linkFirmClients, LINK_JOB, linkJobKey } from "./client-link.ts";
import { CATCH_UP_USE, catchUpProspectsWon, type WonCatchUp } from "./prospect-won.ts";
import { logPort } from "../platform/observability/log.ts";
import { dbRuleOf } from "../platform/observability/redact.ts";

export { CATCH_UP_USE };   // review r2 R2-2: one name, prospect-won.ts's (its command uses it too)
/** Sample: how often the outbox is read (ms). */
export const pollMs = () => Math.min(3_600_000, Math.max(200, Number(process.env.PROSPECT_WON_POLL_MS) || 10_000));   // breaker F7
/** Sample: how often, at most, the clients waiting for their link are listed across firms (ms; CS-W3 part 4). Each listing
 *  writes one platform.bypass line per firm with a waiting client, so it runs on the first poll and then at most this
 *  often, never every poll (the deadline sweeps' ten minutes; never under a minute, breaker m3). */
export const linkCheckMs = () => Math.min(86_400_000, Math.max(60_000, Number(process.env.CASE_CLIENT_LINK_CHECK_MS) || 600_000));   // breaker m3: at least a minute

/** PF-12b (QA-499, P-607): how one run takes each due prospect. The list read crossed firms on CATCH_UP_USE, so each firm
 *  with a prospect tried this run gets its platform.bypass line once a run (its own transaction), before any of its
 *  clients is made as that firm (withFirm); a firm whose line cannot be written is not taken in: its prospects fail.
 *  `backoff` (the poller's, kept across runs; break M1 of 20 Nov): a prospect that failed is not tried again, and so
 *  writes no line, until its wait is over; the wait doubles from one poll to at most an hour (about 33 lines a day for a
 *  prospect that never succeeds, not one each poll). A prospect that succeeds leaves the backoff. */
export type WonBackoff = Map<string, { until: number; wait: number }>;
export const BACKOFF_MAX_MS = 3_600_000;
export function touchedEach(db: PrismaClient, backoff: WonBackoff = new Map(), now: () => number = Date.now, firstWait: number = pollMs()) {
  const lined = new Map<string, Promise<void>>();
  return async <T,>(firmId: string, fn: () => Promise<T>, prospectId: string): Promise<T | null> => {
    const key = `${firmId}:${prospectId}`, held = backoff.get(key);
    if (held && held.until > now()) return null;
    if (!lined.has(firmId)) lined.set(firmId, touchFirms(db, [firmId]));
    try {
      await lined.get(firmId)!;
      const r = await withFirm(firmId, fn);
      backoff.delete(key);
      return r;
    } catch (e) {
      const wait = held ? Math.min(BACKOFF_MAX_MS, held.wait * 2) : Math.min(BACKOFF_MAX_MS, firstWait);
      backoff.set(key, { until: now() + wait, wait });
      throw e;
    }
  };
}

export class ProspectWonPoll implements OnModuleInit, OnApplicationBootstrap, OnApplicationShutdown {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running: Promise<void> | null = null;
  private validated = false;
  /** When the waiting clients were last listed (CS-W3 part 4: linkCheckMs). */
  private linkChecked = 0;
  /** PF-12b: failed prospects wait before their next try (touchedEach). */
  private readonly backoff: WonBackoff = new Map();
  /** The last run's result (a test reads it). */
  last: WonCatchUp | null = null;
  constructor(private readonly db: Db, private readonly ws: Workspace, private readonly foPerson: FoPersonPort<Prisma.TransactionClient>, private readonly jobs?: PlatformJobs) {}

  async onModuleInit() {
    await this.jobs?.handle(LINK_JOB, async (job) => {
      const r = await linkFirmClients(this.db, this.foPerson, job.firmId!);
      if (r.failed.length) throw new Error(`CS-K1: ${r.failed.length} client(s) not linked: ${r.failed.map((f) => f.clientId).join(", ")}`);   // retried
    });
  }
  onApplicationBootstrap() { this.tick(); this.timer = setInterval(() => this.tick(), pollMs()); this.timer.unref(); }
  async onApplicationShutdown() { if (this.timer) clearInterval(this.timer); this.timer = null; await this.running; }

  /** RESET-CASE-CLIENT (Lead 3 on #7229): while held, no run starts (tick() does nothing). */
  private holds = 0;
  /** RESET-CASE-CLIENT (Lead 3 on #7229, round 2): the demo reset holds the poll while it deletes the case side and the
   *  workspace, so no run can make a client in a workspace being deleted. It waits for a run already going (which then
   *  wrote, if at all, before the reset's own deletes), runs `fn` with no run starting meanwhile, and lets the next tick
   *  run after it (in the fresh workspace). Holds nest; the poll runs again once the last is released, even if `fn` throws. */
  async hold<T>(fn: () => Promise<T>): Promise<T> {
    this.holds++;
    try { await this.running; return await fn(); } finally { this.holds--; }
  }

  /** One run, unless one is still going (single-flight) or the poll is held (hold). */
  tick(): Promise<void> { if (this.holds) return Promise.resolve(); if (!this.running) this.running = this.run().finally(() => { this.running = null; }); return this.running; }

  private async run() {
    try {
      const deps = { workspaceId: await this.ws.id(), foPerson: this.foPerson, audit: auditEvent };
      // The outbox is walled (PF-12): only its read crosses firms; case_client is the case side's own table (review m7).
      this.last = await asBypass(CATCH_UP_USE, () => catchUpProspectsWon(this.db, deps, touchedEach(this.db, this.backoff)));
      if (this.last.failed.length) console.warn(`FO-8: ${this.last.failed.length} won prospect(s) not taken in: ${this.last.failed.map((f) => f.prospectId).join(", ")}`);
      if (!this.jobs?.runner.started || Date.now() - this.linkChecked < linkCheckMs()) return;
      // Breaker m2 (kept on purpose): the time is kept before the listing, so a listing or a queueing that fails waits for
      // the next check too; retried every poll, it would write each firm's line every 10 s again.
      this.linkChecked = Date.now();
      // CS-W3 part 4: case_client is walled and this poll runs in no firm, so the waiting clients of every firm are listed
      // on their own declared use (firm and client ids only), each such firm's platform.bypass line written first; a firm
      // whose line failed is skipped and logged, the others are queued, then the run fails (P-607; as the deadline sweeps).
      const waiting = await asBypass(LINK_WAITING_USE, async () => {
        const rows = await this.db.caseClient.findMany({ where: { firmId: { not: null }, foPersonId: null, foCompanyId: null }, distinct: ["firmId"], orderBy: [{ firmId: "asc" }, { clientNumber: "asc" }], select: { firmId: true, id: true } });
        const { failed, error } = await touchEachFirm(this.db, rows.map((c) => c.firmId!));
        for (const f of failed) logPort.warn("case_clients_link_firm_skipped", { firmId: f, reason: "bypass_not_recorded" });
        return { all: rows.length, rows: rows.filter((c) => !failed.has(c.firmId!.toLowerCase())), error };
      });
      for (const c of waiting.rows) await this.jobs.enqueue(LINK_JOB, {}, { key: linkJobKey(c.firmId!, c.id), firmId: c.firmId! });
      if (waiting.error) throw waiting.error;
      if (!waiting.all && !this.validated) this.validated = (await this.db.$queryRaw<{ v: boolean }[]>`select case_client_validate_link_check() as v`)[0].v;   // review m3
    } catch (e) { logPort.error("won_prospect_poll_failed", e, { rule: dbRuleOf(e) }); }
  }
}
// Decorators as calls (this folder is outside api/tsconfig.json's decorator files, as web-address/routes.ts).
Injectable()(ProspectWonPoll);
[Db, Workspace, FO_PERSON_PORT, PlatformJobs].forEach((token, i) => Inject(token)(ProspectWonPoll, undefined, i));
Optional()(ProspectWonPoll, undefined, 3);
