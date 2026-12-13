// MINOR-BATCH-S4 (QA-424, QA-425): the words and the person shown around a combination's "Add a document" dialog. Pure,
// shared by pages/configuration.tsx (the dialog) and pages/workspace/documents.tsx (the Documents tab); tested in
// tests/check_qa424_425_document_lines.ts.
import { WHO_WORDS } from "../../../contracts/lines-bulk.ts";

/** QA-424: the toast after a save names the line and whose it is: `"Marriage certificate copy" added to the draft for
 *  the spouse or partner`. Without a name (a new type waits instead), the dialog's own words stay. */
export function savedLineWords(isNew: boolean, name: string | null | undefined, who: string | null | undefined, removed = false): string {
  // Review I1: Remove saves through the same dialog: a removed line is said removed, never "saved" (no person: it has none now).
  if (removed) return name ? `"${name}" removed from the draft` : "Document requirement removed from the draft";
  if (!name) return isNew ? "Document requirement added to the draft" : "Document requirement saved to the draft";
  const whose = who && WHO_WORDS[who] ? ` for ${WHO_WORDS[who]}` : "";
  return `"${name}" ${isNew ? "added to" : "saved in"} the draft${whose}`;
}

/** QA-424: after a save, the Documents tab shows the person whose list holds the saved line. The person on screen stays
 *  when the line is in their list (or nobody's yet); otherwise the first person whose list has it. */
export function personShowing(roles: { role: string; lines: { lineage: string }[] }[], current: string | undefined, lineage: string): string | undefined {
  const has = (r: { lines: { lineage: string }[] }) => r.lines.some((l) => l.lineage === lineage);
  const here = roles.find((r) => r.role === current);
  if (here && has(here)) return current;
  return roles.find(has)?.role ?? current;
}

/** QA-425: a document type offered in a choice says how many combinations use it, so near-twins can be told apart:
 *  "Marriage certificate copy · used in 3 combinations", "… · not used yet". */
export function typeChoiceWords(t: { name: string; usedBy?: { combinations?: number } | null }): string {
  const n = t.usedBy?.combinations ?? 0;
  return `${t.name} · ${n ? `used in ${n} combination${n === 1 ? "" : "s"}` : "not used yet"}`;
}
