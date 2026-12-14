// QA-347 (C8.3 BR-2, BR-4): the representative's review checklist in true words. Pure, so
// tests/check_minor_batch_s3.ts runs it without a browser.
import type { ReviewCheckView } from "../../../contracts/runtime.ts";

/** QA-347 (C8.3 BR-2, BR-4): a ticked checklist item whose own live state says otherwise is shown as contradicting it:
 *  "All required documents verified" while fewer were verified when sent; "No open critical warnings" while some are
 *  open now. The tick stays the representative's word; Ready to file still guards the filing (C7.6). */
export function contradicts(k: Pick<ReviewCheckView, "key" | "live" | "live_now">): string | null {
  const num = (x: unknown) => (typeof x === "number" ? x : null);
  if (k.key === "default:documents" && k.live) {
    const v = num(k.live.verified), r = num(k.live.required);
    if (v !== null && r !== null && v < r) return `Ticked, but ${v} of ${r} required documents were verified when the filing was sent.`;
  }
  if (k.key === "default:no_critical" && k.live_now) {
    const o = num(k.live_now.open);
    if (o) return `Ticked, but ${o} critical warning${o === 1 ? " is" : "s are"} open now.`;
  }
  return null;
}
/** QA-347: the filing's review rounds, each named as a round ("Round 1, approved · Round 2, sent back"), never a bare
 *  number beside a status that reads like a count ("1 approved · 2 approved"). */
export const roundsWords = (history: { filing_round: number; status: string }[]) =>
  `Rounds of this filing: ${history.map((h) => `Round ${h.filing_round}, ${h.status.replace(/_/g, " ")}`).join(" · ")}`;
