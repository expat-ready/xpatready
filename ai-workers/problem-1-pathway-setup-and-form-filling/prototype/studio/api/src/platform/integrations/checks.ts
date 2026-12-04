// PF-119 part 1 (R1.119; SA-8-26, SA-08 §3.2, SA8-D15): the Integrations status page's checks and store. One check per
// outside service the app reaches through a port (the list: adapters.ts, from main's adapter choosers). A check never
// makes a paid call or sends a message (US$0): it reads which adapter is bound and, for a real one, asks the provider a
// free read-only question. Each check has a time limit (Sample: 5 seconds); a check that throws or does not answer in time
// reads Not working with its time and its redacted words, the others still run. One row per service, overwritten (no
// history, no graphs): the last success time stays when a later check fails. PF-14's runner runs them every 5 minutes
// (Sample). Read-only to our staff: GET /api/system/integrations only (system/integrations:view: Owner, Admin, Support).
// Alerting on a red service (SA-8-27) is not in this row.
import type { Prisma } from "@prisma/client";
import type { Db } from "../../core.ts";
import { redact } from "./redact.ts";

export type IntegrationState = "WORKING" | "NOT_WORKING" | "STAND_IN" | "NOT_SET_UP";
/** What a check that answered found: its state and key facts in words. */
export type CheckResult = { state: Exclude<IntegrationState, "NOT_WORKING">; facts: Record<string, string> };
export type IntegrationCheck = {
  service: string; label: string;
  /** Throws (any error) when the service does not work; its message is redacted before it is kept. */
  run(): Promise<CheckResult>;
  /** Shown with Not working, and with Not set up (defaults: tell the engineer). */
  whenBroken?: string; whenNotSetUp?: string;
};
/** The bound list (the feature builds it from the app's configuration; a check's test binds its own). */
export const INTEGRATION_CHECKS = Symbol.for("platform.IntegrationChecks");
/** Sample: each check's time limit and how often the job runs (SA-08 does not set them). */
export const CHECK_LIMIT_MS = 5_000;
export const INTEGRATIONS_QUEUE = "platform.integrations.check";
export const INTEGRATIONS_CRON = "*/5 * * * *";
export const TIMED_OUT = "did not answer in time";

export const STATE_WORDS: Record<IntegrationState, string> = { WORKING: "Working", NOT_WORKING: "Not working", STAND_IN: "Stand-in on this copy", NOT_SET_UP: "Not set up" };
const STAND_IN_WORDS = "This copy uses a stand-in, so nothing reaches the real service. That is expected on a local or demo copy; on a test or live server, tell the engineer.";
const BROKEN_WORDS = "Tell the engineer: the last error says what failed. The next check runs within 5 minutes.";
const NOT_SET_UP_WORDS = "Tell the engineer: this service is not set up on this server.";

type Row = { service: string; state: string; facts: Prisma.JsonValue; checkedAt: Date; lastSuccessAt: Date | null; lastErrorAt: Date | null; lastError: string | null };

export class Integrations {
  constructor(private readonly d: { db: Pick<Db, "platSystemIntegration">; checks: readonly IntegrationCheck[]; now: () => Date; limitMs?: number }) {}

  /** One check within its limit: its answer, or why it is Not working (an error, or no answer in time). */
  private async one(c: IntegrationCheck): Promise<{ ok: true; r: CheckResult } | { ok: false; words: string }> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(TIMED_OUT)), this.d.limitMs ?? CHECK_LIMIT_MS); });
    try { return { ok: true, r: await Promise.race([Promise.resolve().then(() => c.run()), late]) }; }
    catch (e) { return { ok: false, words: redact(e instanceof Error ? e.message : String(e)) }; }
    finally { clearTimeout(timer); }
  }

  /** Every check at once; each row overwritten. A failed check keeps the row's facts and last success time. */
  async runAll(): Promise<{ service: string; state: IntegrationState }[]> {
    const answers = await Promise.all(this.d.checks.map(async (c) => ({ c, a: await this.one(c) })));
    const out: { service: string; state: IntegrationState }[] = [];
    for (const { c, a } of answers) {
      const now = this.d.now();
      if (a.ok) {
        const data = { state: a.r.state, facts: a.r.facts, checkedAt: now, lastSuccessAt: now };
        await this.d.db.platSystemIntegration.upsert({ where: { service: c.service }, create: { service: c.service, ...data }, update: data, select: { service: true } });
        out.push({ service: c.service, state: a.r.state });
      } else {
        const data = { state: "NOT_WORKING", checkedAt: now, lastErrorAt: now, lastError: a.words };
        await this.d.db.platSystemIntegration.upsert({ where: { service: c.service }, create: { service: c.service, facts: {}, ...data }, update: data, select: { service: true } });
        out.push({ service: c.service, state: "NOT_WORKING" });
      }
    }
    return out;
  }

  /** GET /api/system/integrations: one item per service, in the list's order; a service not yet checked says so. */
  async list() {
    const rows = new Map((await this.d.db.platSystemIntegration.findMany() as Row[]).map((r) => [r.service, r]));
    const items = this.d.checks.map((c) => {
      const r = rows.get(c.service);
      if (!r) return { service: c.service, label: c.label, state: null, stateWords: "Not checked yet", facts: {}, checkedAt: null, lastSuccessAt: null, lastError: null, whatToDo: "The first check runs within 5 minutes of the server starting." };
      const state = r.state as IntegrationState;
      const facts = (r.facts && typeof r.facts === "object" && !Array.isArray(r.facts) ? r.facts : {}) as Record<string, string>;
      const whatToDo = state === "WORKING" ? null : state === "NOT_WORKING" ? c.whenBroken ?? BROKEN_WORDS : state === "STAND_IN" ? STAND_IN_WORDS : c.whenNotSetUp ?? NOT_SET_UP_WORDS;
      return { service: c.service, label: c.label, state, stateWords: STATE_WORDS[state], facts, checkedAt: r.checkedAt.toISOString(), lastSuccessAt: r.lastSuccessAt?.toISOString() ?? null,
        lastError: r.lastErrorAt && r.lastError ? { at: r.lastErrorAt.toISOString(), words: r.lastError } : null, whatToDo };
    });
    return { items, readOnly: true as const };
  }
}
