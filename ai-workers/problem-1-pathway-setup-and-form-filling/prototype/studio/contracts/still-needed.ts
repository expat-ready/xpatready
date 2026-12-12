// CP1-STILLNEEDED (R1.101, CR-651): what a client still has to give the firm, read from the case's existing statuses (the
// questionnaire's missing answers and the document checklist's line states), nothing stored. One shape for the family
// link (the case's client), an adult's own link and the portal's case view: the same record, read the same way.
// Wording Sample (our own words, P-1000).

/** Who reads the list: the case's client (the family: every person on the case but a private adult, who is a count), or
 *  one adult on their own link (only their own items). */
export type StillNeededScope = "family" | "own";

/** One thing still needed. `opens` says where it is done: the questionnaire's part, or the document's line. */
export type StillNeededItem = {
  id: string;
  kind: "answer" | "document";
  person: { subject_id: string; label: string };
  label: string;
  /** An answers item: the questions of the part still to answer (in the questionnaire's words); a document: none. */
  questions: string[];
  /** The firm's words on it (a document line sent back: the firm's reason), else null. */
  note: string | null;
  opens: { kind: "answers"; section: string } | { kind: "document"; line_id: string };
};

/** A line the case officer completed for the client: "Received by your case officer on 9 May 2029 ✓". */
export type StillNeededReceived = { id: string; person: { subject_id: string; label: string }; label: string; on: string; words: string };

export type StillNeeded = {
  scope: StillNeededScope;
  items: StillNeededItem[];
  /** A private adult, to the family: only how many items they still have ("Client A: 3 still needed"). */
  private_counts: { label: string; count: number; words: string }[];
  received_by_staff: StillNeededReceived[];
  /** With no item and no private count: the empty line. */
  empty_words: string | null;
};

export const STILL_NEEDED_WORDS = {
  heading: "Still needed",
  empty: "Nothing needed from you right now.",
  privateCount: (label: string, n: number) => `${label}: ${n} still needed`,
  received: (on: string) => `Received by your case officer on ${on} ✓`,
  answers: (part: string, n: number) => `${part}: ${n} answers to give`,
  doneOn: "Answer and upload these on your secure link; each leaves this list once it is done.",
  /** CP1-STILLNEEDED part 2: the client's questionnaire page. */
  openPart: "Answer these questions",
  uploadOnLink: "Upload this on your secure link.",
  folded: (n: number) => `Still needed: ${n}`,
  /** Review m1 (#6434): an answer item whose part the page has not read yet. */
  inQuestionnaire: "Answer this in the questionnaire above.",
} as const;
