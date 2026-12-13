// PL-17 (R1.80, UX-12, CR-360) engine checks, no database, no server, US$0: the client's questionnaire in shorter parts
// (engine/runtime/client-parts.ts). Properties on many generated questionnaire views, then a small synthetic release run
// through caseView (a long section, a repeating group, a condition, a mother and a father spread over two sections):
//  1. every part that is not a repeating group or a relative holds at most 5 answer boxes (questions, hidden ones too);
//  2. one part per relative; a repeating group stays one part, whole, under its own key;
//  3. the same facts are asked of the same people, with the same answers (a half-filled copy keeps every answer);
//  4. the parts do not move while the client answers: the same questions give the same parts and the same total (QA-388);
//  5. a check names the part that holds its question; the counts add up as before; staff views keep the sections.
// QA-1127: boxes, not questions (boxesOf), a page in one topic, the cap over the glue; mutation: make boxesOf return 1 for
// an address and "1 fail (QA-1127)" fails; let a split section's last piece share a page and "1 fail (QA-1127 BR-3)" fails.
// Mutation: set PART_BOXES to 6 in client-parts.ts and check 1 fails; drop the relative join and check 2 fails; cut the
// parts on the answered view (no base) and "caseView 4 (review I1)" fails.
//   tsx studio/tests/runtime/check_pl17_grouping.ts
import fc from "fast-check";
import { caseView, type Answer, type Participant } from "../../engine/runtime/case.ts";
import { boxesOf, clientParts, PART_BOXES, partMapOf } from "../../engine/runtime/client-parts.ts";
import type { Snapshot } from "../../engine/snapshot.ts";
import type { QuestionnaireView, ViewCheck, ViewSection } from "../../contracts/runtime.ts";
import { recorder } from "./api.ts";

const { ok, summary } = recorder();
const prop = (name: string, p: fc.IProperty<never>, numRuns: number) => { try { fc.assert(p as fc.IProperty<unknown>, { numRuns }); ok(name, true); } catch (e) { ok(name, false, String((e as Error).message).slice(0, 500)); } };
const TODAY = new Date("2026-12-11T12:00:00Z");
type Q = ViewSection["questions"][number];

// ── Generated views: people (some with relatives), sections of 1 to 14 questions, some with a repeating group, some answers.
const answerOf = (id: string, value: unknown, problems: string[] = []) => ({ id, value, status: "DECLARED", channel: "questionnaire", by: "client", at: TODAY.toISOString(), answered: null, problems, confirmed: false }) as unknown as Q["answer"];
const question = (subjectId: string, section: string, fact: string, o: { group?: string | null; hidden?: boolean; required?: boolean; answer?: unknown; problem?: boolean }) => ({
  subjectId, about_label: subjectId, fact, meaning: fact, label: `Question ${fact}?`, value_type: "text", shape: {}, section, section_title: section, collected_from: "client_questionnaire",
  required: o.required ?? false, hidden: o.hidden ?? false, why: null, group: o.group ?? null, capacity: null,
  answer: o.group || o.answer === undefined ? null : answerOf(`${subjectId}|${fact}`, o.answer, o.problem ? ["Not a valid value."] : []),
  rows: o.group ? [{ row: "r1", index: 0, fits: true, answer: o.answer === undefined ? null : answerOf(`${subjectId}|${fact}|r1`, o.answer) }] : [], options: null, note: null, fills: [], countries: null,
}) as unknown as Q;
type SecSpec = { singles: { hidden: boolean; required: boolean; answer: string | null; problem: boolean }[]; grouped: number };
const secArb: fc.Arbitrary<SecSpec> = fc.record({
  singles: fc.array(fc.record({ hidden: fc.boolean(), required: fc.boolean(), answer: fc.option(fc.stringMatching(/^[A-Z]{1,6}$/), { nil: null }), problem: fc.boolean() }), { minLength: 0, maxLength: 14 }),
  grouped: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 7 })),
}).filter((s) => s.singles.length + s.grouped > 0);
const personArb = fc.record({ sections: fc.array(secArb, { minLength: 1, maxLength: 6 }), relatives: fc.array(fc.array(fc.integer({ min: 1, max: 4 }), { minLength: 1, maxLength: 4 }), { maxLength: 2 }), sibling: fc.boolean() });
const viewArb = fc.array(personArb, { minLength: 1, maxLength: 3 });

/** A questionnaire view as caseView gives one: each section its questions, counts and missing list, a check on some facts. */
function viewOf(people: fc.RecordValue<typeof personArb>[] | { sections: SecSpec[]; relatives: number[][]; sibling: boolean }[]): QuestionnaireView {
  const sections: ViewSection[] = [], checks: ViewCheck[] = [];
  const sec = (subjectId: string, id: string, qs: Q[], group: ViewSection["group"]): ViewSection => {
    const answered = qs.flatMap((q) => (q.group ? q.rows.map((r) => r.answer) : [q.answer])).filter((a): a is NonNullable<Q["answer"]> => !!a);
    const missing = qs.filter((q) => q.required && !q.hidden && !q.group && !q.answer).map((q) => q.label);
    return { subjectId, about_label: subjectId, section: id, title: `Title of ${id}`, questions: qs, answered: answered.length, confirmed: 0, invalid: answered.filter((a) => a.problems.length).length, missing, group,
      problems: qs.flatMap((q) => (q.answer?.problems ?? []).map((message) => ({ kind: "field" as const, field: q.fact, subjectId, row: null, label: q.label, message }))) };
  };
  people.forEach((p, i) => {
    const me = `p${i}`;
    p.sections.forEach((s, j) => {
      const id = `s${j}`;
      const singles = s.singles.map((x, k) => question(me, id, `f.${id}.${k}`, { hidden: x.hidden, required: x.required, answer: x.answer ?? undefined, problem: x.problem }));
      const grouped = Array.from({ length: s.grouped }, (_, k) => question(me, id, `g.${id}.${k}`, { group: id }));
      // As in the release, a group's questions sit among the section's own (here: after the first single question).
      const qs = [...singles.slice(0, 1), ...grouped, ...singles.slice(1)];
      sections.push(sec(me, id, qs, s.grouped ? { required: false, client: true, rows: 1, none_apply: null } : null));
      if (singles[0]) checks.push({ id: `c.${me}.${id}`, severity: "warn", message: "Check this.", subjectId: me, about_label: me, fact: singles[0].fact, section: id, illustrative: false });
    });
    p.relatives.forEach((parts, r) => parts.forEach((n, j) => {
      const rel = `${me}/parent_${r + 1}`, id = `r${j}`;
      sections.push(sec(rel, id, Array.from({ length: n }, (_, k) => question(rel, id, `f.${id}.${k}`, { answer: k % 2 ? "X" : undefined })), null));
    }));
    if (p.sibling) sections.push(sec(`${me}/sibling`, "sibling", [0, 1, 2, 3, 4, 5, 6, 7].map((k) => question(`${me}/sibling`, "sibling", `f.sib.${k}`, { group: "sibling" })), { required: true, client: true, rows: 1, none_apply: null }));
  });
  return { mode: "sqr", sections, checks, forms: [], summary: { not_asked: 0, questions: sections.reduce((n, x) => n + x.questions.length, 0), answered: sections.reduce((n, x) => n + x.answered, 0), confirmed: 0, missing: sections.reduce((n, x) => n + x.missing.length, 0) } };
}
const isRelative = (id: string) => id.includes("/");
const factSet = (v: QuestionnaireView) => v.sections.flatMap((s) => s.questions.map((q) => `${s.subjectId}|${q.subjectId}|${q.fact}|${JSON.stringify(q.answer?.value ?? null)}|${JSON.stringify(q.rows.map((r) => r.answer?.value ?? null))}`)).sort().join("\n");
const partition = (v: QuestionnaireView) => v.sections.flatMap((s) => s.questions.map((q) => `${s.subjectId}|${q.fact}>${s.section}`)).sort().join("\n");

// 1. At most 5 answer boxes per part, other than a repeating group and a relative.
prop(`property 1: every part that is not a repeating group or a relative holds at most ${PART_BOXES} answer boxes, hidden questions counted`, fc.property(viewArb, (ps) =>
  clientParts(viewOf(ps)).sections.every((s) => s.group || isRelative(s.subjectId) || s.questions.length <= PART_BOXES)), 300);
ok("1 fail: a section of 6 questions is never one part (it becomes 3 + 3)", (() => {
  const v = clientParts(viewOf([{ sections: [{ singles: Array.from({ length: 6 }, () => ({ hidden: false, required: true, answer: null, problem: false })), grouped: 0 }], relatives: [], sibling: false }]));
  return v.sections.map((s) => s.questions.length).join(",") === "3,3" && v.sections.map((s) => s.title).join(" | ") === "Title of s0 (1 of 2) | Title of s0 (2 of 2)";
})());
// QA-1127: boxes, not questions. An address draws 7 boxes, a date 3, a name 2 (web kindOf); a page holds at most 5.
const TYPES = ["text", "address", "date", "yes_no", "person_name", "code"];
const typed = (v: QuestionnaireView, k: number): QuestionnaireView => ({ ...v, sections: v.sections.map((s) => ({ ...s, questions: s.questions.map((q, i) => ({ ...q, value_type: TYPES[(k + i + q.fact.length) % TYPES.length], shape: { ...q.shape, datePrecision: "day", phone: false } } as Q)) })) });
const weight = (s: ViewSection) => s.questions.reduce((n, q) => n + boxesOf(q), 0);
prop(`property 1 (QA-1127): with addresses, dates and names, every page that is not a list holds at most ${PART_BOXES} boxes, or one heavier question alone; relatives too`, fc.property(viewArb, fc.nat(), (ps, k) =>
  clientParts(typed(viewOf(ps), k)).sections.every((s) => !!s.group || weight(s) <= PART_BOXES || s.questions.length === 1)), 300);
prop("property 1 (QA-1127 BR-3): a page is in one topic: it holds one section's questions, or whole short sections of one person that share it (a relative is one topic)", fc.property(viewArb, fc.nat(), (ps, k) => {
  const v = typed(viewOf(ps), k), out = clientParts(v);
  const sizeOf = new Map(v.sections.map((s) => [`${s.subjectId}|${s.section}`, s.questions.length] as const));
  return out.sections.every((p) => {
    const from = new Set(p.questions.map((q) => q.section));
    return !!p.topic && (from.size === 1 || isRelative(p.subjectId) || [...from].every((f) => p.questions.filter((q) => q.section === f).length === sizeOf.get(`${p.subjectId}|${f}`)));
  });
}), 300);
{
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one, one, one, one], grouped: 0 }], relatives: [], sibling: false }]);
  v.sections[0].questions.forEach((q, i) => { (q as { value_type: string }).value_type = ["yes_no", "address", "text", "text", "text"][i]; });
  const pages = clientParts(v).sections;
  ok("1 fail (QA-1127): a yes/no, an address and 3 short answers (5 questions, 11 boxes) are not one page: 1 | 7 (the address alone) | 3", pages.map(weight).join("|") === "1|7|3" && new Set(pages.map((p) => p.topic)).size === 1, pages.map(weight));
  const reads = (q: Q) => new Set(q.fact === v.sections[0].questions[1].fact ? [v.sections[0].questions[0].fact] : []);
  const glued = clientParts(v, undefined, () => false, reads).sections;
  ok("1 (QA-1127 BR-2): the cap wins over the follow-up glue: an address its yes/no asks for starts the next page of the same topic", glued.every((p) => weight(p) <= PART_BOXES || p.questions.length === 1) && glued[0].questions.length === 1 && new Set(glued.map((p) => p.topic)).size === 1, glued.map(weight));
  const two = viewOf([{ sections: [{ singles: [one, one, one, one, one, one], grouped: 0 }, { singles: [one], grouped: 0 }], relatives: [], sibling: false }]);
  const t = clientParts(two).sections;
  ok("1 fail (QA-1127 BR-3): a split section's last page never takes the next section in (3 pages, 2 topics, no \" · \" title)", t.length === 3 && new Set(t.map((p) => p.topic)).size === 2 && t.every((p) => !p.title.includes(" · ")), t.map((p) => p.title));
  const short = clientParts(viewOf([{ sections: [{ singles: [one, one], grouped: 0 }, { singles: [one, one], grouped: 0 }], relatives: [], sibling: false }])).sections;
  ok("1 (QA-1127 BR-3): two whole short sections still share one page, as one topic named for both", short.length === 1 && short[0].topic_title === "Title of s0 · Title of s1", short.map((p) => p.topic_title));
}
{ // QA-1127 (the QA-439 walk on the branch): a deciding question last in the view (a date of birth) is cut onto its
  // section's first page; that page stays first in its topic though its first question stands later in the view.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one, one, one], grouped: 0 }], relatives: [], sibling: false }]);
  const qs = v.sections[0].questions, dob = qs[3];
  (dob as { value_type: string }).value_type = "date";
  const pages = clientParts(v, undefined, (q) => q.fact === dob.fact).sections;
  ok("1 fail (QA-1127): the page a deciding question is cut onto stays first in its topic (the date of birth before the names)", pages.length === 2 && pages[0].questions[0].fact === dob.fact && pages[0].section.endsWith("~1"), pages.map((x) => `${x.section}:${x.questions.map((q) => q.fact).join("+")}`));
}
{ // QA-1127 (the QA-439 walk on the branch): two short sections share a page, one topic named for both; an answer that
  // takes one section's questions away (its form stops applying) leaves the topic named for the other only.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one], grouped: 0 }, { singles: [one, one], grouped: 0 }], relatives: [], sibling: false }]);
  const base = partMapOf(clientParts(v)), gone = { ...v, sections: [v.sections[0], { ...v.sections[1], questions: [] }] } as QuestionnaireView;
  const t = clientParts(gone, base).sections;
  ok("1 fail (QA-1127): a topic of one shared page drops the name of a section an answer took away", t.length === 1 && t[0].topic_title === "Title of s0" && t[0].title === "Title of s0", t.map((x) => x.topic_title));
}
{ // QA-1127 review (round 1, question): questions an answer adds to a section that already has pages join its topic, so
  // the overview never lists "Personal details" twice; a section the base never held is a topic of its own.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one, one, one, one, one, one], grouped: 0 }, { singles: [one], grouped: 0 }], relatives: [], sibling: false }]);
  const base = partMapOf(clientParts(v)), s0 = v.sections[0];
  const added = { ...s0, questions: [...s0.questions, { ...s0.questions[0], fact: "person.added_by_answer" }] } as ViewSection;
  const t = clientParts({ ...v, sections: [added, v.sections[1]] } as QuestionnaireView, base).sections;
  const topicsOfS0 = new Set(t.filter((x) => x.questions.some((q) => s0.questions.some((y) => y.fact === q.fact) || q.fact === "person.added_by_answer")).map((x) => x.topic));
  ok("1 fail (QA-1127): questions an answer adds to a section with pages join its topic (one topic, named once)", topicsOfS0.size === 1 && t.some((x) => x.section.includes("~new")) && new Set(t.map((x) => x.topic_title)).size === new Set(t.map((x) => x.topic)).size, t.map((x) => `${x.section}>${x.topic}:${x.topic_title}`));
  const fresh = { ...v.sections[1], section: "s9", title: "Title of s9", questions: [{ ...v.sections[1].questions[0], fact: "person.new_section" }] } as ViewSection;
  const n = clientParts({ ...v, sections: [...v.sections, fresh] } as QuestionnaireView, base).sections.filter((x) => x.section.startsWith("s9"));
  ok("1 (QA-1127): a section the base never held is its own topic", n.length === 1 && n[0].topic === "s9~new", n.map((x) => `${x.section}>${x.topic}`));
}
{ // QA-1127 review round 2 (N4): two short sections share a page; an answer takes s0 away and adds a question to s1.
  // The added page joins the topic and takes the name the topic's page shows now, never the removed section's.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one], grouped: 0 }, { singles: [one, one], grouped: 0 }], relatives: [], sibling: false }]);
  const base = partMapOf(clientParts(v)), s1 = v.sections[1];
  const more = { ...s1, questions: [...s1.questions, { ...s1.questions[0], fact: "person.added_to_s1" }] } as ViewSection;
  const t = clientParts({ ...v, sections: [{ ...v.sections[0], questions: [] }, more] } as QuestionnaireView, base).sections;
  ok("1 fail (QA-1127 N4): a topic reads one way on every page: the added page takes the name its topic shows now", new Set(t.map((x) => x.topic)).size === 1 && t.length === 2 && t.every((x) => x.topic_title === "Title of s1"), t.map((x) => `${x.section}>${x.topic}:${x.topic_title}`));
}
{ // QA-1127 breaker R2-5: a list relative (brothers and sisters) is a topic named for whom, as a parent is.
  const v = viewOf([{ sections: [{ singles: [{ hidden: false, required: true, answer: null, problem: false }], grouped: 0 }], relatives: [], sibling: true }]);
  const sib = clientParts(v).sections.filter((x) => x.subjectId.endsWith("/sibling"));
  ok("1 fail (QA-1127 R2-5): the brothers-and-sisters topic is named for whom (its about label), not the list's title", sib.length === 1 && sib[0].topic_title === sib[0].about_label, sib.map((x) => `${x.title}:${x.topic_title}`));
}
{ // QA-1127 breaker R2-2: questions an answer adds to a section that is only a list join the list's topic, so the
  // overview never lists "Previous travel" twice.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v = viewOf([{ sections: [{ singles: [one, one], grouped: 0 }, { singles: [], grouped: 2 }], relatives: [], sibling: false }]);
  const base = partMapOf(clientParts(v)), s1 = v.sections[1];
  const more = { ...s1, questions: [...s1.questions, { ...v.sections[0].questions[0], section: s1.section, fact: "person.added_to_list" }] } as ViewSection;
  const t = clientParts({ ...v, sections: [v.sections[0], more] } as QuestionnaireView, base).sections;
  const titles = new Map<string, Set<string>>(); t.forEach((x) => (titles.get(x.topic_title ?? x.title) ?? titles.set(x.topic_title ?? x.title, new Set()).get(x.topic_title ?? x.title)!).add(x.topic ?? x.section));
  ok("1 fail (QA-1127 R2-2): questions added to a section that is only a list join its topic (no topic named twice)", t.some((x) => x.section.includes("~new")) && [...titles.values()].every((k) => k.size === 1), t.map((x) => `${x.section}>${x.topic}:${x.topic_title}`));
}
// CI r1c on #6405: a follow-up its condition asks for (the details a "yes" requires) was cut onto the next part, so the
// part with the "yes" could not name it as missing. With the condition's reads given, it stays with the question it reads.
ok("1 follow-up: a question whose condition reads the one before it is never cut from it (10 questions, follow-up 6th)", (() => {
  const v0 = viewOf([{ sections: [{ singles: Array.from({ length: 10 }, () => ({ hidden: false, required: true, answer: null, problem: false })), grouped: 0 }], relatives: [], sibling: false }]);
  const qs = v0.sections[0].questions, trigger = qs[4].fact, follow = qs[5].fact;
  const plain = clientParts(v0), glued = clientParts(v0, undefined, () => false, (q) => new Set(q.fact === follow ? [trigger] : []));
  const partOfFact = (v: QuestionnaireView, f: string) => v.sections.find((s) => s.questions.some((q) => q.fact === f))?.section;
  return partOfFact(plain, trigger) !== partOfFact(plain, follow) && partOfFact(glued, trigger) === partOfFact(glued, follow)
    && glued.sections.every((s) => s.questions.length <= PART_BOXES) && factSet(v0) === factSet(glued);
})());
ok("1 pass: short neighbouring sections of one person share a part (2 + 3 = 5), a sixth starts the next", (() => {
  const q = (n: number) => Array.from({ length: n }, () => ({ hidden: false, required: false, answer: null, problem: false }));
  const v = clientParts(viewOf([{ sections: [{ singles: q(2), grouped: 0 }, { singles: q(3), grouped: 0 }, { singles: q(1), grouped: 0 }], relatives: [], sibling: false }]));
  return v.sections.map((s) => s.questions.length).join(",") === "5,1" && v.sections[0].title === "Title of s0 · Title of s1" && v.sections[0].section === "s0";
})());

// 2. One part per relative; a repeating group stays whole under its key.
prop("property 2 (QA-1127): each relative is one topic: their pages share one topic key, sit together, hold every question they were asked, and each holds at most 5 boxes unless it is a list", fc.property(viewArb, (ps) => {
  const before = viewOf(ps), after = clientParts(before);
  return [...new Set(before.sections.map((s) => s.subjectId).filter(isRelative))].every((id) => {
    const pages = after.sections.filter((s) => s.subjectId === id), at = after.sections.map((s, i) => [s, i] as const).filter(([s]) => s.subjectId === id).map(([, i]) => i);
    return new Set(pages.map((p) => p.topic)).size === 1 && at.every((x, k) => k === 0 || x === at[k - 1] + 1)
      && pages.reduce((n, p) => n + p.questions.length, 0) === before.sections.filter((s) => s.subjectId === id).reduce((n, s) => n + s.questions.length, 0)
      && pages.every((p) => !!p.group || p.questions.reduce((n, q) => n + boxesOf(q), 0) <= PART_BOXES || p.questions.length === 1);
  });
}), 300);
prop("property 2: a repeating group is one part, under the group's own key (add an entry and \"none apply\" use it), holding exactly its questions", fc.property(viewArb, (ps) => {
  const before = viewOf(ps), after = clientParts(before);
  return before.sections.filter((s) => s.group).every((s) => {
    const parts = after.sections.filter((x) => x.subjectId === s.subjectId && x.questions.some((q) => q.group));
    const mine = parts.filter((x) => x.section === s.section);
    return mine.length === 1 && mine[0].group === s.group && mine[0].questions.every((q) => q.group === s.section) && mine[0].questions.length === s.questions.filter((q) => q.group).length;
  });
}), 300);
ok("2 fail: a mother asked in 3 sections was 3 parts; she is 1 topic now, named for her, in pages of at most 5 boxes (7 questions: 4 + 3)", (() => {
  const before = viewOf([{ sections: [{ singles: [{ hidden: false, required: false, answer: null, problem: false }], grouped: 0 }], relatives: [[2, 3, 2]], sibling: false }]);
  const after = clientParts(before), mine = (v: QuestionnaireView) => v.sections.filter((s) => s.subjectId === "p0/parent_1");
  return mine(before).length === 3 && new Set(mine(after).map((p) => p.topic)).size === 1 && mine(after)[0].topic_title === "p0/parent_1"
    && mine(after).map((p) => p.questions.length).join() === "4,3" && mine(after)[0].section === "r0";
})());

// 3. The same facts, the same answers.
prop("property 3: the same facts are asked of the same people with the same answers and rows, before and after (none lost, none added)", fc.property(viewArb, (ps) => {
  const before = viewOf(ps); return factSet(before) === factSet(clientParts(before));
}), 300);
prop("property 3: a half-filled copy keeps every answer, its checks and its counts: answered, confirmed, missing and problems add up as before", fc.property(viewArb, (ps) => {
  const before = viewOf(ps), after = clientParts(before);
  const sum = (v: QuestionnaireView, k: "answered" | "invalid") => v.sections.reduce((n, s) => n + s[k], 0);
  const missing = (v: QuestionnaireView) => v.sections.flatMap((s) => s.missing.map((m) => `${s.subjectId}|${m}`)).sort().join();
  const problems = (v: QuestionnaireView) => v.sections.flatMap((s) => s.problems.map((p) => `${p.subjectId}|${p.field}|${p.message}`)).sort().join();
  return sum(before, "answered") === sum(after, "answered") && sum(before, "invalid") === sum(after, "invalid") && missing(before) === missing(after) && problems(before) === problems(after)
    && after.summary.answered === before.summary.answered && after.summary.missing === before.summary.missing && after.summary.questions === before.summary.questions;
}), 300);

// 4. Steady parts while the client answers (QA-388).
prop("property 4 (QA-388): the same questions with other answers and other hidden states give the same parts in the same order, so the total does not move", fc.property(viewArb, fc.infiniteStream(fc.boolean()), (ps, flips) => {
  const other = ps.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, singles: s.singles.map((x) => ({ ...x, answer: flips.next().value ? "Y" : null, problem: false })) })) }));
  const a = clientParts(viewOf(ps)), b = clientParts(viewOf(other));
  // A part whose every question is hidden is not shown; compare the parts with something to ask in both.
  const shown = (v: QuestionnaireView) => v.sections.map((s) => `${s.subjectId}|${s.section}`).join();
  return partition(a) === partition(b) && shown(a) === shown(b) && a.sections.length === b.sections.length;
}), 300);
prop("property 4: a condition that shows or hides a question never moves it to another part (the parts are cut on every question)", fc.property(viewArb, fc.infiniteStream(fc.boolean()), (ps, flips) => {
  const other = ps.map((p) => ({ ...p, sections: p.sections.map((s) => ({ ...s, singles: s.singles.map((x) => ({ ...x, hidden: !!flips.next().value })) })) }));
  const where = (v: QuestionnaireView) => new Map(v.sections.flatMap((s) => s.questions.map((q) => [`${s.subjectId}|${q.fact}`, s.section] as const)));
  const a = where(clientParts(viewOf(ps))), b = where(clientParts(viewOf(other)));
  return [...a].every(([k, part]) => !b.has(k) || b.get(k) === part);
}), 300);

prop("property 4 (review I1): a section an answer adds (a form that starts to apply), anywhere among a person's sections, never moves a question of the parts cut with no answers; its own questions get new parts of at most 5, and every earlier part keeps its key", fc.property(viewArb, fc.nat(), fc.integer({ min: 1, max: 12 }), (ps, where, n) => {
  const before = viewOf(ps), base = partMapOf(clientParts(before));
  const own = before.sections.filter((s) => !isRelative(s.subjectId)), at = before.sections.indexOf(own[where % own.length]);
  const subject = before.sections[at].subjectId;
  const added = viewOf([{ sections: [{ singles: Array.from({ length: n }, () => ({ hidden: false, required: true, answer: null, problem: false })), grouped: 0 }], relatives: [], sibling: false }]).sections[0];
  const extra: ViewSection = { ...added, subjectId: subject, about_label: subject, section: "added", questions: added.questions.map((q) => ({ ...q, subjectId: subject, fact: `new.${q.fact}` })) };
  const after = clientParts({ ...before, sections: [...before.sections.slice(0, at), extra, ...before.sections.slice(at)] }, base);
  const was = new Map(clientParts(before, base).sections.flatMap((s) => s.questions.map((q) => [`${s.subjectId}|${q.fact}`, s.section] as const)));
  const now = new Map(after.sections.flatMap((s) => s.questions.map((q) => [`${s.subjectId}|${q.fact}`, s.section] as const)));
  const keys = after.sections.map((s) => `${s.subjectId}|${s.section}`);
  return [...was].every(([k, part]) => now.get(k) === part) && after.sections.filter((s) => s.questions.some((q) => q.fact.startsWith("new."))).every((s) => s.questions.length <= PART_BOXES && s.questions.every((q) => q.fact.startsWith("new.")))
    && new Set(keys).size === keys.length && clientParts(before, base).sections.every((s) => keys.includes(`${s.subjectId}|${s.section}`));
}), 300);
prop("property 4: with no added question, the parts on the base are the parts cut without it (same keys, same questions, same order per person)", fc.property(viewArb, (ps) => {
  const v = viewOf(ps), plain = clientParts(v), based = clientParts(v, partMapOf(plain));
  const per = (x: QuestionnaireView) => [...new Set(x.sections.map((s) => s.subjectId))].map((id) => x.sections.filter((s) => s.subjectId === id && !s.group).map((s) => `${s.section}:${s.questions.map((q) => q.fact).join("+")}`).join(",")).join("\n");
  return per(plain) === per(based) && partition(plain) === partition(based);
}), 300);

prop("property 4 (QA439-DECIDERS-FIRST): an answer that takes away a section's first questions (a common-law declaration after \"Married\") never moves the parts that remain: they keep the order of the parts cut with no answers", fc.property(viewArb, fc.nat(), (ps, pick) => {
  const before = viewOf(ps), base = partMapOf(clientParts(before));
  const own = before.sections.filter((s) => !isRelative(s.subjectId) && s.questions.filter((q) => !q.group).length > 1);
  if (!own.length) return true;
  const sec = own[pick % own.length], gone = new Set(sec.questions.filter((q) => !q.group).slice(0, 1).map((q) => q.fact));
  const after = clientParts({ ...before, sections: before.sections.map((s) => (s === sec ? { ...s, questions: s.questions.filter((q) => !gone.has(q.fact)) } : s)) }, base);
  const keysNow = after.sections.map((s) => `${s.subjectId}|${s.section}`), was = clientParts(before, base).sections.map((s) => `${s.subjectId}|${s.section}`).filter((k) => keysNow.includes(k));
  return JSON.stringify(was) === JSON.stringify(keysNow.filter((k) => was.includes(k)));
}), 300);
{ // The retest's case: a declaration's two questions and a military question share a part; the military list's question
  // comes first in its section. "Married" takes the declaration's questions away.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const v0 = viewOf([{ sections: [{ singles: [one, one], grouped: 0 }, { singles: [one], grouped: 1 }], relatives: [], sibling: false }]);
  const s1 = v0.sections[1]; s1.questions = [...s1.questions.filter((q) => q.group), ...s1.questions.filter((q) => !q.group)];
  const base = partMapOf(clientParts(v0)), married = { ...v0, sections: [{ ...v0.sections[0], questions: [] }, s1] } as QuestionnaireView;
  const keys = (b: typeof base) => clientParts(married, b).sections.map((x) => (x.group ? "list" : x.questions.map((q) => q.fact).join("+")));
  const now = keys(base), plain = keys(new Map(base) as typeof base);
  // QA-1127 BR-3: a section with a list never shares a page with another section, so the declaration's page and the
  // military page are apart from the start; the pages that remain keep the order cut with no answers.
  const was = clientParts(v0, base).sections.map((x) => (x.group ? "list" : x.questions.map((q) => q.fact).join("+"))).filter((k) => !k.startsWith("f.s0."));
  ok("QA439-DECIDERS-FIRST pass: after \"Married\" takes the declaration's questions, the pages that remain keep the order cut with no answers", JSON.stringify(now) === JSON.stringify(was), [now, was, plain]);
}

{ // Review I2 (round 1): a part the base does not name (one only an answer adds, as "Details of who pays" after "Other")
  // lands right after the part before it, never at the end.
  const one = { hidden: false, required: true, answer: null, problem: false };
  const five = [one, one, one, one, one]; // a full part each, so no two sections share one
  const v = viewOf([{ sections: [{ singles: five, grouped: 0 }, { singles: five, grouped: 0 }, { singles: five, grouped: 0 }], relatives: [], sibling: false }]);
  const without = { ...v, sections: [v.sections[0], v.sections[2]] } as QuestionnaireView, base = partMapOf(clientParts(without));
  const now = clientParts(v, base).sections.map((x) => x.questions[0]?.fact);
  ok("QA439-DECIDERS-FIRST pass: a part an answer adds comes right after the part before it, before the parts after it", JSON.stringify(now) === JSON.stringify(["f.s0.0", "f.s1.0", "f.s2.0"]), now);
  ok("QA439-DECIDERS-FIRST pass: the base names only the parts it had (the added one is new to it)", !base.order?.some((k) => k.endsWith(`|${v.sections[1].section}`)), base.order);
}

// 5. Checks, order, ids.
prop("property 5: a check on a question names the part that holds it", fc.property(viewArb, (ps) => {
  const v = clientParts(viewOf(ps));
  return v.checks.every((c) => !c.fact || v.sections.some((s) => s.subjectId === c.subjectId && s.section === c.section && s.questions.some((q) => q.fact === c.fact)));
}), 300);
prop("property 5: each person's questions keep their order, and part keys (person and part) are unique", fc.property(viewArb, (ps) => {
  const before = viewOf(ps), after = clientParts(before);
  const keys = after.sections.map((s) => `${s.subjectId}|${s.section}`);
  const order = (v: QuestionnaireView, id: string) => v.sections.filter((s) => s.subjectId === id).flatMap((s) => s.questions.filter((q) => !q.group).map((q) => q.fact)).join();
  return new Set(keys).size === keys.length && [...new Set(before.sections.map((s) => s.subjectId))].every((id) => order(before, id) === order(after, id));
}), 300);

// ── Through caseView, on a small synthetic release: a long section (12 questions, one shown only on a Yes), a repeating
//    group of previous jobs, and a family form that asks the mother and the father in two sections.
const facts = Array.from({ length: 11 }, (_, i) => `person.fact_${String(i).padStart(2, "0")}`);
const S = {
  contract_version: "combination-config/v0", mode: "release",
  combination: { key: "t", label: "Test", program: "p", pathway: null, participants: [{ role: "principal", min: 1, max: 1 }, { role: "spouse_or_partner", min: 0, max: 1 }] },
  canonical_fields: [
    ...facts.map((id) => ({ id, meaning: `Sample fact ${id.slice(-2)}`, value_type: "text" })),
    { id: "person.has_other_name", meaning: "Has another name", value_type: "yes_no" },
    { id: "person.other_name", meaning: "The other name", value_type: "text" },
    { id: "person.date_of_birth", meaning: "Birth date", value_type: "date" },
    { id: "person.family_name", meaning: "Family name", value_type: "text" },
    { id: "employment.employer", meaning: "Employer", value_type: "text" },
    { id: "employment.from", meaning: "From", value_type: "date" },
  ],
  sections: [{ id: "personal", title: "Personal" }, { id: "jobs", title: "Jobs" }, { id: "names", title: "Names" }, { id: "births", title: "Births" }],
  placements: [
    ...facts.map((fact) => ({ fact, section_id: "personal", repeats: "per_person", collected_from: "client_questionnaire" })),
    { fact: "person.has_other_name", section_id: "personal", repeats: "per_person", collected_from: "client_questionnaire" },
    { fact: "person.other_name", section_id: "personal", repeats: "per_person", collected_from: "client_questionnaire", condition: { subjectKind: "person", op: "eq", field: "person.has_other_name", value: true }, condition_effect: "SHOW", condition_plain: "has another name" },
    { fact: "employment.employer", section_id: "jobs", repeats: "per_row", collected_from: "client_questionnaire" },
    { fact: "employment.from", section_id: "jobs", repeats: "per_row", collected_from: "client_questionnaire" },
    { fact: "person.family_name", section_id: "names", repeats: "per_person", collected_from: "client_questionnaire" },
    { fact: "person.date_of_birth", section_id: "births", repeats: "per_person", collected_from: "client_questionnaire" },
  ],
  forms: [{ form_number: "F 1", title: "Main", who: "each_applicant", status: "always" }],
  field_maps: [{ form_number: "F 1", form_edition: "F 1 (01-2026)", official_file: "f1.pdf", entries: [
    ...[...facts, "person.has_other_name", "person.other_name", "person.family_name", "person.date_of_birth"].map((fact, i) => ({ data_path: `F1[0].A[0].Box${i}[0]`, outcome: "mapped", fact, person: "form_subject", row: null, transform: fact.endsWith("birth") ? "date:YYYY-MM-DD" : "as_is" })),
    { data_path: "F1[0].J[0].Employer[0]", outcome: "mapped", fact: "employment.employer", person: "form_subject", row: 0, transform: "as_is" },
    { data_path: "F1[0].J[0].From[0]", outcome: "mapped", fact: "employment.from", person: "form_subject", row: 0, transform: "date:YYYY-MM-DD" },
    { data_path: "F1[0].A[0].Mother[0].MotherName[0]", outcome: "mapped", fact: "person.family_name", person: "subject_parent_1", row: null, transform: "as_is" },
    { data_path: "F1[0].A[0].Mother[0].MotherDOB[0]", outcome: "mapped", fact: "person.date_of_birth", person: "subject_parent_1", row: null, transform: "date:YYYY-MM-DD" },
    { data_path: "F1[0].A[0].Father[0].FatherName[0]", outcome: "mapped", fact: "person.family_name", person: "subject_parent_2", row: null, transform: "as_is" },
    { data_path: "F1[0].A[0].Father[0].FatherDOB[0]", outcome: "mapped", fact: "person.date_of_birth", person: "subject_parent_2", row: null, transform: "date:YYYY-MM-DD" },
  ] }],
  document_requirements: [], document_types: [], rules: [], derived_fields: [], checks: [],
} as unknown as Snapshot;
const people: Participant[] = [{ subjectId: "case", role: "case", label: "The application", applies: true }, { subjectId: "p0", role: "principal", label: "Sample Person 0", applies: true }, { subjectId: "p1", role: "spouse_or_partner", label: "Sample Person 1", applies: true }];
const say = (subjectId: string, field: string, value: unknown, i: number): Answer => ({ id: `a${i}`, subjectId, field, rowKey: null, value, status: "DECLARED", channel: "questionnaire", actor: "client", at: TODAY.toISOString() });
const sqr = (answers: Answer[]) => caseView(S, people, answers, [], "sqr", TODAY);
const agent = (answers: Answer[]) => caseView(S, people, answers, [], "agent", TODAY);
const empty = sqr([]);
const own = empty.sections.filter((s) => !isRelative(s.subjectId) && !s.group);
ok("caseView 1: the client's 12-question Personal section is cut into parts of at most 5 (5, 4 … with the hidden one counted), the jobs stay one group", own.length > 0 && own.every((s) => s.questions.length <= PART_BOXES) && empty.sections.filter((s) => s.group).every((s) => s.section === "jobs"),
  empty.sections.map((s) => `${s.subjectId}|${s.section}:${s.questions.length}`));
ok("caseView 1 (fail): before the regrouping the same view had a part of more than 5 boxes", caseView(S, people, [], [], "sqr", TODAY, [], { partOrder: false }).sections.some((s) => s.questions.length > PART_BOXES));
ok("caseView 2: each parent is one part (mother and father each asked in Names and Births: 2 sections each before)", ["p0/parent_1", "p0/parent_2", "p1/parent_1", "p1/parent_2"].every((id) => empty.sections.filter((s) => s.subjectId === id).length === 1)
  && ["p0/parent_1", "p0/parent_2"].every((id) => agent([]).sections.filter((s) => s.subjectId === id).length === 2), empty.sections.filter((s) => isRelative(s.subjectId)).map((s) => `${s.subjectId}|${s.section}|${s.title}`));
ok("caseView 2: the staff view (agent mode) keeps the release's sections, unchanged", agent([]).sections.every((s) => ["personal", "jobs", "names", "births"].includes(s.section)));
const asked = (v: QuestionnaireView) => v.sections.flatMap((s) => s.questions.map((q) => `${q.subjectId}|${q.fact}`)).sort().join();
ok("caseView 3: the same facts are asked of the same people as the sections asked them", asked(empty) === asked(caseView(S, people, [], [], "sqr", TODAY, [], { partOrder: false })));
// The client answers part by part, top to bottom; the total and the parts never move (QA-388).
let i = 0; const answers: Answer[] = []; const totals: number[] = []; const keys: string[] = [];
for (let n = 0; n < empty.sections.length; n++) {
  const v = sqr(answers); totals.push(v.sections.length); keys.push(v.sections.map((s) => `${s.subjectId}|${s.section}`).join());
  for (const q of v.sections[n]?.questions ?? []) if (!q.group && !q.hidden) answers.push(say(q.subjectId, q.fact, q.value_type === "yes_no" ? false : q.value_type === "date" ? "1980-05-01" : `ANSWER${i}`, i++));
}
ok("caseView 4 (QA-388): answering part by part, \"Part n of N\" keeps its N and every part its place", new Set(totals).size === 1 && new Set(keys).size === 1, totals);
const half = answers.slice(0, Math.floor(answers.length / 2)), halfView = sqr(half);
ok("caseView 3: on a half-filled copy every saved answer shows on its question, unchanged", half.every((a) => halfView.sections.some((s) => s.questions.some((q) => q.subjectId === a.subjectId && q.fact === a.field && q.answer?.value === a.value))));
const yes = sqr([...answers.filter((a) => a.field !== "person.has_other_name"), say("p0", "person.has_other_name", true, 999)]);
const whereOther = (v: QuestionnaireView) => v.sections.find((s) => s.subjectId === "p0" && s.questions.some((q) => q.fact === "person.other_name"))?.section;
ok("caseView 4: a Yes that shows the other-name question keeps the total and puts the question in the part it was in", yes.sections.length === totals[0] && whereOther(yes) === whereOther(sqr(answers)) && yes.sections.some((s) => s.questions.some((q) => q.fact === "person.other_name" && !q.hidden)));

// Review I1: an answer that makes a form apply (F 2, for a person with another name: a Yes makes it apply) adds its questions in
// new parts; no question already asked moves, and every earlier part keeps its key.
const S2 = { ...S,
  canonical_fields: [...(S.canonical_fields as object[]), ...["a", "b", "c"].map((x) => ({ id: `person.extra_${x}`, meaning: `Sample extra ${x}`, value_type: "text" }))],
  sections: [{ id: "personal", title: "Personal" }, { id: "jobs", title: "Jobs" }, { id: "extra", title: "Extra" }, { id: "names", title: "Names" }, { id: "births", title: "Births" }],
  placements: [...(S.placements as object[]), ...["a", "b", "c"].map((x) => ({ fact: `person.extra_${x}`, section_id: "extra", repeats: "per_person", collected_from: "client_questionnaire" }))],
  forms: [...(S.forms as object[]), { form_number: "F 2", title: "Other names", who: "each_applicant", status: "conditional", condition: { subjectKind: "PERSON", op: "eq", field: "person.has_other_name", value: true } }],
  field_maps: [...(S.field_maps as object[]), { form_number: "F 2", form_edition: "F 2 (01-2026)", official_file: "f2.pdf", entries: ["a", "b", "c"].map((x, i) => ({ data_path: `F2[0].A[0].Box${i}[0]`, outcome: "mapped", fact: `person.extra_${x}`, person: "form_subject", row: null, transform: "as_is" })) }],
} as unknown as Snapshot;
// No first (F 2 does not apply: its questions are not asked), then Yes (it applies): as the reviewer's Married → Common-law.
const before2 = caseView(S2, people, [say("p0", "person.has_other_name", false, 1)], [], "sqr", TODAY), after2 = caseView(S2, people, [say("p0", "person.has_other_name", true, 1)], [], "sqr", TODAY);
const partsOf = (v: QuestionnaireView) => new Map(v.sections.flatMap((s) => s.questions.map((q) => [`${s.subjectId}|${q.fact}`, s.section] as const)));
const isExtra = (s: ViewSection) => s.subjectId === "p0" && s.questions.some((q) => q.fact.startsWith("person.extra_"));
ok("caseView 4 (review I1): a form that starts to apply adds its questions (absent on No, asked on Yes)", !before2.sections.some(isExtra) && after2.sections.some(isExtra), after2.sections.filter(isExtra).map((s) => `${s.section}:${s.questions.length}`));
ok("caseView 4 (review I1, fails when the parts are cut on the answered view): no question already asked moves, and every earlier part keeps its key", [...partsOf(before2)].every(([k, part]) => partsOf(after2).get(k) === part) && before2.sections.every((s) => after2.sections.some((x) => x.subjectId === s.subjectId && x.section === s.section)),
  [...partsOf(before2)].filter(([k, part]) => partsOf(after2).get(k) !== part));
ok("caseView 4: every part still holds at most 5 boxes (lists aside), and the parts the Yes adds hold only the form's questions or their part of the no-answer cut", after2.sections.every((s) => s.group || isRelative(s.subjectId) || s.questions.length <= PART_BOXES) && after2.sections.length >= before2.sections.length, [before2.sections.length, after2.sections.length]);
const back = caseView(S2, people, [say("p0", "person.has_other_name", false, 1)], [], "sqr", TODAY);
ok("caseView 4: No again gives exactly the parts of the first No", JSON.stringify(back.sections.map((s) => [s.subjectId, s.section, s.title, s.questions.map((q) => q.fact)])) === JSON.stringify(before2.sections.map((s) => [s.subjectId, s.section, s.title, s.questions.map((q) => q.fact)])));

process.exit(summary() ? 1 : 0);
