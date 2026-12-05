// PF-118 part 2 (SA-9-13, SA9-X2): the nightly Business numbers' one line on PF-119's Integrations status page. Working
// after a good night (with its time), Not working after a failed one (its redacted words; integrations' own redaction runs
// again on the thrown words), with the what-to-do line. Reads the run table only.
import type { IntegrationCheck } from "../integrations/checks.ts";
import { STATUS_LABEL, STATUS_WHEN_BROKEN, STOPPED_AFTER_MS } from "./nightly.ts";

export type LastRun = () => Promise<{ at: Date; ok: boolean; error: string | null } | null>;

/** `since`: when this server's checks started (a night is not overdue before the job could have run once). */
export function businessNumbersCheck(lastRun: LastRun, now: () => Date, since: Date = now()): IntegrationCheck {
  return { service: "business-numbers", label: STATUS_LABEL, whenBroken: STATUS_WHEN_BROKEN, run: async () => {
    const r = await lastRun();
    // Breaker B8: no finished night for longer than a night and a bit means the job has stopped.
    const last = r?.at ?? since;
    if (now().getTime() - last.getTime() > STOPPED_AFTER_MS) throw new Error(`No night has finished since ${last.toISOString()}: the nightly job has stopped.`);
    if (!r) return { state: "WORKING", facts: { lastRun: "No night has run yet" } };
    if (!r.ok) throw new Error(`The run of ${r.at.toISOString()} failed: ${r.error ?? "no words kept"}`);
    return { state: "WORKING", facts: { lastRun: r.at.toISOString() } };
  } };
}
