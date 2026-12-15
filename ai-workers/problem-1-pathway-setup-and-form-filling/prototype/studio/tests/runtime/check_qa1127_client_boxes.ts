// QA-1127 (UX · Major; BIC-19 "client pages hold at most five inputs per page") engine checks, no database, no server,
// US$0: the client's parts (engine/runtime/client-parts.ts) are cut by answer boxes as the client's page draws them
// (contracts/runtime.ts clientBoxes), not by questions. Main put an address (7 boxes) and 3 questions in one part of 10.
// Each rule with a pass and a fail-guard. Fails on main: no `clientBoxes`, no `piece` (the import fails, or part 1 has 10).
// Mutation: count every question as 1 box in clientBoxes and lines 1 and 2 fail; route every problem to piece 1 and line 4
// fails; count a later piece in the totals and line 5 fails; count piece 2 in questionsFor and line 9 fails; route a
// format problem by message only and line 10 fails.
//   tsx studio/tests/runtime/check_qa1127_client_boxes.ts
import { clientBoxes, groupLabel, type QuestionnaireView, type ViewSection } from "../../contracts/runtime.ts";
import { clientParts, PART_BOXES, partMapOf } from "../../engine/runtime/client-parts.ts";
import { progressOf } from "../../engine/runtime/privacy.ts";
import { questionsFor } from "../../engine/runtime/question-count.ts";
import { fieldFormat, formatProblems } from "../../engine/field-format.ts";
import { recorder } from "./api.ts";

const { ok, summary } = recorder();
type Q = ViewSection["questions"][number];
const AT = "2026-12-15T06:00:00Z";
const answerOf = (id: string, value: unknown, problems: string[] = []) => ({ id, value, status: "DECLARED", channel: "questionnaire", by: "client", at: AT, answered: null, problems, confirmed: false }) as unknown as Q["answer"];
const q = (fact: string, value_type = "text", o: { answer?: unknown; problems?: string[]; required?: boolean; options?: number; month?: boolean; subjectId?: string } = {}) => ({
  subjectId: o.subjectId ?? "p0", about_label: "Client A", fact, meaning: fact, label: `Question ${fact}?`, value_type, shape: { maxLength: 200, datePrecision: o.month ? "month" : "day", phone: false, money: false, choices: null },
  section: "s", section_title: "s", collected_from: "client_questionnaire", required: o.required ?? true, hidden: false, why: "", group: null, capacity: null,
  answer: o.answer === undefined ? null : answerOf(`p0|${fact}`, o.answer, o.problems ?? []), rows: [],
  options: o.options ? Array.from({ length: o.options }, (_, i) => ({ key: `o${i}`, label: `Choice ${i}` })) : null, note: null, countries: null, fills: [],
}) as unknown as Q;
function view(qs: Q[], section = "visit", subjectId = "p0"): QuestionnaireView {
  const answered = qs.map((x) => x.answer).filter((a): a is NonNullable<Q["answer"]> => !!a);
  const sec: ViewSection = { subjectId, about_label: "Client A", section, title: "Details of visit", questions: qs, group: null, answered: answered.length, confirmed: 0,
    invalid: answered.filter((a) => a.problems.length).length, missing: qs.filter((x) => x.required && !x.answer).map((x) => x.label),
    problems: qs.flatMap((x) => (x.answer?.problems ?? []).map((message) => ({ kind: "field" as const, field: x.fact, subjectId, row: null, label: x.label, message }))) };
  return { sections: [sec], checks: [{ id: "c1", severity: "warn", message: "Check this.", subjectId, about_label: "Client A", fact: "home", section, illustrative: false }],
    summary: { answered: answered.length, confirmed: 0, missing: sec.missing.length } } as unknown as QuestionnaireView;
}
const boxesOfPart = (s: ViewSection) => s.questions.reduce((n, x) => n + clientBoxes(x), 0);

// 1. The part QA met: an address of 7 boxes and 3 questions (main: one part of 10 boxes).
const qa = view([q("home", "address"), q("a"), q("b"), q("c")]);
const cut = clientParts(qa);
ok("1 fail-guard: the address counts 7 boxes, a date 3, a month 2, a name 3, a choose-all one per choice, a yes/no 1", [clientBoxes(q("x", "address")), clientBoxes(q("x", "date")), clientBoxes(q("x", "date", { month: true })), clientBoxes(q("x", "person_name")), clientBoxes(q("x", "multi_choice", { options: 4 })), clientBoxes(q("x", "yes_no"))].join() === "7,3,2,3,4,1");
ok(`1 pass: no part holds more than ${PART_BOXES} boxes (QA-1127's part 1 was 10)`, cut.sections.every((s) => boxesOfPart(s) <= PART_BOXES), cut.sections.map((s) => `${s.section}:${boxesOfPart(s)}`));
ok("1 pass: the address is asked in 2 pieces, 4 boxes then 3, in the page's order, each in its own part", (() => {
  const ps = cut.sections.flatMap((s) => s.questions.filter((x) => x.fact === "home").map((x) => ({ part: s.section, piece: x.piece })));
  return ps.length === 2 && ps[0].part !== ps[1].part && ps[0].piece?.boxes.join() === "street_number,street_name,apt_unit,city" && ps[1].piece?.boxes.join() === "province,postal_code,country" && ps.every((p) => p.piece?.of === 2);
})(), cut.sections.map((s) => `${s.section}:${s.questions.map((x) => x.fact + (x.piece ? `#${x.piece.index}` : "")).join("+")}`));

// 2. Dates are 3 boxes: 5 dates are never one part (main: one part of 15 boxes).
const dates = clientParts(view(["d1", "d2", "d3", "d4", "d5"].map((f) => q(f, "date"))));
ok("2 pass: 5 dates (15 boxes) are 5 parts of 3, never one part of 15", dates.sections.length === 5 && dates.sections.every((s) => boxesOfPart(s) === 3), dates.sections.map(boxesOfPart));
ok("2 pass: a date and 3 short questions (6 boxes) are two near-equal parts, 3 and 3, never 5 and a stub of 1", clientParts(view([q("d", "date"), q("a"), q("b"), q("c")])).sections.map(boxesOfPart).join() === "3,3");
ok("2 pass: a date and 2 short questions share one part (3 + 1 + 1 = 5)", clientParts(view([q("d", "date"), q("a"), q("b")])).sections.map(boxesOfPart).join() === "5");
ok("2 known limit: a choose-all of 8 choices is 8 ticks and cannot be cut; it stands alone in its part, with nothing beside it", (() => { const v = clientParts(view([q("m", "multi_choice", { options: 8 }), q("a")])); return v.sections.length === 2 && v.sections[0].questions.length === 1; })());

// 3. The parts do not move while the client answers (QA-388): a piece keeps its part on the base.
const base = partMapOf(clientParts(qa));
const answered = view([q("home", "address", { answer: { street_number: "12", street_name: "Main", city: "Pune" }, problems: ["Enter the country."] }), q("a", "text", { answer: "x" }), q("b"), q("c")]);
const onBase = clientParts(answered, base);
ok("3 pass: on the base, each piece and question is in the part it had with no answers (same keys, same order)", JSON.stringify(onBase.sections.map((s) => [s.section, s.questions.map((x) => x.fact + (x.piece?.index ?? ""))])) === JSON.stringify(cut.sections.map((s) => [s.section, s.questions.map((x) => x.fact + (x.piece?.index ?? ""))])));
ok("3 fail-guard: the base names piece 2 apart from piece 1", base.has("p0|home") && base.has("p0|home#2") && base.get("p0|home")!.id !== base.get("p0|home#2")!.id);

// 4. A piece shows only its own boxes' problems; a problem of the whole stays on piece 1.
const piece = (v: QuestionnaireView, i: number) => v.sections.flatMap((s) => s.questions).find((x) => x.fact === "home" && x.piece?.index === i)!;
const both = clientParts(view([q("home", "address", { answer: { street_number: "12" }, problems: ["Enter the street.", "Enter the city or town.", "Enter the country."] }), q("a")]));
ok("4 pass: piece 1 (street, city) shows street and city; piece 2 (country) shows country", piece(both, 1).answer?.problems.join("|") === "Enter the street.|Enter the city or town." && piece(both, 2).answer?.problems.join("|") === "Enter the country.", [piece(both, 1).answer?.problems, piece(both, 2).answer?.problems]);
const whole = clientParts(view([q("home", "address", { answer: "12 Main", problems: ["Enter the address in its parts (street, city, country), as text."] })]));
ok("4 fail-guard: a problem naming no box is piece 1's only (never lost, never twice)", piece(whole, 1).answer?.problems.length === 1 && piece(whole, 2).answer?.problems.length === 0);
ok("4 pass: each part's problem list holds its own piece's (the part with country lists only country)", (() => { const p2 = both.sections.find((s) => s.questions.some((x) => x.piece?.index === 2))!; return p2.problems.map((p) => p.message).join() === "Enter the country."; })());

// 5. Totals and checks count a question once.
ok("5 pass: the view's answered and missing totals are the same as before the cut (the address counted once)", (() => {
  const v = view([q("home", "address", { answer: { street_name: "Main", city: "Pune", country: "India" } }), q("a"), q("b", "text", { answer: "y" })]);
  const after = clientParts(v); return after.summary.answered === v.summary.answered && after.summary.missing === v.summary.missing;
})());
ok("5 pass (review I1): an unanswered address is missing once, on piece 1's part only (\"Still needed\" and progress read the parts' missing lines)", (() => {
  const v = view([q("home", "address"), q("a", "text", { answer: "y" })]), after = clientParts(v);
  const p1 = after.sections.find((s) => s.questions.some((x) => x.piece?.index === 1))!;
  return after.summary.missing === 1 && after.sections.flatMap((s) => s.missing).length === 1 && p1.missing.length === 1;
})());
ok("5 pass (review nit): piece 1 of an address stays with the yes/no that shows it when both fit (1 + 4 boxes)", (() => {
  const v = view([q("moved", "yes_no"), q("home", "address")]); const c = clientParts(v, undefined, () => false, (x) => new Set(x.fact === "home" ? ["moved"] : []));
  return c.sections[0].questions.map((x) => x.fact + (x.piece?.index ?? "")).join() === "moved,home1";
})());
ok("5 pass: a check on the address names piece 1's part", (() => { const p1 = cut.sections.find((s) => s.questions.some((x) => x.fact === "home" && x.piece?.index === 1))!; return cut.checks[0].section === p1.section; })());

// 6. A relative the forms describe is cut too (QA-1127: before, one part of all their questions).
const mother = clientParts(view([q("n1", "person_name", { subjectId: "p0/parent_1" }), q("dob", "date", { subjectId: "p0/parent_1" }), q("pob", "text", { subjectId: "p0/parent_1" }), q("addr", "address", { subjectId: "p0/parent_1" })], "parent", "p0/parent_1"));
ok("6 pass: a mother's name (3), birth date (3), birthplace (1) and address (7) are parts of at most 5 boxes, all hers", mother.sections.every((s) => boxesOfPart(s) <= PART_BOXES && s.subjectId === "p0/parent_1") && mother.sections.length >= 4, mother.sections.map(boxesOfPart));
// 7. A repeating group whose entry is over the cap (an employment entry: 7 questions, two month dates, 9 boxes).
const job = (fact: string, vt = "text", month = false) => ({ ...q(fact, vt, { month }), group: "jobs", rows: [{ row: "r1", index: 0, fits: true, answer: null }] }) as unknown as Q;
const jobsView = (() => { const v = view([job("city"), job("country"), job("employer"), job("from", "date", true), job("title"), job("province"), job("to", "date", true)], "jobs");
  v.sections[0].group = { required: true, client: true, rows: 1, none_apply: null }; v.sections[0].title = "Employment"; v.checks = []; return v; })();
const jobs = clientParts(jobsView);
ok("7 pass: the employment entry (9 boxes) is 2 parts, 5 and 4 boxes, each over the same entry", jobs.sections.map(boxesOfPart).join() === "5,4" && jobs.sections.every((s) => s.questions.every((x) => x.rows.length === 1)), jobs.sections.map((s) => `${s.section}:${boxesOfPart(s)}`));
ok("7 pass: piece 1 keeps the group's key and the list; piece 2 is marked a later piece of it", jobs.sections[0].section === "jobs" && !jobs.sections[0].list_piece && jobs.sections[1].section === "jobs~e2" && jobs.sections[1].list_piece?.index === 2 && !!jobs.sections[1].group);
ok("7 fail-guard: a list whose entry fits (3 questions) stays one part under its own key", (() => { const v = view([job("a"), job("b"), job("c")], "jobs"); v.sections[0].group = { required: true, client: true, rows: 1, none_apply: null }; v.checks = []; const c = clientParts(v); return c.sections.length === 1 && c.sections[0].section === "jobs"; })());
ok("7 pass: a later list piece never counts the list's own missing line or its \"none apply\"", (() => { const v = jobsView; v.sections[0].missing = ["Add your jobs"]; v.sections[0].title = "Employment"; const c = clientParts(v);
  return c.sections[1].missing.length === 0; })());
// 8. Review round 2: a later piece follows its piece 1 (the server's progress, as the client's page reads it).
const prog = (v: QuestionnaireView) => progressOf(v.sections as unknown as Parameters<typeof progressOf>[0]);
const addrOpen = clientParts(view([q("home", "address"), q("a", "text", { answer: "y" })]));
ok("8 pass (review I2): with a required address unanswered, neither of its two parts is done (the second half too)", prog(addrOpen).done === addrOpen.sections.filter((s) => !s.questions.some((x) => x.fact === "home")).length, { done: prog(addrOpen).done, parts: addrOpen.sections.map((s) => s.section) });
ok("8 fail-guard: once the address is answered, both its parts are done", (() => { const c = clientParts(view([q("home", "address", { answer: { street_name: "Main", city: "Pune", country: "India" } })])); return c.sections.length === 2 && prog(c).done === 2; })());
const jobsNone = (required: boolean) => { const v = view([job("city"), job("country"), job("employer"), job("from", "date", true), job("title"), job("province"), job("to", "date", true)].map((x) => ({ ...x, required, rows: [] }) as unknown as Q), "jobs");
  v.sections[0].group = { required, client: true, rows: 0, none_apply: null }; v.sections[0].missing = required ? [groupLabel("Employment")] : []; v.sections[0].title = "Employment"; v.checks = []; return clientParts(v); };
ok("8 pass (review I1): a later piece of an optional list with no entries reads as its list: both done", (() => { const c = jobsNone(false); return c.sections.length === 2 && prog(c).done === 2; })());
ok("8 fail-guard: a later piece of a required list with no entries and no \"none apply\" is not done, as its list", (() => { const c = jobsNone(true); return c.sections.length === 2 && prog(c).done === 0; })());
// 9. Review round 4 I1: the Preview and the Questionnaires chips count a split address once (engine/runtime/question-count.ts).
const four = view([q("home", "address"), q("a"), q("b"), q("c")]);
ok("9 pass (review I1): 4 questions, one an address asked in 2 pieces, count 4 in the client's parts", questionsFor(clientParts(four), "p0") === 4 && questionsFor(four, "p0") === 4, { before: questionsFor(four, "p0"), after: questionsFor(clientParts(four), "p0") });
ok("9 fail-guard: the split happened (the address is in 2 parts), and a hidden address is left out of the asked count", clientParts(four).sections.filter((s) => s.questions.some((x) => x.fact === "home")).length === 2
  && questionsFor(clientParts(view([{ ...q("home", "address"), hidden: true } as Q, q("a"), q("b"), q("c")])), "p0", true) === 3);
// 10. Review round 4 I2: a format problem goes to the piece holding its part (a postal code is in piece 2).
const POSTAL = "form1[0].Page2[0].ContactInformation[0].contact[0].AddressRow2[0].PostalCode[0].PostalCode[0]";
const pc = fieldFormat([{ form: "IMM 1295", inventoryFile: "prototype/p1/inventory/imm1295e.inventory.json", dataPath: POSTAL, caption: "Postal code", transform: "address_part:postal_code (max 10 chars)" }]);
const CA = "A Canadian postal code looks like A1A 1A1.", bad = { street_number: "12", street_name: "Main", city: "Ottawa", country: "Canada", postal_code: "12345" };
ok("10 pass (engine): the format check names the part its problem is about (postal code)", JSON.stringify(formatProblems(pc, bad)) === JSON.stringify([{ message: CA, part: "postal_code" }]), formatProblems(pc, bad));
const postal = clientParts(view([{ ...q("home", "address", { answer: bad, problems: [CA] }), answer: { ...answerOf("p0|home", bad, [CA]), problem_parts: { [CA]: "postal_code" } } } as unknown as Q, q("a")]));
const partWith = (i: number) => postal.sections.find((s) => s.questions.some((x) => x.fact === "home" && x.piece?.index === i))!;
ok("10 pass (review I2): a postal code problem shows on piece 2 (which holds the postal code), never on piece 1", piece(postal, 2).answer?.problems.join() === CA && piece(postal, 1).answer?.problems.length === 0
  && partWith(2).problems.map((p) => p.message).join() === CA && partWith(1).problems.length === 0, [piece(postal, 1).answer?.problems, piece(postal, 2).answer?.problems]);
ok("10 fail-guard: piece 2 is not done (it needs fixing) and piece 1 is (its own boxes are fine)", partWith(2).invalid === 1 && partWith(1).invalid === 0, { p1: partWith(1).invalid, p2: partWith(2).invalid });
// 11. Round 5 (QA-439): a screening question moved into its section's first piece keeps that piece first, though a
// question read before it (a 3-box name) now sits in a later piece.
const pd = view([q("name", "person_name"), q("sex"), q("dob", "date"), q("marital"), q("eyes"), q("height")], "personal_details");
const scr = (x: Q) => x.fact === "dob" || x.fact === "marital";
const pdCut = clientParts(pd, undefined, scr);
ok("11 pass (QA-439): the piece holding the date of birth comes first in the section, before the piece holding the name", pdCut.sections[0].questions.some((x) => x.fact === "dob") && pdCut.sections.length > 1 && pdCut.sections.findIndex((s) => s.questions.some((x) => x.fact === "name")) > 0, pdCut.sections.map((s) => `${s.section}:${s.questions.map((x) => x.fact).join("+")}`));
ok("11 fail-guard: with no screening question the section keeps its own order (the name's piece first)", clientParts(pd).sections[0].questions[0].fact === "name");
process.exitCode = summary() ? 1 : 0;
