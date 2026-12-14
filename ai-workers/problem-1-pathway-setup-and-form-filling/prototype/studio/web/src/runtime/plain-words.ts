// IR-9 (investor-ready audit §5 row 9): the server's words for a critical readiness line start "CRITICAL: "; the screen says
// it with a red "Must fix" tag (or, where a line has no tag, a "Must fix: " lead-in), so the sentence is shown without the
// capitals. A passed line's "(CRITICAL)" reads "(Must fix)". Fewer words never cut detail: a critical line always says so.
export const plainWords = (words: string) => words.replace(/^CRITICAL: /, "").replace(/ \(CRITICAL\)/g, " (Must fix)");
/** A critical line, by its severity or (a line from a refusal, a passed line) by its words. */
export const isMustFix = (l: { words: string; severity?: string }) => l.severity === "critical" || /^CRITICAL: /.test(l.words);
/** A line where no tag is shown (a refusal's list): "Must fix: <sentence>" for a critical one, the sentence otherwise. */
export const taggedWords = (l: { words: string; severity?: string }) => `${isMustFix(l) ? "Must fix: " : ""}${plainWords(l.words)}`;
/** WORDING-SCREENS (QA-1116): a sentence built for the record names its capability, decision and bug numbers in brackets
 *  ("(C9.5)", "(C6.1–C6.3, C6.18)", "(QA-285)", "(P-46, P-171)", "(BR-11)"); a person reads it without them. A bracket
 *  that holds words as well as a code is kept. */
// Our own code families only (review r1 Nit 2): a capability (C9.5), a decision (P-46), a bug (QA-285), a business rule
// (BR-11) and the record families (LR-, PF-, R1.n, SA-, AG-, CR-, UX-); "(T4)" or "(IMM5257)" stay.
const ONE = String.raw`(?:C\d+(?:\.\d+)?|(?:P|QA|BR|LR|PF|SA|AG|CR|UX)-\d+[a-z]?|R1\.\d+)`;
const CODE = String.raw`(?:${ONE}(?:\s*[–-]\s*${ONE})?)`;
const CODES_IN_BRACKETS = new RegExp(String.raw`\s*\(${CODE}(?:,\s*${CODE})*\)`, "g");
export const withoutCodes = (words: string) => words.replace(CODES_IN_BRACKETS, "").replace(/\s+([.,;:])/g, "$1");
