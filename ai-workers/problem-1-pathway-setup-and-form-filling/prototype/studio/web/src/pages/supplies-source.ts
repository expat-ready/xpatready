// QA-232 (bulk Minor lane I): an official line's Source is checked on its own field before Send, with the contract's
// own schema (contracts/document-supplies.ts SupplySource: the same cleaning, length and page rule, the same words), so
// the person is told on the box that needs the page, not at the panel's foot after a refused send.
import { SupplySource } from "../../../contracts/document-supplies.ts";

/** The refusal for this source (null: accepted), exactly as the server words it. */
export function sourceProblem(source: string): string | null {
  const r = SupplySource.safeParse(source);
  return r.success ? null : r.error.issues[0]?.message ?? "Name the official words' source (form, edition and page).";
}
