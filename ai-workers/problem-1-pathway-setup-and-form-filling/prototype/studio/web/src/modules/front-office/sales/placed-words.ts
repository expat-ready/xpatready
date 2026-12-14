/** QA-620: why an arriving lead has its owner, read from the arrival's own audit words (sales/arrival.ts placedWords):
 *  the rule that placed it and with whom, by name; or why it was left in Unassigned leads. Nothing when no rule acted. */
const PLACED_RULE = /, assigned to staff ([0-9a-f-]{36}) by (the default owner rule|round robin)/i, PLACED_HOST = /, owned by the booking's host, staff ([0-9a-f-]{36})/i, PLACED_NONE = /, left in Unassigned leads: ([^.]+)/;
export function placedOf(summary: string, nameOf: (id: string) => string): string {
  const r = PLACED_RULE.exec(summary), h = PLACED_HOST.exec(summary), u = PLACED_NONE.exec(summary);
  if (r) return `; ${r[2] === "round robin" ? "the round-robin rule" : "the default owner rule"} gave it to ${nameOf(r[1].toLowerCase())}`;
  if (h) return `; given to the booking's host, ${nameOf(h[1].toLowerCase())}`;
  return u ? `; left in Unassigned leads: ${u[1]}` : "";
}
