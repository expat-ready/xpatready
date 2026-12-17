// BULK-MINOR-L (bulk Minor lane L, runtime and engine, 17 Dec): the rules behind the web half of the lane's Minor fixes,
// kept here without React so `tests/check_bulk_minor_l.ts` reads each one without a server. Each export names its row.

// ---- QA-243
/** QA-243: an address's country as a person reads it, the same in the Agent view and the employer drawer (whose rule
 *  this was): a value stored in lower case ("canada", a Sample employer case's) starts with a capital ("Canada"); a value
 *  that already starts with one ("Netherlands, The", "USA") is kept as written. */
export function countryWords(v: unknown): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
