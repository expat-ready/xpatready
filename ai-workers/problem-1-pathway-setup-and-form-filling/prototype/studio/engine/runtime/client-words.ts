// PL-16 (UX-10, UX-11; P-473 (2), P-170): the client's questionnaire in the client's words. A question is asked of "you"
// (the client's own parts) or by the person's name (answering for someone else), as a question, in at most 20 words, with
// a short "Why we ask". The official wording (the library's meaning, IRCC's own words) never changes: staff views keep it,
// and the client's "Why we ask" shows it, so a client wording can shorten a question but never change what it asks.
// Countries of birth, citizenship and passport issue are picked from IRCC's own lists (country-lists.ts, cited there).
// Pure: no database, no AI (US$0). Test: tests/check_pl16_client_words.ts.
import { COUNTRY_LISTS, TRAVEL_DOCUMENT_LINE } from "./country-lists.ts";

/** Who a question is put to: the client's own parts ("you"), or someone the client answers for ("they": the page says
 *  "Answering for <name>" above, and "they" takes the same verbs as "you", so one wording reads right for both). */
/** `self`: the question is put to the client ("you"), else to the person they answer for ("they").
 *  `authored` (fresh review I1): the release's placement carries an author's own question wording; it wins over the
 *  drafted table, so a wording a person wrote and the release published always reaches the client. */
/** PL-16c (CR-363): `released`, the client wording a person accepted and the case's pinned release carries (a template,
 *  as DRAFTED); it wins over everything. `frozen`, the release carries client wording itself: the drafted table below is
 *  then only the library's seed, never read for a case (a DRAFTED wording reaches no client until a person accepts it). */
export type Asked = { self: boolean; authored?: boolean; released?: string | null; frozen?: boolean };
export const MAX_CLIENT_WORDS = 20;
export const wordCount = (x: string) => x.trim().split(/\s+/).filter(Boolean).length;

/** The facts asked from IRCC's own country lists, and which list (the names exactly as the form prints them). */
export const COUNTRY_LIST_OF: Readonly<Record<string, keyof typeof COUNTRY_LISTS>> = {
  "person.birth_country": "birth",
  "person.citizenship": "citizenship",
  "person.passport_country_of_issue": "travel_document",
};
/** A pick list for a country fact, or null. Birth and citizenship: the country's name as the form prints it. The passport's
 *  issuer: the form's own travel-document code ("ISR"), which passport reads save and the release's conditions compare
 *  ("asked only when the passport's issuer is ISR"), shown by the country's name; where lines share a code, the other
 *  lines are answered by their whole printed line (TRAVEL_DOCUMENT_LINE). The filler finds both (p5/transforms.ts codeFor). */
export function countryOptions(fact: string): { key: string; label: string }[] | null {
  const which = COUNTRY_LIST_OF[fact];
  if (!which) return null;
  const byLine = new Map(Object.entries(TRAVEL_DOCUMENT_LINE).map(([code, line]) => [line, code]));
  return COUNTRY_LISTS[which].names.map((n) => { const m = /^[A-Z]{1,3} \((.+)\)$/.exec(n); return m ? { key: byLine.get(n) ?? n, label: m[1] } : { key: n, label: n }; })
    .sort((a, b) => a.label.localeCompare(b.label));
}

// ------------------------------------------------------------------ the question in client words

/** A citation the library keeps at the end of a meaning ("(IMM 5257, Background information, Question 6)", "(Guide 5269,
 *  …)"): it says where the wording comes from, so staff keep it and the client's question leaves it out. */
const CITATION = /\s*\((?:[A-Z]{2,5} ?\d{3,5}\b|Guide \d|IRPR|IRPA|R\d)(?:[^()]|\([^()]*\))*\)\s*\.?\s*$/;
const ASIDE = /\s*\((?:[^()]|\([^()]*\))*\)/g;
/** "Whether <someone> <verb> …" as a question: the verb leads ("is" → "Are you", "Is the address"). */
const VERBS: Record<string, [string, string]> = { is: ["Are", "Is"], was: ["Were", "Was"], has: ["Have", "Has"], had: ["Had", "Had"], will: ["Will", "Will"], can: ["Can", "Can"], could: ["Could", "Could"], would: ["Would", "Would"], does: ["Do", "Does"], did: ["Did", "Did"], should: ["Should", "Should"] };
const PERSON = "the person|the applicant|this person";
const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);

/** Words about "the person" (and their pronouns) put to the one asked; the verb after agrees ("you currently live").
 *  "The person or institution to be visited" is someone else, and stays. */
const BE: Record<string, string> = { is: "are", was: "were", has: "have", does: "do" };
function toWhom(text: string, a: Asked): string {
  const [you, your] = a.self ? ["you", "your"] : ["they", "their"];
  const P = `(?:${PERSON})(?! or institution)`;
  return text
    .replace(new RegExp(`^(.+) of ${P}$`, "i"), (_, what: string) => `${cap(your)} ${what[0].toLowerCase()}${what.slice(1)}`)
    .replace(new RegExp(`\\b${P}'s\\b`, "gi"), your)
    .replace(/^Person's\b/, cap(your))
    // Review I1: after a preposition or "contact" the person is the object: "for them", "by them" (never "for they").
    .replace(new RegExp(`\\b(for|by|to|with|from|about|of|contact) ${P}\\b`, "gi"), (_, w: string) => `${w} ${a.self ? "you" : "them"}`)
    .replace(new RegExp(`\\b(is|was|has|does) ${P}\\b`, "gi"), (_, v: string) => `${BE[v.toLowerCase()]} ${you}`)
    .replace(new RegExp(`\\b${P}((?: (?:currently|still|also|usually))?) (\\w+)\\b`, "gi"), (_, adv: string, v: string) => `${you}${adv} ${BE[v.toLowerCase()] ?? (/^\w{2,}[^aisu\W]s$/.test(v) && !/^(?:as|us|his|this|was)$/i.test(v) ? v.replace(/ies$/, "y").replace(/(?<=sh|ch|x|z)es$/, "").replace(/s$/, "") : v)}`)
    .replace(new RegExp(`\\b${P}\\b`, "gi"), you)
    .replace(new RegExp(`\\b${you} are or was\\b`, "g"), `${you} are or were`)
    .replace(/\btheir\b/g, your)
    .replace(/\bthemselves\b/g, a.self ? "yourself" : "themselves");
}

/** "Whether the person has ever used another name" → "Have you ever used another name?"; "Whether the residential
 *  address is the same as …" → "Is the residential address the same as …?"; null when the words are not that shape.
 *  A leading phrase ("Whether, for this trip, the person will use …") leads the question. */
function yesNoQuestion(text: string, a: Asked): string | null {
  // First with a verb that leads a question for any subject, then any verb ("holds") after a person.
  const m = [Object.keys(VERBS).join("|"), "\\w+"].map((verbs) => new RegExp(`^Whether(?:,\\s*(.+?),)?\\s+(${PERSON}|(?:the|an?) [\\w-]+(?: [\\w-]+){0,3}?)(?: or (a family member))? (${verbs}) (.+)$`, "i").exec(text)).find(Boolean);
  if (!m) return null;
  const [, lead, subject, also, verb, rest] = m, v = verb.toLowerCase(), person = new RegExp(`^(?:${PERSON})$`, "i").test(subject);
  const who = person ? (a.self ? "you" : "they") + (also ? ` or ${also}` : "") : subject, plural = person && !also;
  let q: string;
  if (VERBS[v]) q = `${VERBS[v][plural ? 0 : 1]} ${who} ${rest}`;
  else if (person && /^\w+s$/.test(v) && !/ss$/.test(v)) q = `${plural ? "Do" : "Does"} ${who} ${v.replace(/ies$/, "y").replace(/(?<=[sxz]|ch|sh)es$/, "").replace(/s$/, "")} ${rest}`;
  else return null;
  q = toWhom(q, a);
  return `${lead ? `${cap(lead)}, ${q[0].toLowerCase()}${q.slice(1)}` : q}?`;
}

/** Drafted client wordings (Sample: drafted in PL-16, not yet confirmed by the immigration expert, P-170) for the
 *  questions the rule above cannot put plainly in 20 words. Each keeps the official question's meaning (a Yes still means
 *  what the form's Yes means); its full words stay in "Why we ask". {you} {them} {your} {yourself} read "they" "them"
 *  "their" "themselves" when the client answers for someone else. */
export const DRAFTED: Readonly<Record<string, string>> = {
  "person.minor_studying_without_parent": "Are {you} 17 or younger and coming to study in Canada without a parent or legal guardian?",
  "person.present_at_marriage_ceremony": "Were {you} physically present at {your} own marriage ceremony?",
  "person.consents_to_research_contact": "May IRCC, or an organization for it, contact {them} about services {you} received, for research, performance measurement or evaluation?",
  "person.ill_treatment_of_prisoners_or_civilians": "Have {you} ever seen or taken part in ill treatment of prisoners or civilians, looting, or desecration of religious buildings?",
  "person.ill_treatment_witnessed_or_participated": "Have {you} ever seen or taken part in ill treatment of prisoners or civilians, looting, or desecration of religious buildings?",
  "person.bg_tb_contact": "In the past two years, have {you} or a family member had lung tuberculosis or close contact with it?",
  "person.tuberculosis_in_past_two_years": "In the past two years, have {you} or a family member had lung tuberculosis or close contact with it?",
  "person.tb_exposure_past_two_years": "In the past two years, have {you} or a family member had lung tuberculosis or close contact with it?",
  "person.background_tb_exposure": "In the past two years, have {you} or a family member had lung tuberculosis or close contact with it?",
  "person.background_violent_org_association": "Have {you} ever been a member of or linked with a group that used or urged political or religious violence?",
  "person.violent_organization_association": "Have {you} ever been a member of or linked with a group that used or urged political or religious violence?",
  "person.bg_violent_org_membership": "Have {you} ever been a member of or linked with a group that used or urged political or religious violence?",
  "person.background_refusal": "Have {you} ever been refused a visa or permit, denied entry, or ordered to leave any country?",
  "person.background_medical_disorder": "Do {you} have a physical or mental disorder that needs social or health services, other than medication?",
  "person.health_condition_requiring_services": "Do {you} have a physical or mental disorder that needs social or health services, other than medication, in Canada?",
  "person.background_criminal": "Have {you} ever committed, been arrested for, charged with or convicted of a criminal offence?",
  "person.criminal_history": "Have {you} ever committed, been arrested for, charged with or convicted of a criminal offence?",
  "person.overstayed_or_unauthorized_in_canada": "Have {you} ever stayed in Canada beyond {your} status, or studied or worked there without permission?",
  "person.previously_applied_to_canada": "Have {you} applied before to enter or stay in Canada?",
  "person.military_service": "Have {you} served in a military, militia, civil defence unit, security organization or police force?",
  "person.has_military_or_security_service": "Have {you} served in any military, militia, civil defence, security organization or police force, including national service, reserves or volunteers?",
  "person.has_held_government_position": "Have {you} ever held a government position, such as civil servant, judge, police officer or mayor?",
  "person.lived_elsewhere_past_5y": "In the past five years, have {you} lived over 6 months outside {your} citizenship and current residence countries?",
  "person.minor_other_parent_not_sponsor": "Is this a child under 18 getting an immigrant visa, whose other legal parent is not the sponsor?",
  "person.gender_identifier_differs_from_documents": "Is the gender identifier {you} choose different from the one on {your} Canadian document or, without one, {your} passport?",
  "person.national_israeli_passport": "For this trip, will {you} use a National Israeli passport?",
  "person.taiwan_passport_with_personal_id_number": "For this trip, will {you} use a Taiwan passport that shows {your} personal identification number?",
  "person.accompanies_subject": "Will {you} come to Canada with the principal applicant?",
  "case.accompanies_principal_applicant": "Will the family member come to Canada with the principal applicant?",
  "case.subject_is_principal_applicant": "Is this form about the principal applicant, not their spouse, partner or dependent child?",
  "case.visit_contact_relationship": "How is the person or organisation you will visit in Canada related to you?",
  "relationship.accompanies_subject_to_canada": "Will this family member come to Canada with the applicant?",
  "relationship.has_no_siblings": "Is it true that {you} have no brothers or sisters at all?",
  "relationship.has_no_children": "Is it true that {you} have no children at all?",
  "relationship.child_relationship_type": "How is this child related to {them}: natural son or daughter, stepchild or adopted child?",
  "relationship.joint_residence_lease_mortgage_or_purchase": "Did {you} and {your} partner jointly sign a lease, mortgage or purchase agreement for the home {you} share?",
  "relationship.joint_property_other_than_residence": "Do {you} and {your} partner jointly own property other than {your} home?",
  "relationship.joint_financial_accounts": "Do {you} and {your} partner hold joint bank, trust, credit union or charge card accounts?",
  "relationship.common_law_declared_for_canadian_income_tax": "Have {you} and {your} partner declared {your} common-law union under the Canadian Income Tax Act?",
  "case.uses_representative": "Are you using a representative, or appointing, updating or cancelling one?",
  "case.authorizes_release_to_designated_individual": "May IRCC and the CBSA share information from your file with someone other than you?",
  "case.release_authorization_action": "Are you giving or withdrawing permission to share your file with a person you name?",
  "case.student_living_arrangement_in_canada": "Where will the student live in Canada: with the custodian, in a school dormitory, or with someone else?",
  "case.applied_for": "What does this application ask for? Choose all that apply.",
  "case.requests_sex_identifier_change": "Is this a request to change the sex or gender identifier on an IRCC document?",
  "case.csq_received": "Have you received a Certificat de sélection du Québec (CSQ)?",
  "person.gender": "What is {your} gender?",
};
/** PL-16c: the template words a client wording may use ({you} …), so a wording a person writes is checked before it is saved. */
export const CLIENT_WORD_SLOTS = ["you", "them", "your", "yourself"] as const;
function fromDraft(t: string, a: Asked): string {
  const words: Record<string, [string, string]> = { you: ["you", "they"], them: ["you", "them"], your: ["your", "their"], yourself: ["yourself", "themselves"] };
  return cap(t.replace(/\{(\w+)\}/g, (m, k: string) => { if (!words[k.toLowerCase()]) return m; const w = words[k.toLowerCase()][a.self ? 0 : 1]; return k[0] === k[0].toUpperCase() ? cap(w) : w; }));
}

/** The question as the client reads it: drafted words first, else the library's words put to the one asked, without the
 *  closing citation; a yes/no "Whether …" becomes a question; over 20 words, asides in brackets go (they stay in the
 *  official wording). Never more than the official words say. */
export function clientQuestion(fact: string, official: string, a: Asked): string {
  if (a.released) return fromDraft(a.released, a);
  if (DRAFTED[fact] && !a.authored && !a.frozen) return fromDraft(DRAFTED[fact], a);
  const plain = official.replace(CITATION, "").trim().replace(/\.$/, "").replace(/^Free-text /, "")
    // Fresh review N2: staff phrasing a client does not use. The answer is the client's own statement anyway, and the
    // repeating section ("Personal history") already says which period a row is.
    .replace(/,? as stated by (?:the person|the applicant|you)$/i, "").replace(/\b(?:during|for) one personal history period\b/g, "in this period").replace(/\bwhere one personal history period took place\b/g, "for this period");
  const asked = yesNoQuestion(plain, a) ?? cap(toWhom(plain, a));
  if (wordCount(asked) <= MAX_CLIENT_WORDS) return asked;
  const short = asked.replace(ASIDE, "").replace(/\s+([?,.])/g, "$1").trim();
  return short;
}

/** "Why we ask", in the client's words, from the release's reason (engine/render.ts): which forms read the answer, or
 *  what it decides; a condition ("Asked only when …") is already in words. */
export function clientWhy(why: string, reword?: (quoted: string) => string): string {
  // Fresh review N1: a question the reason quotes ("Asked only when "…" is Yes") is quoted as the client was asked it.
  if (reword) why = why.replace(/"([^"]+)"/g, (_m, t: string) => `"${reword(t)}"`);
  const read = /^read by (.+?) \(\d+ form fields?\)$/.exec(why);
  if (read) { const forms = read[1].split(", "); return forms.length === 1 ? `Form ${forms[0]} asks for it.` : `Forms ${forms.slice(0, -1).join(", ")} and ${forms.at(-1)} ask for it.`; }
  const decides = /^decides whether (.+?) applies to .+$/.exec(why);
  if (decides) return `Your answer decides whether ${decides[1]} is needed.`;
  const docDecides = /^decides whether (.+?) is (?:needed|required|asked).*$/.exec(why);
  if (docDecides) return `Your answer decides whether ${docDecides[1]} is needed.`;
  // Break B5 (round 2: one key or several, render.ts joins them with ", "; and its "(true)"/"(false)" tail): "(waiting for person.has_national_id)" names a fact key, which is not for the client.
  const plain = why.replace(/\s*\((?:waiting for [^)]*|true|false)\)$/, "").replace(/\.$/, "");
  return plain ? `${cap(plain)}.` : "";
}
