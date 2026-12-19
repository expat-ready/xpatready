// CL-L (bug cluster L, R1.80; QA-1114, QA-412): the one way a screen names a case's person, its client and a filing.
// Before it, each page had its own fallback: the case page let the simulated persona ("Client A") win over the case's
// own name, Record the submission said "A person" and Prepare application "this" ("Add a form to this's filing").
// The rule here: a person is named by the name the case holds for them (their Sample name on a demo case); the
// simulated persona's name belongs only to the person picker; with no name at all, the plain words NO_NAME.
// Pure, no imports, so tests/check_cluster_l_display_name.ts reads it without a browser.

/** The words for a person the case holds no name for. Reads in a sentence and before "’s" ("the unnamed person’s filing"). */
export const NO_NAME = "the unnamed person";

type Named = { label?: string | null; subject?: string; mode?: string; role?: string; client?: boolean };
const clean = (s: string | null | undefined) => (typeof s === "string" && s.trim() ? s.trim() : null);

/** A person by the name the case holds for them, else NO_NAME. */
export const personDisplayName = (p: Named | null | undefined): string => clean(p?.label) ?? NO_NAME;

/** QA-1114: the case's client by the case's own name for them: a company client by its record's name, a person by the
 *  person marked client (else the principal applicant). The simulated persona ("Client A") is the last resort, used
 *  only when the case holds no person at all; then NO_NAME. */
export function clientDisplayName(c: { people: Named[]; client_record?: { display_kind?: string | null; display_name?: string | null } | null }, persona?: string | null): string {
  if (c.client_record?.display_kind === "COMPANY" && clean(c.client_record.display_name)) return clean(c.client_record.display_name)!;
  const people = c.people.filter((p) => p.role !== "case");
  const who = people.find((p) => p.client === true) ?? people.find((p) => p.role === "principal");
  return clean(who?.label) ?? clean(persona) ?? NO_NAME;
}

/** QA-412: whose filing it is, by name: its owner among its applicants (its principal applicant), else its applying
 *  person, else its first applicant, else its owner's own label (a co-filed sponsorship has no applicants; its owner is
 *  the sponsor), else NO_NAME. Never "A person" or "this". */
export function filingDisplayName(f: { applicants: Named[]; owner?: { subject?: string; label?: string | null } | null }): string {
  const named = f.applicants.filter((a) => clean(a.label));
  return clean(named.find((a) => a.subject && a.subject === f.owner?.subject)?.label) ?? clean(named.find((a) => a.mode === "applying")?.label)
    ?? clean(named[0]?.label) ?? clean(f.owner?.label) ?? NO_NAME;
}

/** The name at the start of a sentence or a legend: "The unnamed person’s filing", a real name unchanged. */
export const atStart = (name: string) => (name === NO_NAME ? name[0].toUpperCase() + name.slice(1) : name);
