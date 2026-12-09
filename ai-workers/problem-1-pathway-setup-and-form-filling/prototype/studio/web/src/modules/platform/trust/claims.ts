// IR-8 (BR-1, BR-2, BR-8; concept product/screens/IR-8/concept.md §5): the one claims file. Every card's sentence, lines
// and status are here and nowhere else; each line names the capability row (R1.n in product/qa/CAPABILITIES.md) it rests
// on, and each sentence names its rows. tests/check_ir8_trust_claims.ts fails a line marked Proven whose row is not Works,
// a row that does not exist, and a card without the counsel line. A card is Proven only when every line is. No imports, so
// the check reads it in Node. Change a status here, and `asOf`, in the PR that moves the row (qa's Works).
export const AS_OF = "7 December 2026";
export const COUNSEL = "Unconfirmed: no counsel.";
export type ClaimStatus = "Proven" | "In progress";
export type ClaimLine = { text: string; publicText?: string; rows: readonly string[]; status: ClaimStatus };
export type ClaimCard = { id: "walls" | "canada" | "chain" | "signin" | "data"; title: string; sentence: string; publicSentence: string; sentenceRows: readonly string[];
  lines: readonly ClaimLine[]; evidence: string; counsel: string; public: boolean };

export const BANNER = { lead: "This page shows what is proven today.", rest: "Items marked In progress are being finished before our first customer.", counsel: COUNSEL };

export const CLAIMS: readonly ClaimCard[] = [
  { id: "walls", title: "Walls between firms", public: true, sentenceRows: ["R1.4", "R1.3"],
    sentence: "Each request works only inside your firm; a query with no firm set returns nothing. Walls between firms as a whole, case files included: being proven.",
    publicSentence: "Each request works only inside its own firm; a query with no firm set returns nothing.",
    lines: [
      { text: "Sales, platform and money records: each request runs in your firm; a query with no firm set returns nothing", publicText: "Sales, platform and money records: each request in its firm", rows: ["R1.4"], status: "Proven" },
      { text: "Another firm's record answers \"not found\", case files included", publicText: "Another firm's record answers \"not found\", case files included: being proven", rows: ["R1.3"], status: "In progress" },
    ],
    evidence: "Evidence: each query inside its firm (R1.4, Proven); walls between firms (R1.3, In progress).", counsel: COUNSEL },
  { id: "canada", title: "Hosted in Canada", public: true, sentenceRows: ["R1.65", "R1.14", "R1.1"],
    sentence: "Files and backups are stored in AWS Canada regions today; the app's production home in Canada opens at launch.",
    publicSentence: "Files and backups in AWS Canada regions today; production hosting in Canada at launch.",
    lines: [
      { text: "Files stored in Canada, per firm, encrypted, versioned", publicText: "Files", rows: ["R1.65"], status: "Proven" },
      { text: "Backups with a tested restore, a copy in a second Canadian region", publicText: "Backups", rows: ["R1.14"], status: "Proven" },
      { text: "Production: at launch (staging runs in Canada today)", publicText: "Production at launch", rows: ["R1.1"], status: "In progress" },
    ],
    evidence: "Evidence: hosting in Canada (R1.1, In progress); files (R1.65, Proven); backups (R1.14, Proven).", counsel: COUNSEL },
  { id: "chain", title: "Audit chain", public: true, sentenceRows: ["R1.8", "R1.88", "R1.87", "R1.97"],
    sentence: "Changes to sales, platform and money records are recorded with who, when, before and after, and the app cannot edit or delete a recorded line.",
    publicSentence: "Changes to sales, platform and money records recorded and kept.",
    lines: [
      { text: "Recorded and kept", rows: ["R1.8"], status: "Proven" },
      { text: "Your firm reads its own activity log", publicText: "Read by the firm", rows: ["R1.88"], status: "Proven" },
      { text: "Our staff's access to your data is logged and shown to you", publicText: "Our staff's access logged and shown to the firm", rows: ["R1.87"], status: "Proven" },
      { text: "Each line holds the fingerprint of the one before; a daily locked copy in Canada", publicText: "Fingerprint chain and daily locked copy", rows: ["R1.97"], status: "In progress" },
    ],
    evidence: "Evidence: audit trail (R1.8, Proven); activity log (R1.88, Proven); our access logged (R1.87, Proven); tamper-evident chain (R1.97, In progress).", counsel: COUNSEL },
  { id: "signin", title: "Sign-in", public: true, sentenceRows: ["R1.5"],
    sentence: "Your staff's sign-in with a second step, passkeys and signing out a person who leaves: being proven.",
    publicSentence: "Staff sign-in with a second step, passkeys and leavers signed out: being proven.",
    lines: [
      { text: "Our staff signed out after 60 minutes idle, 12 hours at most", publicText: "Our staff: 60-minute idle sign-out", rows: ["R1.116"], status: "Proven" },
      { text: "Our staff's accounts managed and removed on leaving", publicText: "Our staff's accounts removed on leaving", rows: ["R1.117"], status: "Proven" },
      { text: "Your staff's sign-in: two-step, passkeys, leavers", publicText: "Your staff: two-step, passkeys, leavers", rows: ["R1.5"], status: "In progress" },
    ],
    evidence: "Evidence: staff sign-in (R1.5, In progress); our staff timeout (R1.116, Proven); our staff administration (R1.117, Proven).", counsel: COUNSEL },
  { id: "data", title: "Your data", public: false, sentenceRows: ["R1.34", "R1.85", "R1.86"],
    sentence: "You can export one person's data; a legal hold stops deletion; privacy requests and breaches are recorded with their notices.",
    publicSentence: "",
    lines: [
      { text: "One person's data as an export, logged", rows: ["R1.34"], status: "Proven" },
      { text: "Privacy requests and legal holds", rows: ["R1.85"], status: "Proven" },
      { text: "Breach register with firm notices", rows: ["R1.86"], status: "Proven" },
    ],
    evidence: "Evidence: one person's data export (R1.34), privacy requests and legal hold (R1.85), breach register (R1.86), Proven.", counsel: COUNSEL },
];

/** A card is Proven only when every line is (BR-1). */
export const cardStatus = (c: ClaimCard): ClaimStatus => (c.lines.every((l) => l.status === "Proven") ? "Proven" : "In progress");
