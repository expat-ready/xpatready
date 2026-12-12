// IR-12 BR-2 (concept screens/IR-12 §3, §5): every sentence on the landing page that says what the product does comes from
// this one file, the H1 and the hero line included. Each names the Release 1 rows it rests on (never shown to visitors);
// tests/check_ir12_claims.ts fails when a named row is not Works in qa/CAPABILITIES.md or does not exist. No figures,
// customers, quotes or certifications (none held). Legal or security sentences carry "Unconfirmed: no counsel".
export type Claim = { id: string; title?: string; words: string; rows: readonly string[]; note?: string };

export const HERO: Claim = { id: "hero", title: "Run your immigration firm from first enquiry to IRCC forms",
  words: "For Canadian immigration firms: enquiries, consultations, retainers, client money and IRCC forms from one set of answers.",
  rows: ["R1.26", "R1.37", "R1.53", "R1.58", "R1.80"] };

export const CARDS: readonly Claim[] = [
  { id: "win", title: "Win the client", rows: ["R1.26", "R1.37", "R1.104"],
    words: "A web enquiry form on your site, a booking page that never double-books, and, where you require one, a consultation agreement signed before the first meeting." },
  { id: "paid", title: "Sign and get paid", rows: ["R1.53", "R1.61", "R1.58"], note: "The regulator's items as we read them. Unconfirmed: no counsel.",
    words: "Retainers that show which of the regulator's 26 items are in place before you send, signed and paid by a single-use link, and each payment kept as trust or operating money." },
  { id: "forms", title: "Prepare the forms", rows: ["R1.80", "R1.63", "R1.74"],
    words: "Answer once; each applicant's IRCC forms fill from the same answers, with a checklist per person and deadlines that remind you." },
  { id: "informed", title: "Keep clients informed", rows: ["R1.62", "R1.76"],
    words: "Clients see their progress in their own portal; your notes sit on one timeline per record." },
];

export const DATA: Claim = { id: "data", title: "Your firm's data", rows: ["R1.8", "R1.14"], note: "Unconfirmed: no counsel.",
  words: "Every change is recorded in an audit trail the app cannot edit, and backups are restored in tests." };

/** The calls to action rest on the public pricing page and the self-serve trial with no card. */
export const START: Claim = { id: "start", title: "Try it with your own firm", words: "No card needed.", rows: ["R1.89", "R1.90"] };

export const CLAIMS: readonly Claim[] = [HERO, ...CARDS, DATA, START];
