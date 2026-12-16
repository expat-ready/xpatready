// PL-3 (G12, Lead 56's third track; design/production-look-research-2026-12-08.md §3): Pricing's one claims file. The
// trust strip's three items and the five questions are here and nowhere else; each names the capability rows (R1.n in
// product/qa/CAPABILITIES.md) it rests on. tests/check_pl3_pricing_claims.ts fails a row that is not Works unless the
// words say "being proven" or "at launch", a row that does not exist, and a legal answer without the counsel line. No
// imports, so the check reads it in Node. The strip links to the public Trust page (/trust, IR-8 #5631).
export const COUNSEL = "Unconfirmed: no counsel.";
export const TRUST_PATH = "/trust";
/** Words that mark a claim resting on a row that is not Works yet. */
export const PENDING_WORDS = ["being proven", "at launch"] as const;

export type Claim = { id: string; title: string; text: string; rows: readonly string[]; legal: boolean };

export const STRIP: readonly Claim[] = [
  { id: "canada", title: "Canada hosting", legal: false, rows: ["R1.65", "R1.14", "R1.1"],
    text: "Files and backups in AWS Canada regions today; production hosting in Canada at launch." },
  { id: "walls", title: "Walls between firms", legal: false, rows: ["R1.4", "R1.3"],
    text: "Each request's firm is set from the signed-in person; a query with no firm set returns nothing. Walls around case files are being proven." },
  { id: "chain", title: "Audit chain", legal: false, rows: ["R1.8", "R1.97"],
    text: "Every change to firm and front-office records is recorded with who and when; each line holds the fingerprint of the one before." },
];

/** PL-12 (CR-356, Lead 6's narrowing 13 Dec): the one offer line under the plans. It rests on R1.35 (the import: people,
 *  and open cases since AG18-CASE #6661). No setup time is stated: it stays Sample until the founder states one. */
export const OFFER: readonly Claim[] = [
  { id: "bring-clients", title: "Bring your clients", legal: false, rows: ["R1.35"],
    text: "CSV import of clients and open matters." },
];

export const FAQ: readonly Claim[] = [
  { id: "trial-end", title: "What happens when the trial ends?", legal: false, rows: ["R1.90", "R1.22"],
    text: "Add a card before the trial ends to keep access. Without one, your firm's account goes on hold; you can still pay." },
  { id: "change", title: "Can I change plan later?", legal: false, rows: ["R1.91"],
    text: "Yes. The firm's Owner changes the plan or cancels from Plan and billing." },
  { id: "where", title: "Where is our data stored?", legal: true, rows: ["R1.65", "R1.14", "R1.1"],
    text: "Files are stored in AWS's Canada (Central) region, per firm, encrypted and versioned; backups are copied to a second Canadian region. The app itself moves to production hosting in Canada at launch." },
  { id: "other-firms", title: "Can another firm see our clients?", legal: true, rows: ["R1.4", "R1.3"],
    text: "Each request's firm is set from the signed-in person, and a query with no firm set returns nothing. The walls between firms as a whole, case files included, are being proven." },
  { id: "leave", title: "Can we take our data with us?", legal: true, rows: ["R1.22", "R1.34"],
    text: "Yes. When your firm cancels or is on hold, its Owner downloads the firm's full data. You can also export one person's data at any time." },
];
