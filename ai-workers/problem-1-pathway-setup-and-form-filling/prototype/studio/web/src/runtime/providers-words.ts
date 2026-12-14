// QA-332 (P-1025; review I-1 on QA332-NO-MINOR-PROVIDER): the words of a shared checklist line's providers, read from the
// API's own fields so the line and the API agree. With nobody named (a principal under 18, or no principal) the line says
// nobody provides it yet and the case officer chooses, never "the principal applicant". Pure; no React.
export type SharedProviders = { providers?: { label: string }[] | null; providers_rule?: string | null };
/** "Provided by …": the names, or "nobody yet" when the list is empty. */
export const providedBy = (l: SharedProviders) => ((l.providers ?? []).length ? (l.providers ?? []).map((x) => x.label).join(" and ") : "nobody yet");
/** The rule line under it, for every rule but "changed" (the officer's own words, shown by the caller). */
export const providersRuleWords = (l: SharedProviders) =>
  !(l.providers ?? []).length ? "Nobody on the case can provide it yet (nobody under 18 provides a document): the case officer chooses who provides it"
    : l.providers_rule === "type_roles" ? "Default from the document type" : "The principal applicant, as no one else can provide it";
