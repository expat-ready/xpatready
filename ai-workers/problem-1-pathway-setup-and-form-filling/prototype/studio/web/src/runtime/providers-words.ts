// QA-332 (P-1025; review I-1 on QA332-NO-MINOR-PROVIDER): the words of a shared checklist line's providers, read from the
// API's own fields so the line and the API agree. With nobody named (a principal under 18, or no principal) the line says
// nobody provides it yet and the case officer chooses, never "the principal applicant". Pure; no React.
export type SharedProviders = { providers?: { label: string; once_18?: boolean }[] | null; providers_rule?: string | null };
/** QA-1212 (Lead 2 on #7119): a principal of unknown age is named by the condition, never by name. */
const ONCE_18 = "the principal applicant, once their birth date shows 18";
const named = (x: { label: string; once_18?: boolean }) => x.once_18 ? ONCE_18 : x.label;
/** "Provided by …": the names, or "nobody yet" when the list is empty. */
export const providedBy = (l: SharedProviders) => ((l.providers ?? []).length ? (l.providers ?? []).map(named).join(" and ") : "nobody yet");
/** The rule line under it, for every rule but "changed" (the officer's own words, shown by the caller). */
export const providersRuleWords = (l: SharedProviders) =>
  !(l.providers ?? []).length ? "Nobody on the case can provide it yet (nobody under 18 provides a document): the case officer chooses who provides it"
    : l.providers_rule === "type_roles" ? "Default from the document type" : (l.providers ?? []).some((x) => x.once_18) ? "The principal applicant, once their birth date shows 18, as no one else can provide it" : "The principal applicant, as no one else can provide it";
