// CP1-STILLNEEDED (R1.101, CR-651): the open items of a case, worked out from statuses that already exist (pure: no store).
// * Missing answers: one item per questionnaire part that lists answers as missing (its own required-and-unanswered
//   rule), naming the questions.
// * A missing document: a checklist line in Requested, or in Rejected (sent back by the firm), whose note is the firm's
//   reason. A line in Received, Being checked or Approved is done; Not applicable or Waived is withdrawn and leaves
//   (its files stay on the case: nothing here touches them); Not requested is not yet asked of the client.
// * A done line whose current files the case officer gave (none from the client) reads "Received by your case officer
//   on <date> ✓".
// * Who reads: the caller passes the parts and lines already cut to the reader (the family's, or one adult's own); a
//   private adult reaches the family only as a count.
import { STILL_NEEDED_WORDS as W, type StillNeeded, type StillNeededItem, type StillNeededReceived, type StillNeededScope } from "../../contracts/still-needed.ts";
import { ownerOf } from "./privacy.ts";

export type NeedSection = { subjectId: string; about_label?: string; section: string; title?: string; missing: string[] };
export type NeedDoc = { current: boolean; uploaded_by: string; uploaded_at: string };
export type NeedLine = { id: string; label: string; state: string; state_reason: string | null; documents: NeedDoc[] };
export type NeedPerson = { subject: string; label: string; lines: NeedLine[] };

/** Line states that ask the client for a file now (Rejected: sent back, with the firm's reason). */
export const OPEN_LINE_STATES: readonly string[] = ["requested", "rejected"];
/** Line states that mean the file is in (with the firm, or accepted). */
export const DONE_LINE_STATES: readonly string[] = ["received", "being_checked", "approved"];

/** Who uploaded a file as the client: one of the client logins, or an adult on their own link (stored as `person:<subject>`,
 *  api/src/documents/client-link-door.ts); anyone else is the firm's staff. */
export const isClientUpload = (by: string, clientLogins: ReadonlySet<string>) => clientLogins.has(by) || by.startsWith("person:");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "9 May 2029" (P-407), from an ISO instant's UTC day. */
export const dayWords = (iso: string) => { const d = new Date(iso); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

function answerItems(sections: NeedSection[], labelOf: (subject: string) => string): StillNeededItem[] {
  // One item per person and part of the questionnaire with answers missing (a fresh case misses hundreds: one line each would
  // bury the documents); a relative's parts (`<person>/parent_1`) are the person's, so parts of one title are merged, and
  // each of a relative's questions names whose it is ("Your mother: Date of birth"), never reads as the person's own.
  const parts = new Map<string, { owner: string; s: NeedSection; missing: string[] }>();
  for (const s of sections.filter((x) => x.missing.length)) {
    const owner = ownerOf(s.subjectId), key = `${owner}|${s.title ?? s.section}`;
    const asked = s.subjectId !== owner && s.about_label ? s.missing.map((q) => `${s.about_label}: ${q}`) : s.missing;
    const got = parts.get(key);
    if (got) got.missing.push(...asked); else parts.set(key, { owner, s, missing: [...asked] });
  }
  return [...parts.values()].map(({ owner, s, missing }) => ({
    id: `answer:${owner}|${s.title ?? s.section}`, kind: "answer" as const,
    person: { subject_id: owner, label: labelOf(owner) || s.about_label || "" },
    label: missing.length === 1 ? `${s.title ?? s.section}: ${missing[0]}` : W.answers(s.title ?? s.section, missing.length),
    questions: missing, note: null, opens: { kind: "answers" as const, section: s.section },
  }));
}

function documentItems(people: NeedPerson[]): StillNeededItem[] {
  return people.flatMap((p) => p.lines.filter((l) => OPEN_LINE_STATES.includes(l.state)).map((l) => ({
    id: `document:${l.id}`, kind: "document" as const, person: { subject_id: p.subject, label: p.label }, label: l.label,
    questions: [], note: l.state === "rejected" ? l.state_reason : null, opens: { kind: "document" as const, line_id: l.id },
  })));
}

function receivedByStaff(people: NeedPerson[], byClient: (by: string) => boolean): StillNeededReceived[] {
  return people.flatMap((p) => p.lines.flatMap((l) => {
    const files = l.documents.filter((d) => d.current);
    if (!DONE_LINE_STATES.includes(l.state) || !files.length || files.some((d) => byClient(d.uploaded_by))) return [];
    const on = dayWords(files.map((d) => d.uploaded_at).sort().at(-1)!);
    return [{ id: `received:${l.id}`, person: { subject_id: p.subject, label: p.label }, label: l.label, on, words: W.received(on) }];
  }));
}

/** The list for one reader. `shown*` are already the reader's; `hidden` are private adults the family sees as a count. */
export function stillNeeded(a: {
  scope: StillNeededScope;
  labelOf: (subject: string) => string;
  shownSections: NeedSection[];
  shownPeople: NeedPerson[];
  hidden: { label: string; sections: NeedSection[]; people: NeedPerson[] }[];
  byClient: (by: string) => boolean;
}): StillNeeded {
  // Documents first (a file to send is the quickest thing to do), then the parts with answers to give.
  const items = [...documentItems(a.shownPeople), ...answerItems(a.shownSections, a.labelOf)];
  const private_counts = a.hidden.map((h) => ({ count: answerItems(h.sections, a.labelOf).length + documentItems(h.people).length, label: h.label }))
    .filter((h) => h.count > 0).map((h) => ({ ...h, words: W.privateCount(h.label, h.count) }));
  return { scope: a.scope, items, private_counts, received_by_staff: receivedByStaff(a.shownPeople, a.byClient), empty_words: items.length || private_counts.length ? null : W.empty };
}
