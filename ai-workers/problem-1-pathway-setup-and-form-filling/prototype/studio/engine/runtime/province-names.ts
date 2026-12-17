// QA-1143 (EXPERIENCE §5, plain words; P-473 (2)): IRCC's forms list Canada's provinces and territories by their two-letter
// abbreviations ("AB", "BC" … "YT": IMM 5257's education, employment and previous-residence lists). A person picks a
// name, so a list made only of these abbreviations is offered by the names. The names as the Government of Canada writes
// them in its table of provinces and territories (the same 13 rows and names as api/src/client-money/tax/canada-gst-hst.ts,
// read at source 2026-11-22: https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate/calculator.html).
// The stored answer stays the form's own code: only the words a person reads change. Pure: no database, no AI (US$0).
export const PROVINCE_NAMES: Readonly<Record<string, string>> = Object.freeze({ AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick",
  NL: "Newfoundland and Labrador", NT: "Northwest Territories", NS: "Nova Scotia", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec",
  SK: "Saskatchewan", YT: "Yukon" });

/** A choice list whose every label is a province or territory abbreviation (at least 10 of the 13, so a list that only
 *  happens to hold "ON" is never renamed) reads by the names; any other list is returned as it is. */
export function provinceWords<T extends { label: string }>(options: T[]): T[] {
  const labelled = options.filter((o) => o.label.trim() !== "");
  if (labelled.length < 10 || !labelled.every((o) => Object.hasOwn(PROVINCE_NAMES, o.label.trim()))) return options;
  return options.map((o) => (o.label.trim() ? { ...o, label: PROVINCE_NAMES[o.label.trim()] } : o));
}
