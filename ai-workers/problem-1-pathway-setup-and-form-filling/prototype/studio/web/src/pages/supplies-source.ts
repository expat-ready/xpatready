// QA-232 (bulk Minor lane I): an official line's Source is checked on its own field before Send, with the server's own
// words (contracts/document-supplies.ts Supply.source), so the person is told on the box that needs the page, not at
// the panel's foot after a refused send. `tests/check_qa232_supplies_source.ts` keeps this rule and the contract's in step.

/** The refusal for a source with no page number (null: accepted), as the contract words it. */
export function sourceProblem(source: string): string | null {
  const s = source.trim();
  if (s.replace(/[^\p{L}\p{N}]/gu, "").length < 3) return "Name the official words' source (form, edition and page).";
  if (!/\b(page|p\.)\s*\d/i.test(s)) return "Name the page of the official words (for example \"IMM 5484 (05-2026), page 1\").";
  return null;
}
