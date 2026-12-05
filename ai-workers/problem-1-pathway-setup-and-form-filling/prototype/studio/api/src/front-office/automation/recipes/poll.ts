// FO-12b (R1.36): live delivery of the events the lead recipes start and end on, and the going-cold scan, as a polling
// publisher over the outbox (module_event), as FO-3c's consultation-agreement poller (booking/consultation-agreement/live.ts).
//   * Every FO_AUTOMATION_POLL_MS (default 2000 ms, Sample) the events after the cursor (module_event.seq) of the types
//     in TYPES are read on the one bypass use RECIPES_POLL_USE (poll.bypass.ts) and each is handed to
//     FrontOfficeRecipes.onEvent as its own firm (withFirm). Starts and ends are safe to repeat (one running run per
//     person and recipe; the new-lead recipe once per lead), so at start the cursor is set a day back.
//   * Every SCAN_EVERY-th run, the firms whose going-cold follow-up is on are listed on the same use and each is scanned
//     as itself (scanGoingCold): the follow-up starts once per mark.
//   * Each firm read in a run is touched once (touchFirms) before any of its rows is handled. Single-flight; it stops on
//     shutdown. A failed event stops the run there and is tried again next run, up to MAX_TRIES, then logged as given
//     up by id and passed.
import type { OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { EVENT } from "../../../../../ports/events.ts";
import { asBypass, touchFirms } from "../../../platform/firm-scope.ts";
import { logPort } from "../../../platform/observability/log.ts";
import { RECIPE } from "./library.ts";
import { RECIPES_POLL_USE } from "./poll.bypass.ts";
import type { FrontOfficeRecipes } from "./service.ts";

/** Sample: how often the outbox is read (ms), and how many runs between going-cold scans (every 5 minutes by default). */
export const recipesPollMs = () => Math.min(3_600_000, Math.max(200, Number(process.env.FO_AUTOMATION_POLL_MS) || 2_000));
export const SCAN_EVERY = 150;
const BATCH = 200, DAY = 24 * 60 * 60_000;
/** Sample: how many runs one failing event is tried in before it is logged as given up and passed. */
export const MAX_TRIES = 5;
export const TYPES = [EVENT.LEAD_CREATED, EVENT.LEAD_CLOSED, EVENT.LEAD_ENGAGED, EVENT.PROSPECT_WON, EVENT.PROSPECT_LOST, EVENT.BOOKING_SCHEDULED, EVENT.BOOKING_NO_SHOW, EVENT.BOOKING_COMPLETED];

export type RecipesPollRun = { events: number; failed: number; scanned: number | null };

export class RecipesPoll implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running: Promise<RecipesPollRun | null> | null = null;
  private cursor: bigint | null = null;
  private runs = 0;
  private readonly tries = new Map<bigint, number>();
  last: RecipesPollRun | null = null;
  constructor(private readonly db: PrismaClient, private readonly svc: FrontOfficeRecipes, private readonly now: () => Date = () => new Date()) {}

  onApplicationBootstrap() { void this.tick(); this.timer = setInterval(() => void this.tick(), recipesPollMs()); this.timer.unref(); }
  async onApplicationShutdown() { if (this.timer) clearInterval(this.timer); this.timer = null; await this.running; }

  tick(scan = false) { if (!this.running) this.running = this.run(scan).finally(() => { this.running = null; }); return this.running; }

  private async run(forceScan: boolean): Promise<RecipesPollRun | null> {
    try {
      const out: RecipesPollRun = { events: 0, failed: 0, scanned: null };
      const touched = new Map<string, Promise<void>>();
      const touch = (firmId: string) => { if (!touched.has(firmId)) touched.set(firmId, touchFirms(this.db, [firmId])); return touched.get(firmId)!; };
      await asBypass(RECIPES_POLL_USE, async () => {
        if (this.cursor === null) {
          const since = new Date(this.now().getTime() - DAY);
          this.cursor = (await this.db.$queryRaw<{ s: bigint | null }[]>`select max(seq) as s from module_event where occurred_at < ${since}`)[0]?.s ?? 0n;
        }
        const rows = await this.db.$queryRaw<{ seq: bigint; firm_id: string; type: string; subject_id: string | null; payload: unknown; occurred_at: Date }[]>`
          select seq, firm_id::text, type, subject_id::text, payload, occurred_at from module_event where seq > ${this.cursor} and type = any(${TYPES}) and firm_id is not null order by seq limit ${BATCH}`;
        for (const e of rows) {
          out.events++;
          try { await touch(e.firm_id); await this.svc.onEvent(e.firm_id, { type: e.type, subjectId: e.subject_id, payload: e.payload, occurredAt: e.occurred_at }); this.tries.delete(e.seq); }
          catch (err) {
            // A failed event is never passed over silently (review round 1, finding 6): the cursor stays before it and the
            // next runs try it again; after MAX_TRIES it is logged as given up, by id, and the poll goes on past it.
            out.failed++;
            const n = (this.tries.get(e.seq) ?? 0) + 1;
            logPort.error(n >= MAX_TRIES ? "fo_automation_event_given_up" : "fo_automation_event_failed", err, { seq: String(e.seq), firmId: e.firm_id, tries: n });
            if (n < MAX_TRIES) { this.tries.set(e.seq, n); break; }
            this.tries.delete(e.seq);
          }
          this.cursor = e.seq;
        }
        if (forceScan || this.runs++ % SCAN_EVERY === 0) {
          const firms = await this.db.$queryRaw<{ firm_id: string }[]>`select firm_id::text from auto_recipe where key = ${RECIPE.GOING_COLD} and "on" order by firm_id`;
          out.scanned = 0;
          for (const f of firms) {
            try { await touch(f.firm_id); out.scanned += (await this.svc.scanGoingCold(f.firm_id)).started; }
            catch (err) { logPort.error("fo_going_cold_scan_failed", err, { firmId: f.firm_id }); }
          }
        }
      });
      this.last = out;
      return out;
    } catch (e) { logPort.error("fo_automation_poll_failed", e, {}); return null; }
  }
}
