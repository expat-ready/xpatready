// PL-1 (G1, "case page under 2 s"; P-502 root cause): the case page's reads did the same whole-case work again and again.
// formCoverage rendered the whole case (every form for every person) for each form × person it was asked about; factsOf
// split every key of the case's facts for each condition; shapeOf / optionsOf scanned every map entry of the release for
// each field; isOathBox worked the oath block out again for each box. Each is now worked out once per read, and gives
// exactly what the old way gave. On a tiny synthetic release (no server, no database; US$0):
//  1. One read (one answers array) renders the case once for all its forms × people; a new read, an answer added, another
//     day or the firm record's variant renders again (the memo never serves another read's facts).
//  2. Each coverage equals the one a fresh read gives (the memo changes no answer, no box, no fact).
//  3. factsOf, shapeOf, optionsOf and isOathBox give exactly what the old scans gave, on the same inputs.
// Mutation: drop the memo in caseRender (forms.ts) and check 1 fails (one render per form × person again).
//   tsx studio/tests/runtime/check_pl1_shared_render.ts
import { optionsOf, shapeOf, type Answer, type Participant } from "../../engine/runtime/case.ts";
import { formCoverage, renderCount } from "../../engine/runtime/forms.ts";
import { factsOf } from "../../engine/resolver.ts";
import { isOathBox, oathBoxes } from "../../engine/form-steps.ts";
import { FILING, type Known } from "../../contracts/resolver.ts";
import type { Snapshot } from "../../engine/snapshot.ts";
import { recorder } from "./api.ts";

const { ok, summary } = recorder();
const TODAY = new Date("2026-12-08T12:00:00Z");
const S = {
  contract_version: "combination-config/v0", mode: "release",
  combination: { key: "t", label: "Test", program: "p", pathway: null, participants: [{ role: "principal", min: 1, max: 1 }, { role: "spouse_or_partner", min: 0, max: 1 }], source_basis: "SOURCE_BACKED", basis_note: "" },
  canonical_fields: [
    { id: "person.phone_number", meaning: "Telephone number", value_type: "text" },
    { id: "person.sex", meaning: "Sex", value_type: "single_choice" },
    { id: "person.applying_from_country", meaning: "Country applying from", value_type: "text" },
    { id: "person.current_residence_country", meaning: "Country of residence", value_type: "text" },
    { id: "representative.membership_id", meaning: "Membership ID", value_type: "text" },
  ],
  sections: [{ id: "personal", title: "Personal" }],
  placements: ["person.phone_number", "person.sex", "person.applying_from_country", "person.current_residence_country"].map((fact) => ({ fact, section_id: "personal", repeats: "per_person", collected_from: "client_questionnaire" }))
    .concat([{ fact: "representative.membership_id", section_id: "personal", repeats: "per_person", collected_from: "profile_record" }]),
  forms: [
    { form_number: "F OWN", title: "Own", who: "principal_applicant", status: "always" },
    { form_number: "F SAME", title: "Same as", who: "spouse_or_partner", status: "always" },
    { form_number: "F BOTH", title: "Both", who: "each_applicant", status: "always" },
    { form_number: "F REP", title: "Representative", who: "each_applicant", status: "always" },
  ],
  field_maps: [
    { form_number: "F OWN", form_edition: "F OWN (01-2026)", entries: [
      { data_path: "own.cc", outcome: "mapped", fact: "person.phone_number", person: "form_subject", row: null, transform: "phone_part:country_calling_code" },
      { data_path: "own.sex", outcome: "mapped", fact: "person.sex", person: "form_subject", row: null, transform: "code_list:own.sex (Female=F, Male=M, Another gender=X)" },
    ] },
    { form_number: "F SAME", form_edition: "F SAME (01-2026)", entries: [
      { data_path: "same.from", outcome: "mapped", fact: "person.applying_from_country", person: "form_subject", row: null, transform: "as_is; max 40 characters" },
      { data_path: "same.yn", outcome: "mapped", fact: "person.applying_from_country", person: "form_subject", row: null, transform: "derived:person.applying_from_country equals person.current_residence_country -> yes_no_code:Y/N" },
    ] },
    { form_number: "F BOTH", form_edition: "F BOTH (01-2026)", entries: [
      { data_path: "both.cor", outcome: "mapped", fact: "person.current_residence_country", person: "form_subject", row: null, transform: "as_is" },
      { data_path: "both.sex", outcome: "mapped", fact: "person.sex", person: "form_subject", row: null, transform: "as_is" },
    ] },
    { form_number: "F REP", form_edition: "F REP (11-2021)", entries: [
      { data_path: "rep.id", outcome: "mapped", fact: "representative.membership_id", person: "representative", row: null, transform: "as_is" },
    ] },
  ],
  document_requirements: [], document_types: [], rules: [], derived_fields: [], checks: [],
} as unknown as Snapshot;
const people: Participant[] = [
  { subjectId: "case", role: "case", label: "The application", applies: true },
  { subjectId: "p", role: "principal", label: "Principal", applies: true },
  { subjectId: "s", role: "spouse_or_partner", label: "Spouse", applies: true },
];
let n = 0;
const ans = (subjectId: string, field: string, value: unknown): Answer => ({ id: `a${++n}`, subjectId, field, rowKey: null, value, status: "VERIFIED", channel: "agent_view", actor: "user-O", at: TODAY.toISOString() });
const read = () => [ans("p", "person.phone_number", "+1 416 555 0100"), ans("p", "person.sex", "F"), ans("p", "person.current_residence_country", "India"),
  ans("s", "person.applying_from_country", "India"), ans("s", "person.current_residence_country", "India"), ans("s", "person.sex", "M")];
const asked: [string, string][] = [["F OWN", "p"], ["F BOTH", "p"], ["F BOTH", "s"], ["F SAME", "s"]];
const strip = (x: unknown) => JSON.stringify(x);

// 1. One render per read.
const answers = read(), rows: never[] = [];
const before = renderCount.n;
const once = asked.map(([form, who]) => formCoverage(S, people, answers, rows, form, who, TODAY));
ok("PL1-R1 pass: one read's 4 form × person coverages render the case once (was once each)", renderCount.n - before === 1, { renders: renderCount.n - before, asked: asked.length });
ok("PL1-R1 setup: every coverage is worked out (none null)", once.every(Boolean), once.map((c) => !!c));
const again = renderCount.n;
formCoverage(S, people, answers, rows, "F OWN", "p", new Date(TODAY.getTime() + 60_000));
ok("PL1-R2 pass: the same read a minute later on the same day renders nothing new", renderCount.n === again, renderCount.n - again);
// 2. Never another read's facts.
const other = read();
formCoverage(S, people, other, rows, "F OWN", "p", TODAY);
ok("PL1-R3 fail: a new read (another answers array) renders again", renderCount.n === again + 1, renderCount.n - again);
other.push(ans("p", "person.applying_from_country", "Canada"));
const grown = formCoverage(S, people, other, rows, "F BOTH", "p", TODAY);
ok("PL1-R4 fail: an answer added to the same read renders again, and the coverage reads it", renderCount.n === again + 2, renderCount.n - again);
ok("PL1-R4 setup: the grown read still covers F BOTH", !!grown && grown.boxes.length === once[1]!.boxes.length);
formCoverage(S, people, answers, rows, "F OWN", "p", new Date("2026-12-09T12:00:00Z"));
ok("PL1-R5 fail: another day renders again (ages are worked out on the day)", renderCount.n === again + 3, renderCount.n - again);
const r0 = renderCount.n;
const rep = formCoverage(S, people, answers, rows, "F REP", "p", TODAY);
ok("PL1-R6 fail: a form naming the representative renders with the firm record's facts (its own variant, QA-296)", renderCount.n === r0 + 1 && !!rep, renderCount.n - r0);
// 3. The same coverages as a fresh read gives.
const fresh = asked.map(([form, who]) => formCoverage(S, people, read().map((a, i) => ({ ...a, id: answers[i].id })), rows, form, who, TODAY));
ok("PL1-R7 pass: each coverage from the shared render equals a fresh read's (boxes, facts, values)", once.every((c, i) => strip(c) === strip(fresh[i])), asked.filter((_, i) => strip(once[i]) !== strip(fresh[i])));

// 4. factsOf, shapeOf, optionsOf, isOathBox: the same answers as the old scans.
const oldFactsOf = (known: Known, about: string) => { const out: Record<string, unknown> = {}; for (const [k, v] of known) { const [a, f, row] = k.split("|"); if (row === undefined && (a === FILING || a === about)) out[f] = v.value; } return out; };
const known: Known = new Map();
const v = (value: unknown) => ({ value, status: "confirmed" as const, source: "t" });
for (const [k, x] of [[`${FILING}|case.fact`, 1], ["p|person.sex", "F"], ["p|person.child_name|0", "row"], ["s|person.sex", "M"], [`${FILING}|person.sex`, "X"], ["p/parent_1|person.sex", "F"],
  ["p|person.phone_number", ""], ["pp|person.sex", "no"], ["p|a|b|c", "deep"], [`${FILING}|person.sex|1`, "row"]] as const) known.set(k, v(x));
const abouts = ["p", "s", "p/parent_1", FILING, "pp", "nobody"];
ok("PL1-F1 pass: factsOf gives the old answer for every person (own and the filing's facts, in map order; never a row, never another person's)", abouts.every((a) => strip(factsOf(known, a)) === strip(oldFactsOf(known, a))), abouts.map((a) => [a, factsOf(known, a)]));
const oldEntries = (field: string) => (S.field_maps as { entries: { fact?: string | null; transform?: string | null }[] }[]).flatMap((m) => m.entries.filter((e) => e.fact === field));
const facts = ["person.phone_number", "person.sex", "person.applying_from_country", "person.current_residence_country", "representative.membership_id", "not.in.release"];
ok("PL1-F2 pass: shapeOf reads the same map entries as before (phone part, choices, length)", shapeOf(S, "person.phone_number").phone && strip(shapeOf(S, "person.sex").choices) === strip(["Female", "Male", "Another gender"]) && shapeOf(S, "person.applying_from_country").maxLength === 40,
  facts.map((f) => [f, shapeOf(S, f)]));
ok("PL1-F3 pass: optionsOf labels the answers as before", strip(optionsOf(S, "person.sex")) === strip([{ key: "Female", label: "Female" }, { key: "Male", label: "Male" }, { key: "Another gender", label: "Another gender" }]), optionsOf(S, "person.sex"));
(S.field_maps as { entries: unknown[] }[])[2].entries.push({ data_path: "both.from", outcome: "mapped", fact: "person.applying_from_country", person: "form_subject", row: null, transform: "as_is; max 12 characters" });
ok("PL1-F4 fail: a map entry added after a first read counts (the index is made again): the shorter limit wins", shapeOf(S, "person.applying_from_country").maxLength === 12 && oldEntries("person.applying_from_country").length === 3, shapeOf(S, "person.applying_from_country"));
const inv = [{ data_path: "a.Name", caption: "Name" }, { data_path: "a.Sig", ui: "signature" }, { data_path: "oath.Where", caption: "Declared before me at" }, { data_path: "oath.Date", caption: "Date" },
  { data_path: "b.Commissioner", caption: "Person who administers the declaration" }, { data_path: "oath.Go", ui: "button" }];
const oldIsOath = (b: (typeof inv)[number]) => oathBoxes(inv).some((o) => (o.data_path ?? "") === (b.data_path ?? ""));
ok("PL1-F5 pass: isOathBox marks the same boxes as before (the block, the administering person; never a button)", inv.every((b) => isOathBox(inv, b) === oldIsOath(b)) && inv.filter((b) => isOathBox(inv, b)).length === 3, inv.map((b) => [b.data_path, isOathBox(inv, b)]));
inv.push({ data_path: "oath.Seal", caption: "Seal" });
ok("PL1-F6 fail: a box added to the list after a first read is in the oath block (the set is made again)", isOathBox(inv, inv.at(-1)!), inv.at(-1));

process.exit(summary() ? 1 : 0);
