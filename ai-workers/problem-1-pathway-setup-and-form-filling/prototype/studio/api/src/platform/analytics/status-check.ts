// PF-118 part 2 (SA-9-13, SA9-X2): the nightly Business numbers' one line on PF-119's Integrations status page. Working
// after a good night (with its time), Not working after a failed one (its redacted words; integrations' own redaction runs
// again on the thrown words), with the what-to-do line. Reads the run table only.
import type { IntegrationCheck } from "../integrations/checks.ts";
import { STATUS_LABEL, STATUS_WHEN_BROKEN } from "./nightly.ts";

export type LastRun = () => Promise<{ at: Date; ok: boolean; error: string | null } | null>;

export function businessNumbersCheck(lastRun: LastRun): IntegrationCheck {
  return { service: "business-numbers", label: STATUS_LABEL, whenBroken: STATUS_WHEN_BROKEN, run: async () => {
    const r = await lastRun();
    if (!r) return { state: "WORKING", facts: { lastRun: "No night has run yet" } };
    if (!r.ok) throw new Error(`The run of ${r.at.toISOString()} failed: ${r.error ?? "no words kept"}`);
    return { state: "WORKING", facts: { lastRun: r.at.toISOString() } };
  } };
}
