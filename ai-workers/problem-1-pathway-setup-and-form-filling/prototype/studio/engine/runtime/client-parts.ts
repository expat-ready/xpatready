// PL-17 (R1.80, UX-12, CR-360): the client's parts, shorter. The release places each question in a section, and the case
// view gives one section per person, so a family met long parts (the principal's Personal details: 31 questions) and,
// for each parent the forms describe, one part per form section (4 parts for a mother). Here the client's view is
// regrouped, never what is asked:
//  * QA-1127: parts are pages of at most PART_BOXES answer *boxes* (boxesOf: an address is 7), and each page carries its
//    topic (one of the person's sections as placed, or one relative): the client counts topics, pages are steps in one;
//  * a relative the forms describe (`<person>/parent_1`, `<person>/sibling`) is one topic, all of their questions;
//  * a repeating group (previous jobs, previous countries) stays one part, whole, with its own key, so adding an entry
//    and "none apply" work as before (an entry is never split across screens);
//  * every other question goes into parts of at most PART_BOXES boxes, in the view's order: a long section is split
//    into near-equal pieces ("Personal details (2 of 7)"), and whole short neighbouring sections of the same person share one
//    (never a piece of a split section: a page is in one topic).
// The parts are cut once, on the questionnaire with no answers given (`base`), and kept while the client answers (QA-388:
// the "Part n of N" total; review I1): the cap counts every question of a part, hidden ones too, so a condition that shows
// or hides a question never moves it or adds or drops a part; a form that starts to apply adds new parts of its own
// questions after the others, and one that stops applying takes its questions away, as sections did. The same questions, with
// the same answers, rows, checks and confirmations, only in other parts; staff views (agent mode) are never regrouped.
// Generic: no form, section, combination or fact named here (P-319). Pure.
import { groupLabel, type QuestionnaireView, type ViewCheck, type ViewSection } from "../../contracts/runtime.ts";
import { relativeOf } from "./relatives.ts";

/** At most this many answer boxes in one client page (UX-12, BIC-19 "at most five inputs per page"; QA-1127). */
export const PART_BOXES = 5;

type Q = ViewSection["questions"][number];

/** QA-1127: the answer boxes a question draws on the client's page (web/src/runtime/questionnaire.tsx kindOf and its
 *  parts): an address 7 (street number, street name, unit, city, province, postal code, country), a date 3 (day, month,
 *  year), a month and year 2, a phone 2 (country code, number), a name 2 (family, given); a period history is a table of
 *  rows, so it is heavier than a page and stands alone; every other answer 1. Hidden questions count too (BR-4). */
export function boxesOf(q: Pick<Q, "value_type" | "shape">): number {
  if (q.shape?.phone) return 2;
  switch (q.value_type) {
    case "address": return 7;
    case "date": return q.shape?.datePrecision === "month" ? 2 : 3;
    case "person_name": return 2;
    case "period_history": return PART_BOXES + 1;
    default: return 1;
  }
}
/** A piece of one section: the questions it holds and the section it came from. */
type Unit = { id: string; title: string; from: ViewSection; questions: Q[] };

/** Near-equal pieces of at most `max` boxes (`weight`, 1 each by default: 31 → 5, 5, 5, 5, 5, 3, 3 would leave a stub;
 *  this gives 5, 5, 5, 4, 4, 4, 4). One item heavier than `max` (an address) is a piece alone.
 *  `glued(x, chain)`: x stays in the piece of the questions just before it (a follow-up its condition asks for, such as the
 *  details a "yes" requires), so a chain is not cut, unless it would pass `max`: then the cap wins (QA-1127 BR-2) and the
 *  follow-up starts the next piece. With no glue the pieces are exactly the near-equal ones. */
function pieces<T>(xs: T[], max: number, glued: (x: T, chain: T[]) => boolean = () => false, weight: (x: T) => number = () => 1): T[][] {
  const w = (c: T[]) => c.reduce((k, x) => k + weight(x), 0);
  const chains: T[][] = [];
  for (const x of xs) { const last = chains[chains.length - 1]; if (last && glued(x, last) && w(last) + weight(x) <= max) last.push(x); else chains.push([x]); }
  const n = Math.ceil(w(xs) / max), out: T[][] = [];
  for (let i = 0, at = 0; at < chains.length; i++) {
    const left = w(chains.slice(at).flat()), size = Math.ceil(left / Math.max(1, n - i)), piece: T[] = [];
    while (at < chains.length && (!piece.length || (w(piece) + w(chains[at]) <= size && w(piece) + w(chains[at]) <= max))) piece.push(...chains[at++]);
    out.push(piece);
  }
  return out;
}

/** The answers a part counts, as engine/runtime/case.ts sectionAnswers counts a section's (kept here: case.ts calls this
 *  file, so it does not import from it). */
function sectionAnswers<A>(qs: { group: unknown; answer: A | null; rows: { answer: A | null }[] }[], group: { rows: number; none_apply: A | null } | null): A[] {
  const answered = qs.flatMap((q) => (q.group ? q.rows.map((x) => x.answer) : [q.answer])).filter((a): a is NonNullable<A> => !!a) as A[];
  return group && group.rows === 0 && group.none_apply ? [...answered, group.none_apply] : answered;
}

/** One part from units of one person: its counts worked out exactly as the case view works out a section's. */
/** Each cut part's own unit title per fact ("Personal details (2 of 6)"), so a part on the base is named by what it shows. */
const UNIT_TITLES = new WeakMap<ViewSection, Map<string, string>>();
type Topic = { id: string; title: string };
const weightOf = (qs: Q[]) => qs.reduce((k, q) => k + boxesOf(q), 0);
function partOf(id: string, title: string, units: Unit[], group: ViewSection["group"], topic: Topic): ViewSection {
  const part = { ...partBody(id, title, units, group), topic: topic.id, topic_title: topic.title };
  UNIT_TITLES.set(part, new Map(units.flatMap((u) => u.questions.map((q) => [q.fact, u.title] as const))));
  return part;
}
function partBody(id: string, title: string, units: Unit[], group: ViewSection["group"]): ViewSection {
  const first = units[0].from, questions = units.flatMap((u) => u.questions);
  const facts = new Set(questions.map((q) => q.fact)), labels = new Set(questions.map((q) => q.label));
  const all = sectionAnswers(questions, group);
  const froms = [...new Set(units.map((u) => u.from))];
  return {
    subjectId: first.subjectId, about_label: first.about_label, section: id, title, questions, group,
    answered: all.length, confirmed: all.filter((a) => a.confirmed).length,
    invalid: sectionAnswers(questions, null).filter((a) => a.problems.length).length,
    missing: froms.flatMap((f) => f.missing.filter((m) => labels.has(m) || (!!group && f.group === group && m === groupLabel(f.title)))),
    problems: froms.flatMap((f) => f.problems.filter((p) => facts.has(p.field))),
  };
}

/** Where each of a person's own single questions sits (`<person>|<fact>` → part key and title): the partition of the
 *  questionnaire with no answers given, which the parts keep while the client answers (review I1 on #PL-17). */
export type PartMap = Map<string, { id: string; title: string; topic?: Topic }> & {
  /** QA439-DECIDERS-FIRST: the parts' order with no answers given (`<person>|<part key>`), list parts included, which the
   *  parts keep while the client answers. */
  order?: string[] }; // title: the question's own piece ("Personal details (2 of 6)")
export function partMapOf(v: QuestionnaireView): PartMap {
  const m: PartMap = new Map();
  for (const p of v.sections) if (!p.group && !relativeOf(p.subjectId)) for (const q of p.questions) m.set(`${p.subjectId}|${q.fact}`, { id: p.section, title: UNIT_TITLES.get(p)?.get(q.fact) ?? p.title, topic: p.topic ? { id: p.topic, title: p.topic_title ?? p.title } : undefined });
  m.order = v.sections.map((p) => `${p.subjectId}|${p.section}`);
  return m;
}

/** QA439-DECIDERS-FIRST: `parts` (in the order their first question gives) with every part the base holds in the base's
 *  order, and a part it does not hold (one only an answer adds) right after the part before it. A part whose first
 *  questions an answer takes away (a common-law declaration after "Married") so never moves behind a later part. */
function inBaseOrder(parts: ViewSection[], order: string[]): ViewSection[] {
  const at = new Map(order.map((k, i) => [k, i]));
  let last = -1, step = 0;
  return parts.map((p, i) => { const k = at.get(`${p.subjectId}|${p.section}`); if (k !== undefined) { last = k; step = 0; return { p, i, k }; } step++; return { p, i, k: last + step / 1e4 }; })
    .sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.p);
}

/** A list part's title: the section's own when the part is all of it, else the section's title naming its list. */
const listTitle = (s: ViewSection) => (s.questions.some((q) => !q.group) ? `${s.title}: list` : s.title);

/** The client's parts of a questionnaire view (see the head of this file). Sections in, parts out, each person's parts
 *  where that person first shows. `base`: the parts of the same questionnaire with no answers given (partMapOf); a
 *  question it holds stays in its part, so an answer never re-cuts the parts; a question only an answer adds (a form
 *  that starts to apply) goes into a new part of its own section, after the parts before it. */
export function clientParts<V extends QuestionnaireView>(v: V, base?: PartMap, screening: (q: Q) => boolean = () => false, reads: (q: Q) => ReadonlySet<string> = () => new Set()): V {
  const out: ViewSection[] = [];
  /** Where each (person, fact) now is, so a check on it names its part. */
  const partOfFact = new Map<string, string>();
  const push = (p: ViewSection) => { out.push(p); for (const q of p.questions) partOfFact.set(`${p.subjectId}|${q.fact}`, p.section); };

  // Each person's sections, and each relative's, in their order (review I1: a relative between a person's own sections
  // never splits that person's run).
  const runs = new Map<string, ViewSection[]>();
  for (const s of v.sections) (runs.get(s.subjectId) ?? runs.set(s.subjectId, []).get(s.subjectId)!).push(s);

  for (const run of runs.values()) {
    if (relativeOf(run[0].subjectId)) {
      // One part per relative. A list relative is already one repeating group (its key stays); a parent's sections join.
      const groups = run.filter((s) => s.group);
      if (groups.length === 1) {
        const g = groups[0], units = run.map((s) => ({ id: s.section, title: s.title, from: s, questions: s.questions }));
        const id = g.section, title = run.length === 1 ? g.title : run[0].about_label;
        // Breaker R2-5: the topic is named for whom ("Client A's brothers and sisters"), as a parent's is, so the page's
        // heading says whose it is and its line does not name the topic twice.
        push(partOf(id, title, units, g.group, { id, title: run[0].about_label }));
      } else if (!groups.length) {
        // QA-1127: a relative is one topic; its pages hold at most PART_BOXES boxes each (a mother: 7 questions, 15 boxes).
        const topic = { id: run[0].section, title: run[0].about_label };
        const items = run.flatMap((s) => s.questions.map((q) => ({ s, q })));
        const cut = pieces(items, PART_BOXES, (x, chain) => { const r = reads(x.q); return chain.some((c) => r.has(c.q.fact)); }, (x) => boxesOf(x.q));
        cut.forEach((piece, i) => {
          const units: Unit[] = [];
          for (const { s, q } of piece) { const u = units.at(-1); if (u?.from === s) u.questions.push(q); else units.push({ id: s.section, title: s.title, from: s, questions: [q] }); }
          push(partOf(i ? `${topic.id}~${i + 1}` : topic.id, cut.length > 1 ? `${topic.title} (${i + 1} of ${cut.length})` : topic.title, units, null, topic));
        });
      } else run.forEach((s) => push({ ...s, topic: s.section, topic_title: s.title })); // never met: two repeating groups of one relative stay as they are
      continue;
    }
    const groupKeys = new Set(run.filter((s) => s.questions.some((q) => q.group)).map((s) => s.section));
    if (base) { byBase(run, base, groupKeys).forEach(push); continue; }
    // No base (the questionnaire with no answers given is being cut): repeating groups stand alone; the other questions
    // are cut into units of at most PART_BOXES, then neighbouring units share a part while it holds at most PART_BOXES.
    // QA-1127 BR-3: only whole short sections share a page (and so a topic); a split section's pages are its own topic.
    let open: Unit[] = [], size = 0;
    const close = () => {
      if (!open.length) return;
      const title = [...new Set(open.map((u) => u.title))].join(" · ");
      push(partOf(open[0].id, title, open, null, { id: open[0].id, title }));
      open = []; size = 0;
    };
    for (const s of run) {
      // QA-439: a screening question (an answer a form waits for: date of birth, marital status) goes into the section's
      // first piece, so the parts it decides never come before it.
      const grouped = s.questions.filter((q) => q.group), single = [...s.questions.filter((q) => !q.group && screening(q)), ...s.questions.filter((q) => !q.group && !screening(q))];
      // A question whose condition reads one just before it (the details a "yes" requires) stays on that question's part.
      const cut = single.length ? pieces(single, PART_BOXES, (q, chain) => { const r = reads(q); return chain.some((c) => r.has(c.fact)); }, boxesOf) : [];
      const whole = cut.length === 1 && !grouped.length && weightOf(cut[0]) <= PART_BOXES, topic = { id: s.section, title: s.title };
      if (!whole) close();
      cut.forEach((qs, i) => {
        const unit: Unit = { id: whole ? s.section : `${s.section}~${i + 1}`, title: cut.length > 1 ? `${s.title} (${i + 1} of ${cut.length})` : s.title, from: s, questions: qs };
        if (!whole) { push(partOf(unit.id, unit.title, [unit], null, topic)); return; }
        if (size + weightOf(qs) > PART_BOXES) close();
        open.push(unit); size += weightOf(qs);
      });
      if (grouped.length) push(partOf(s.section, listTitle(s), [{ id: s.section, title: s.title, from: s, questions: grouped }], s.group, topic));
    }
    close();
  }

  // Every part stays, even one whose questions a condition hides for now: its answers are kept, and the total never moves.
  // QA-439: the parts keep the case view's order (people and the application's parts interleaved as it orders them, what
  // decides before what it decides): each part where its first question was; inside a part, the questions in that order.
  const at = new Map(v.sections.flatMap((s) => s.questions.map((q) => `${s.subjectId}|${q.fact}`)).map((k, i) => [k, i] as const));
  const first = (p: ViewSection) => Math.min(...p.questions.map((q) => at.get(`${p.subjectId}|${q.fact}`) ?? Number.MAX_SAFE_INTEGER));
  const sorted = out.map((p) => ({ ...p, questions: [...p.questions].sort((a, b) => (at.get(`${p.subjectId}|${a.fact}`) ?? 0) - (at.get(`${p.subjectId}|${b.fact}`) ?? 0)) }));
  sorted.forEach((p, i) => { const u = UNIT_TITLES.get(out[i]); if (u) UNIT_TITLES.set(p, u); });
  // QA-1127: a topic's pages keep their cut order. A deciding question is cut onto its section's first page (QA-439), so
  // that page's first question can stand after the next page's in the view; each page is placed no later than the pages
  // cut after it in its topic (ties keep the cut order).
  const key = sorted.map(first), inTopic = new Map<string, number[]>();
  sorted.forEach((p, i) => { const k = `${p.subjectId}|${p.topic ?? p.section}`; (inTopic.get(k) ?? inTopic.set(k, []).get(k)!).push(i); });
  for (const at of inTopic.values()) for (let j = at.length - 2; j >= 0; j--) key[at[j]] = Math.min(key[at[j]], key[at[j + 1]]);
  const byFirst = sorted.map((p, i) => [p, key[i], i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([p]) => p);
  const sections = base?.order ? inBaseOrder(byFirst, base.order) : byFirst;
  const checks: ViewCheck[] = v.checks.map((c) => (c.fact && c.section !== null && partOfFact.has(`${c.subjectId}|${c.fact}`) ? { ...c, section: partOfFact.get(`${c.subjectId}|${c.fact}`)! } : c));
  return { ...v, sections, checks, summary: { ...v.summary, answered: sections.reduce((n, x) => n + x.answered, 0), confirmed: sections.reduce((n, x) => n + x.confirmed, 0), missing: sections.reduce((n, x) => n + x.missing.length, 0) } };
}

/** One person's parts on the base's partition: each single question in the part the base gives it; a question the base
 *  does not hold, in new parts of its own section (cut at PART_BOXES); repeating groups whole. In the order the parts
 *  first show while the person's questions are read in order. */
function byBase(run: ViewSection[], base: PartMap, groupKeys: Set<string>): ViewSection[] {
  type Bucket = { id: string; title: string; units: Unit[]; group: ViewSection["group"]; topic: Topic; added?: ViewSection };
  const order: Bucket[] = [], byId = new Map<string, Bucket>();
  const bucket = (id: string, title: string, topic: Topic, group: ViewSection["group"] = null, added?: ViewSection) => {
    let b = byId.get(id);
    if (!b) { b = { id, title, units: [], group, topic, added }; byId.set(id, b); order.push(b); }
    return b;
  };
  // A part is named by the pieces it shows now (the base's unit titles of its questions), never by one it does not.
  const add = (b: Bucket, from: ViewSection, q: Q, title = from.title) => { const u = b.units.at(-1); if (u?.from === from && u.title === title) u.questions.push(q); else b.units.push({ id: b.id, title, from, questions: [q] }); };
  for (const s of run) for (const q of s.questions) {
    if (q.group) { add(bucket(s.section, listTitle(s), { id: s.section, title: s.title }, s.group), s, q); continue; }
    const at = base.get(`${s.subjectId}|${q.fact}`);
    // A base part key a repeating group now uses (never met) takes a suffix, so part keys stay unique.
    if (at) add(bucket(groupKeys.has(at.id) ? `${at.id}~s` : at.id, "", at.topic ?? { id: at.id, title: at.title }), s, q, at.title);
    // Review question (QA-1127): questions an answer adds to a section that already has pages join that section's topic,
    // so the overview never lists the same topic twice; a section with no pages yet is a new topic.
    else {
      const had = s.questions.map((x) => base.get(`${s.subjectId}|${x.fact}`)).find((x) => x && !groupKeys.has(x.id));
      // Breaker R2-2: a section that is only a list has no single question in the base; its list is the topic to join.
      const topic = had ? had.topic ?? { id: had.id, title: had.title } : groupKeys.has(s.section) ? { id: s.section, title: s.title } : { id: `${s.section}~new`, title: s.title };
      add(bucket(`${s.section}~new`, s.title, topic, null, s), s, q);
    }
  }
  // A topic that is one base page (short sections sharing it) is named for what it asks now: a section an answer took
  // away (a form that stopped applying) is not named on the overview. Pages an answer adds to that topic take the same
  // name (review round 2, N4), so one topic never reads two ways.
  const titleOf = (b: Bucket) => (b.group ? b.title : [...new Set(b.units.map((u) => u.title))].join(" · "));
  const named = new Map<string, Topic>(order.filter((b) => !b.added && !b.group && b.topic.id === b.id).map((b) => [b.id, { id: b.id, title: titleOf(b) }]));
  return order.flatMap((b) => {
    const topic = named.get(b.topic.id) ?? b.topic;
    if (!b.added) return [partOf(b.id, titleOf(b), b.units, b.group, b.group ? b.topic : topic)];
    // Questions only an answer added: new pages of their section's topic (or a new topic), at most PART_BOXES boxes each.
    const qs = b.units.flatMap((u) => u.questions), cut = pieces(qs, PART_BOXES, undefined, boxesOf);
    return cut.map((piece, i) => partOf(cut.length === 1 ? b.id : `${b.id}${i + 1}`, cut.length > 1 ? `${b.title} (${i + 1} of ${cut.length})` : b.title, [{ id: b.id, title: b.title, from: b.added!, questions: piece }], null, topic));
  });
}
