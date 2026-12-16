// MINOR-BATCH-B (bulk Minor lane B, 16 Dec): the rules behind ten Minor fixes on the case workspace and Studio review,
// kept here without React so `tests/check_minor_batch_b.ts` reads each one without a server. Each export names its row.

// ---- QA-523
/** QA-523 (1): a 403 on the Decision and closing panel names only the roles that may do that act (Admin cannot reopen). */
export type DecisionAct = "decide" | "withdraw" | "close" | "reopen";
export const decisionRoleWords = (act?: DecisionAct) =>
  `Your role does not allow this now. ${act === "reopen" ? "An Owner or Case manager can." : "An Owner, Admin or Case manager can."}`;

/** QA-523 (2): the case header's status pill. Withdrawn and Closed only from the decisions read; while that read is not
 *  available (no staff session, an error) a closed case shows no pill rather than a guess ("Closed" for a withdrawn case). */
export function casePillWords(status: string, read?: { status: string; closeOutcome?: string | null } | null): "Open" | "Closed" | "Withdrawn" | null {
  const s = read?.status ?? status;
  if (s === "OPEN") return "Open";
  if (!read) return null;
  return read.closeOutcome === "WITHDRAWN" ? "Withdrawn" : "Closed";
}

// ---- QA-433
/** QA-433: "Add <role>" is not offered as if it could work once the case has as many as the release allows; the button
 *  says why instead (the server's own refusal, said before the click). */
export function addRoleOffer(r: { label: string; max: number; has: number }): { full: boolean; why: string | null } {
  const full = r.max > 0 && r.has >= r.max;
  return { full, why: full ? `The release allows at most ${r.max} ${r.label.toLowerCase()} on a case; this case has ${r.has}.` : null };
}

// ---- QA-313
/** QA-313: the change a person's row shows under its filing, newest first as GET …/filing-changes lists them. A person
 *  not travelling shows their last removal; a person whose filing was added back shows that add-back and its reason,
 *  when it is newer than any removal. */
export type FilingChange = { kind: string; subject: string; reason: string | null; by: string; at: string };
export function rowChange(changes: FilingChange[] | undefined, subject: string, applies: boolean): FilingChange | undefined {
  const mine = (changes ?? []).filter((c) => c.subject === subject && (c.kind === "remove_filing" || c.kind === "travelling_flag" || c.kind === "add_back"));
  const last = mine[0];
  if (!applies) return mine.find((c) => c.kind !== "add_back");
  return last?.kind === "add_back" ? last : undefined;
}
export function rowChangeWords(c: FilingChange, day: (at: string) => string, nameOf: (who: string) => string): string {
  if (c.kind === "add_back") return `Added back ${day(c.at)} by ${nameOf(c.by)}${c.reason ? `: “${c.reason}”` : ""}`;
  return c.reason ? `Removed ${day(c.at)} by ${nameOf(c.by)}: “${c.reason}”` : `Marked not travelling ${day(c.at)} by ${nameOf(c.by)}`;
}

// ---- QA-413
/** QA-413 (its 14 Nov part): People and filings' name cells wrap between words, never inside one ("Stude nt A"). In a
 *  table, break-word widens the column to the longest word instead; the table then scrolls inside its own box. */
export const NAME_CELL_WRAP = "[overflow-wrap:break-word]";

// ---- QA-412
/** QA-412: whose filing it is, by name: its owner among its applicants (its principal applicant), else its applying
 *  person, else its first applicant, else its owner's own label (a co-filed sponsorship has no applicants; its owner is
 *  the sponsor), else the caller's fallback. */
export function filingWho(f: { applicants: { label: string; mode?: string; subject?: string }[]; owner?: { subject?: string; label?: string } | null }, fallback: string): string {
  return f.applicants.find((a) => a.subject && a.subject === f.owner?.subject)?.label ?? f.applicants.find((a) => a.mode === "applying")?.label
    ?? f.applicants[0]?.label ?? f.owner?.label ?? fallback;
}

// ---- QA-288
/** QA-288: a copy's Download button names the form and the person, so a screen reader's list of 20 can tell them apart.
 *  It still starts "Download the copy of <date>" (the copy line's other checks read that). */
export const copyButtonName = (at: string, form: string, person: string) => `the copy of ${at}: ${form} for ${person}`;

// ---- QA-357
/** QA-357: the progress card's headline says only what is true: answering on their own link while a link works (sent or
 *  accepted), else that the answers are private (kept private with no link, or after a take back). */
export function privateHeadline(label: string, linkState?: string | null): { words: string; answering: boolean } {
  const answering = linkState === "sent" || linkState === "accepted";
  return { words: answering ? `${label} is answering on their own link` : `${label}'s answers are private to them and the firm`, answering };
}

// ---- QA-1320
/** QA-1320: the boxes of an address marked invalid: only the boxes the problems name (the engine's `problem_parts`, or
 *  "Enter the <box word>."), or every box when a problem is about the whole address (null). */
export function invalidBoxes(errors: string[], problemParts: Record<string, string> | null | undefined, needs: readonly (readonly [string, string])[]): Set<string> | null {
  if (!errors.length) return new Set();
  const boxes = new Set<string>();
  for (const m of errors) {
    const b = needs.find(([, word]) => m === `Enter the ${word}.`)?.[0] ?? problemParts?.[m];
    if (!b) return null;
    boxes.add(b);
  }
  return boxes;
}


// ---- QA-386
/** QA-386: once the filing is recorded as submitted, the mailing step says it was recorded with the submission, and the
 *  header says Done (the caller passes `recorded` for the header only when every pen step also counts: review N2). */
export function paperHeader(state: { words: string; tone: string }, recorded: boolean): { words: string; tone: string } {
  return recorded ? { words: "Done", tone: "ok" } : state;
}
export function mailStep(words: string, recorded: boolean): { done: boolean; words: string } {
  return recorded ? { done: true, words: "Recorded with the submission to IRCC." } : { done: false, words: `${words}. It is not recorded in the product yet.` };
}

// ---- QA-1141
/** QA-1141: after "Add an entry" on a list part, focus goes to the new entry's first field (never back to the page); the
 *  list re-renders after the read, so this tries for up to a second. */
export const ENTRY_FIELD = "input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])";
export function focusNewEntry(root: () => ParentNode | null | undefined, before: number, tries = 20): void {
  const all = root()?.querySelectorAll<HTMLElement>("[data-entry]");
  const last = all && all.length > before ? all[all.length - 1] : null;
  if (last) { (last.querySelector<HTMLElement>(ENTRY_FIELD) ?? last).focus(); return; }
  if (tries > 0) setTimeout(() => focusNewEntry(root, before, tries - 1), 50);
}
