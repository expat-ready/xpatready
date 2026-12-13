// MINOR-BATCH-F3 (forms lane): the pure checks of the batch's fixes, each with a passing and a failing case. No database,
// no server, no model call (US$0).
//   QA-348, QA-379 (C7.3, P-242): the answer sheet's Source column (engine/runtime/answer-sheet.ts originOf);
//   QA-350 (C3.16): the field page's Repeats choice in the words of its "Asked about" (web/src/pages/scope-words.ts);
//   QA-362 (C7.2, C10.2): the "Before filing, on the PDF" phone step names its question and never says an unwritten
//     number is written (engine/form-steps.ts personSteps F1);
//   QA-442 (C6.2): a choice is offered in words, never its stored code (engine/runtime/case.ts optionsOf).
//   tsx studio/tests/check_forms_minor_batch_f3.ts
import { originOf, sourceOf, sheetOf } from "../engine/runtime/answer-sheet.ts";
import { personSteps } from "../engine/form-steps.ts";
import { optionsOf } from "../engine/runtime/case.ts";
import { perPersonWords, SCOPE_PILL } from "../web/src/pages/scope-words.ts";
import type { BoxRow } from "../engine/render.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();

// ---- QA-348, QA-379: the Source column
const at = "2026-11-10T00:00:00.000Z";
const answers = [
  // QA-348: the client typed SAMPLEDE; the officer resolved the check keeping the passport's SAMPLED (a document_read
  // version whose origin is the client's first answer, as case-documents.ts writes it).
  { subjectId: "subj-a", field: "person.family_name", channel: "document_read", origin: { channel: "questionnaire", actor: "client", at } },
  // A client's answer the officer confirmed: the client stays its source.
  { subjectId: "subj-a", field: "person.given_names", channel: "agent_view", origin: { channel: "questionnaire", actor: "client", at } },
  // Review I1: the client's own value an officer checked against a document (case-documents.ts) stays the client's.
  { subjectId: "subj-a", field: "person.date_of_birth", channel: "checked_against_document", origin: { channel: "questionnaire", actor: "client", at } },
  // QA-379: the funds for the stay, an application fact held on the case subject, read from a document.
  { subjectId: "subj-case", field: "case.funds_available_cad", channel: "document_read", origin: null },
  { subjectId: "subj-case", field: "case.visit_purpose", channel: "questionnaire", origin: null },
];
const origin = originOf(answers, "subj-case");
ok("C7.3 pass (QA-348): a person's value kept from the document after a check names Document, though the client typed the first answer", sourceOf(origin("subj-a", "person.family_name")) === "Document", origin("subj-a", "person.family_name"));
ok("C7.3 fail (QA-348): an answer the client gave and the officer confirmed still names Client (its first channel)", sourceOf(origin("subj-a", "person.given_names")) === "Client");
ok("C7.3 fail (review I1): a client's value checked against a document (not read from it) still names Client", sourceOf(origin("subj-a", "person.date_of_birth")) === "Client", origin("subj-a", "person.date_of_birth"));
ok("C7.3 pass (QA-379): an application fact (box about \"case\") read from a document names Document, not Case officer", sourceOf(origin("case", "case.funds_available_cad")) === "Document", origin("case", "case.funds_available_cad"));
ok("C7.3 pass (QA-379): an application fact the client answered names Client", sourceOf(origin("case", "case.visit_purpose")) === "Client");
ok("C7.3 fail (QA-379): a fact with no answer gives no origin (the caller looks for the answer that vouches for it)", origin("case", "case.none") === undefined && origin("subj-b", "person.family_name") === undefined);
const box = (path: string, fact: string, about: string, value: unknown): BoxRow =>
  ({ box: `IMM_5257[0].${path}`, caption: fact, fact, meaning: null, about, about_label: about === "case" ? "The application" : "Client A", row: null, coverage: "confirmed fact", detail: "", value });
const sheet = sheetOf({ basis: "form_parts", parts: [{ key: "p5", title: "Details of visit to Canada", named: true, fieldKeys: ["IMM_5257[0].Funds[0]", "IMM_5257[0].Name[0]"] }] },
  [box("Funds[0]", "case.funds_available_cad", "case", 14200), box("Name[0]", "person.family_name", "subj-a", "SAMPLED")], origin, new Map(), new Map());
const line = (fact: string) => sheet.sections.flatMap((x) => x.answers).find((a) => a.fact === fact);
ok("C7.3 pass (QA-379, QA-348): on the sheet, the funds (The application) and the kept family name both say Document", line("case.funds_available_cad")?.source === "Document" && line("person.family_name")?.source === "Document", sheet.sections[0]?.answers.map((a) => [a.fact, a.source]));

// ---- QA-350: the Repeats choice
ok("C3.16 pass (QA-350): a Household field's per-person choice says it is asked once for the household", perPersonWords("HOUSEHOLD") === "Once for the household (set by Asked about)");
ok("C3.16 pass (QA-350): an Organisation field's says once for the employer", perPersonWords("ORGANISATION") === "Once for the employer (set by Asked about)");
ok("C3.16 fail (QA-350): no Household or Organisation field says \"For each person\"", !/each person/i.test(perPersonWords("HOUSEHOLD") + perPersonWords("ORGANISATION")));
ok("C3.16 pass: a field about each person keeps \"For each person the forms need\"", perPersonWords("CLIENT_LEVEL") === "For each person the forms need" && perPersonWords(null) === "For each person the forms need" && SCOPE_PILL.HOUSEHOLD === "once for the household");

// ---- QA-362: the phone step on the PDF (IMM 5257's own field names and captions)
const P = "form1[0].Page2[0].ContactInformation[0].contact[0]";
const phone = (block: string, q: number) => [
  { data_path: `${P}.${block}.CanadaUS[0]`, caption: "Canada/US", ui: "checkButton" },
  { data_path: `${P}.${block}.NANumber[0].AreaCode[0]`, caption: "No.", ui: "textEdit" },
  { data_path: `${P}.${block}.NANumber[0].FirstThree[0]`, caption: `Question ${q} 3 digit Exchange Number`, ui: "textEdit" },
  { data_path: `${P}.${block}.NANumber[0].LastFive[0]`, caption: `Question ${q} 4 digit Subscriber Number`, ui: "textEdit" },
];
const fields = [...phone("PhoneNumbers[0].Phone[0]", 3), ...phone("PhoneNumbers[0].AltPhone[0]", 4), ...phone("FaxEmail[0].Phone[0]", 5)];
// The writer ticks the switch for a +1 number but writes no North American part (the QA-361 story case).
const ticked = personSteps(fields, { [`${P}.PhoneNumbers[0].Phone[0].CanadaUS[0]`]: "1", [`${P}.PhoneNumbers[0].AltPhone[0].CanadaUS[0]`]: "1", [`${P}.FaxEmail[0].Phone[0].CanadaUS[0]`]: "1" }).filter((x) => x.finding === "F1");
ok("C7.2 fail (QA-362): with the switch ticked and no number part written, no step says the number is already written", ticked.length === 3 && ticked.every((x) => !/already written/.test(x.say) && /type the number by hand/.test(x.say)), ticked.map((x) => x.say.slice(0, 120)));
ok("C7.2 pass (QA-362): each step names its question (telephone, alternate telephone, fax), never \"this telephone number\"", ticked[0]?.say.startsWith("Question 3, the telephone number:") && ticked[1]?.say.startsWith("Question 4, the alternate telephone number:") && ticked[2]?.say.startsWith("Question 5, the fax number:") && new Set(ticked.map((x) => x.say)).size === 3, ticked.map((x) => x.say.slice(0, 60)));
const written = personSteps(fields, { [`${P}.PhoneNumbers[0].Phone[0].CanadaUS[0]`]: "1", [`${P}.PhoneNumbers[0].Phone[0].NANumber[0].AreaCode[0]`]: "416", [`${P}.PhoneNumbers[0].Phone[0].NANumber[0].FirstThree[0]`]: "555", [`${P}.PhoneNumbers[0].Phone[0].NANumber[0].LastFive[0]`]: "0100" }).filter((x) => x.finding === "F1");
ok("C7.2 pass: when the number parts are written, the step still says the number is written and the click shows it", written.length === 1 && /The number is already written/.test(written[0].say) && written[0].boxes.length === 4);

// ---- QA-442: choices in words
const snap = (entries: { fact: string; transform: string }[], fields: { id: string; value_type: string; answer_list?: unknown }[]) =>
  ({ canonical_fields: fields, field_maps: [{ form_number: "IMM 5646", form_edition: "IMM 5646 (Sample)", entries: entries.map((e, i) => ({ data_path: `F[0].Box${i}[0]`, caption: "A choice", outcome: "mapped", ...e })) }], placements: [], forms: [], sections: [] } as unknown as Snapshot);
const custody = optionsOf(snap([{ fact: "case.student_living_arrangement_in_canada", transform: "code_list:imm5646.residence_arrangement (with_appointed_custodian=1, school_dormitory=2, another_person=3)" }], [{ id: "case.student_living_arrangement_in_canada", value_type: "choice" }]), "case.student_living_arrangement_in_canada");
ok("C6.2 pass (QA-442): the custodianship choices read as words, their stored keys kept", JSON.stringify(custody) === JSON.stringify([{ key: "with_appointed_custodian", label: "With appointed custodian" }, { key: "school_dormitory", label: "School dormitory" }, { key: "another_person", label: "Another person" }]), custody);
const release = optionsOf(snap([
  { fact: "person.release_choice", transform: "code_list:imm5475.release_choice (authorize=4, withdraw=6)" },
  { fact: "person.release_choice", transform: "code_list:imm5475.RadioButtonList (4=authorize release, 6=withdraw authorization)" },
], [{ id: "person.release_choice", value_type: "choice" }]), "person.release_choice");
ok("C6.2 pass (QA-442): \"Your declaration\" offers the form's own words for the same codes (written code first on the other list)", JSON.stringify(release) === JSON.stringify([{ key: "authorize", label: "Authorize release" }, { key: "withdraw", label: "Withdraw authorization" }]), release);
const rep = optionsOf(snap([{ fact: "case.representative_action", transform: "code_list:imm5476.representative_action (1=appoint, 2=update contact information, 3=cancel)" }], [{ id: "case.representative_action", value_type: "choice" }]), "case.representative_action");
ok("C6.2 pass (review I2): a list written code first offers the form's own words, even one lower-case word, capitalised; keys kept", JSON.stringify(rep) === JSON.stringify([{ key: "1", label: "Appoint" }, { key: "2", label: "Update contact information" }, { key: "3", label: "Cancel" }]), rep);
ok("C6.2 fail (QA-442): no choice is shown as a stored code", ![...(custody ?? []), ...(release ?? [])].some((o) => /^[a-z_]+$/.test(o.label)));
const named = optionsOf(snap([{ fact: "case.visa_type", transform: "code_list:imm5257.visa_type (VisitorVisa, Transit)" }, { fact: "person.marital", transform: "code_list:imm5707.marital_status (Common-law=1, Single=2)" }], [{ id: "case.visa_type", value_type: "choice" }]), "case.visa_type");
ok("C6.2 pass: a list already in words is unchanged (\"VisitorVisa\" reads \"Visitor visa\")", JSON.stringify(named) === JSON.stringify([{ key: "VisitorVisa", label: "Visitor visa" }, { key: "Transit", label: "Transit" }]), named);

if (summary()) process.exit(1);
