// RQ-02 (P-952, P-814, P-493, P-492): may one more application go into a case beside its open applications, or does it
// get its own linked case? One pure function reads the rule from data (samples/case-rule.json): the levels that must be
// the same to share a case, each Program's basket, the baskets that hold one principal applicant, the pairs that are
// linked as related, the client kind each Pathway serves, and the words. A later decision changes the data, not code
// (P-319). The answer is advice: only KIND_MISMATCH is refused, and by RQ-04 in the API and database, not here
// (P-952 (7); P-492 "a warning, never a block"). No database, no clock; tests/check_case_rq02_case_rule.ts.
import RULE_JSON from "../../samples/case-rule.json" with { type: "json" };

export const LEVELS = ["pathway", "program", "category", "subCategory"] as const;
export type Level = (typeof LEVELS)[number];
export type ClientKind = "PERSON" | "COMPANY";
export type ApplicationPath = { pathway: string; program: string; category?: string | null; subCategory?: string | null };
export type Application = { combinationKey: string; path: ApplicationPath; principalPartyId?: string | null };
export type CaseRule = {
  clientKindOfPathway: Record<string, ClientKind>;
  sameCaseWhenSame: Level[];
  programBasket: Record<string, string>;
  onePrincipalPerCase: string[];
  relatedPairs: { inCase: string; adding: string; linkKind: string }[];
  words: Record<string, string>;
};
export type CaseRuleReason = "JOIN" | "KIND_MISMATCH" | "PATHWAY_NOT_KNOWN" | "OTHER_PATHWAY" | "RELATED" | "PROGRAM_NOT_KNOWN"
  | "OTHER_PROGRAM" | "OTHER_LEVEL" | "OTHER_PRINCIPAL";
export type CaseRuleAnswer = {
  verdict: "JOIN" | "NEW_CASE";
  reason: CaseRuleReason;
  words: string;
  /** false only for KIND_MISMATCH (RQ-04 refuses it); every other NEW_CASE is a warning, never a block. */
  advisory: boolean;
  /** The link kind a new linked case takes, when the data names one (RELATED, RQ-07). */
  linkKind?: string;
  /** The open application the answer was reached against. */
  against?: string;
  /** The level that differs, for OTHER_LEVEL. */
  level?: Level;
};

const own = <T>(m: Record<string, T>, k: string | null | undefined): T | undefined => (k != null && Object.hasOwn(m, k) ? m[k] : undefined);

/** The rule from raw data, checked: broken data is refused in words, never read as a guess. */
export function ruleFrom(raw: unknown): CaseRule {
  const r = raw as Partial<CaseRule> | null;
  const isMap = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!r || !isMap(r.clientKindOfPathway) || !isMap(r.programBasket) || !isMap(r.words) || !Array.isArray(r.onePrincipalPerCase) || !Array.isArray(r.relatedPairs)
    || !Array.isArray(r.sameCaseWhenSame) || !r.sameCaseWhenSame.every((l) => (LEVELS as readonly string[]).includes(l))
    || !r.sameCaseWhenSame.includes("pathway") || !r.sameCaseWhenSame.includes("program"))
    throw new Error("The case rule data is broken: it needs clientKindOfPathway, programBasket, words, onePrincipalPerCase, relatedPairs, and sameCaseWhenSame naming pathway and program.");
  if (!Object.values(r.clientKindOfPathway as Record<string, string>).every((k) => k === "PERSON" || k === "COMPANY"))
    throw new Error("The case rule data is broken: a pathway serves PERSON or COMPANY clients only.");
  return r as CaseRule;
}

export const CASE_RULE: CaseRule = ruleFrom(RULE_JSON);

/** JOIN or NEW_CASE for `adding` beside the case's open applications (`existing`), for a client of `clientKind`.
 *  Checked in this order: the client's kind against the Pathway; then against each open application in turn: another
 *  Pathway, a related pair, the Program's basket, any further level the data keeps apart, and one principal applicant
 *  per basket that says so. The first NEW_CASE found is the answer; none → JOIN. */
export function caseRule(input: { clientKind: ClientKind; existing: Application[]; adding: Application }, rule: CaseRule = CASE_RULE): CaseRuleAnswer {
  const { clientKind, existing, adding } = input;
  const say = (reason: CaseRuleReason, extra: Partial<CaseRuleAnswer> = {}): CaseRuleAnswer =>
    ({ verdict: reason === "JOIN" ? "JOIN" : "NEW_CASE", reason, words: own(rule.words, reason) ?? reason, advisory: reason !== "KIND_MISMATCH", ...extra });
  const kind = own(rule.clientKindOfPathway, adding.path.pathway);
  if (!kind) return say("PATHWAY_NOT_KNOWN");
  if (kind !== clientKind) return say("KIND_MISMATCH");
  const basket = own(rule.programBasket, adding.path.program);
  for (const e of existing) {
    const against = e.combinationKey;
    if (e.path.pathway !== adding.path.pathway) return say("OTHER_PATHWAY", { against });
    const pair = rule.relatedPairs.find((p) => p.inCase === e.combinationKey && p.adding === adding.combinationKey);
    if (pair) return say("RELATED", { against, linkKind: pair.linkKind });
    const theirs = own(rule.programBasket, e.path.program);
    if (!basket || !theirs) return say("PROGRAM_NOT_KNOWN", { against });
    if (theirs !== basket) return say("OTHER_PROGRAM", { against });
    const level = rule.sameCaseWhenSame.find((l) => l !== "pathway" && l !== "program" && (e.path[l] ?? null) !== (adding.path[l] ?? null));
    if (level) return say("OTHER_LEVEL", { against, level });
    if (rule.onePrincipalPerCase.includes(basket) && (e.principalPartyId ?? null) !== (adding.principalPartyId ?? null))
      return say("OTHER_PRINCIPAL", { against });
  }
  return say("JOIN");
}
