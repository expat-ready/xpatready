// QA-190 (C3.2, C11.14; PRODUCT §4 no codes on screen): the AI field-map page's recommendation button reads the field by
// its name, never its key. engine/normalize.ts writes its recommendation with keys ("Create person.applying_from_country as
// a new definition", also stored on earlier jobs), so the page puts each key it knows into words: the proposal's own meaning,
// a candidate's meaning, else the key's last part in words ("applying from country"). Pure (tests/check_qa190_job_words.ts).

const KEY = /\b[a-z][a-z0-9]*(?:\.[a-z0-9_]+)+\b/g;
/** A meaning as a short name: its first clause, at most 60 characters, no full stop. */
export const shortName = (meaning: string) => {
  const one = meaning.trim().replace(/\.$/, "").replace(/\s*\([^)]*\)\s*$/, "").split(/[.;:]\s/)[0].replace(/\.$/, "");
  return one.length > 60 ? `${one.slice(0, 57).replace(/\s+\S*$/, "")}…` : one;
};
/** The recommendation's words with every field key replaced by the field's name in quotes. */
export function recommendationWords(text: string, meanings: Record<string, string | null | undefined>): string {
  return text.replace(KEY, (k) => `"${meanings[k] ? shortName(meanings[k]!) : k.split(".").pop()!.replace(/_/g, " ")}"`);
}
