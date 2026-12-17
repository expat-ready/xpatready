// Pure words helper, no imports: in src/lib (not src/runtime) because the demo panel, which the first load carries,
// reads it, and check_adopt04_chunks.ts keeps runtime files out of the first load.
/** WORDING-SCREENS (QA-1116): a sentence built for the record names its capability, decision and bug numbers in brackets
 *  ("(C9.5)", "(C6.1–C6.3, C6.18)", "(QA-285)", "(P-46, P-171)", "(BR-11)"); a person reads it without them. A bracket
 *  that holds words as well as a code is kept. */
// Our own code families only (review r1 Nit 2): a capability (C9.5), a decision (P-46), a bug (QA-285), a business rule
// (BR-11) and the record families (LR-, PF-, R1.n, SA-, AG-, CR-, UX-); "(T4)" or "(IMM5257)" stay.
const ONE = String.raw`(?:C\d+(?:\.\d+)?|(?:P|QA|BR|LR|PF|SA|AG|CR|UX)-\d+[a-z]?|R1\.\d+)`;
const CODE = String.raw`(?:${ONE}(?:\s*[–-]\s*${ONE})?)`;
const CODES_IN_BRACKETS = new RegExp(String.raw`\s*\(${CODE}(?:,\s*${CODE})*\)`, "g");
export const withoutCodes = (words: string) => words.replace(CODES_IN_BRACKETS, "").replace(/\s+([.,;:])/g, "$1");
