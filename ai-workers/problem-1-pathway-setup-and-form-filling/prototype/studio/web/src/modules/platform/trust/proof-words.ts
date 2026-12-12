// PL-14: the words of the "By the numbers" strip's three numbers, in the order shown; the Trust page's strip
// (proof-numbers.tsx) and the pitch's markdown line (tools/proof-numbers.ts) both read them, so they word them the same.
export const PROOF_WORDS = {
  programs: ["program", "programs"],
  editions: ["form edition covered", "form editions covered"],
  cited_fees: ["fee line with an official citation", "fee lines with an official citation"],
} as const;
export type ProofKey = keyof typeof PROOF_WORDS;
export const PROOF_KEYS = Object.keys(PROOF_WORDS) as ProofKey[];
const plural = new Intl.PluralRules("en-CA");
/** The number's words, singular or plural as English reads the number. */
export const proofWord = (k: ProofKey, n: number) => PROOF_WORDS[k][plural.select(n) === "one" ? 0 : 1];
