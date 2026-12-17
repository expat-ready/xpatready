// PL-17 (R1.80, UX-12, CR-360): the client's parts, shorter. The release places each question in a section, and the case
// view gives one section per person, so a family met long parts (the principal's Personal details: 31 questions) and,
// for each parent the forms describe, one part per form section (4 parts for a mother). Here the client's view is
// regrouped, never what is asked:
//  * a repeating group (previous jobs, previous countries, a list relative such as `<person>/sibling`) stays one part,
//    whole, with its own key, so adding an entry and "none apply" work as before (an entry is never split across screens);
//  * every other question, a relative's the forms describe (`<person>/parent_1`) included (QA-1127: before, all of a
//    relative's questions were one part), goes into parts of at most PART_BOXES answer boxes (QA-1127, BIC-19: counted
//    per box as the client's page draws them, contracts/runtime.ts clientBoxes; before, per question, so an address of 7
//    boxes and 3 questions made a part of 10), in the view's order: a long section is split into near-equal pieces
//    ("Personal details (2 of 7)"), and short neighbouring sections of the same person share one;
//  * a question with more boxes than a part holds (an address, 7) is asked in pieces of near-equal boxes, each in its own
//    part (`piece`: 4 boxes, then 3); a piece saves the whole answer, shows only its own boxes' problems, and only piece 1
//    is counted in the view's totals and named by a check.
// The parts are cut once, on the questionnaire with no answers given (`base`), and kept while the client answers (QA-388:
// the "Part n of N" total; review I1): the cap counts every question of a part, hidden ones too, so a condition that shows
// or hides a question never moves it or adds or drops a part; a form that starts to apply adds new parts of its own
// questions after the others, and one that stops applying takes its questions away, as sections did. The same questions, with
// the same answers, rows, checks and confirmations, only in other parts; staff views (agent mode) are never regrouped.
// Generic: no form, section, combination or fact named here (P-319). Pure.
import { ADDRESS_BOXES, ADDRESS_NEEDS, clientBoxes, groupLabel, type QuestionnaireView, type ViewCheck, type ViewSection } from "../../contracts/runtime.ts";
import { relativeOf } from "./relatives.ts";

/** At most this many answer boxes in one client part (UX-12; QA-1127, BIC-19: boxes, not questions). */
export const PART_BOXES = 5;

type Q = ViewSection["questions"][number];
/** A piece of one section: the questions it holds and the section it came from. */
type Unit = { id: string; title: string; from: ViewSection; questions: Q[] };

/** Near-equal pieces of at most `max` weight (31 of weight 1 → 5, 5, 5, 5, 5, 3, 3 would leave a stub; this gives 5, 5,
 *  5, 4, 4, 4, 4). `weight`: a question's answer boxes (QA-1127); one heavier than `max` stands alone.
 *  `glued(x, chain)`: x stays in the piece of the questions just before it (a follow-up its condition asks for, such as the
 *  details a "yes" requires), so a chain is cut only where it would pass `max` (QA-1127: never a part over the cap for a
 *  chain); with no glue the pieces are exactly the near-equal ones. */
function pieces<T>(xs: T[], max: number, glued: (x: T, chain: T[]) => boolean = () => false, weight: (x: T) => number = () => 1): T[][] {
  const w = (c: T[]) => c.reduce((k, x) => k + weight(x), 0), chains: T[][] = [];
  for (const x of xs) { const last = chains[chains.length - 1]; if (last && glued(x, last) && w(last) + weight(x) <= max) last.push(x); else chains.push([x]); }
  const n = Math.ceil(w(xs) / max), out: T[][] = [];
  for (let i = 0, at = 0; at < chains.length; i++) {
    const left = chains.slice(at).reduce((k, c) => k + w(c), 0), size = Math.ceil(left / Math.max(1, n - i)), piece: T[] = [];
    while (at < chains.length && (!piece.length || (w(piece) + w(chains[at]) <= size && w(piece) + w(chains[at]) <= max))) piece.push(...chains[at++]);
    out.push(piece);
  }
  return out;
}

/** QA-1127: a question's own answer boxes on the client's page. */
const boxes = (q: Q) => clientBoxes(q);
/** A later piece of a question asked in pieces: never counted, listed or named by a check (piece 1 is). */
const later = (q: Q) => !!q.piece && q.piece.index > 1;
/** A key for one question of a person, a later piece apart from piece 1 (which keeps the question's own key). */
const factKey = (subjectId: string, q: Q) => `${subjectId}|${q.fact}${later(q) ? `#${q.piece!.index}` : ""}`;
/** The address box an address problem names ("Enter the city or town." → city), else null (a problem of the whole). */
const boxOfProblem = (m: string) => ADDRESS_NEEDS.find(([, word]) => m === `Enter the ${word}.`)?.[0] ?? null;
/** Round 4 I2: a format problem goes to the piece holding the part it is about (answer.problem_parts, set by the
 *  engine's format check, e.g. a postal code); a problem of the whole address stays with piece 1. */
const inPiece = (q: Q, m: string) => { const b = boxOfProblem(m) ?? q.answer?.problem_parts?.[m] ?? null; return b && q.piece!.boxes.includes(b) ? true : b && ADDRESS_BOXES.some(([k]) => k === b) ? false : q.piece!.index === 1; };

/** QA-1127: an address with more boxes than a part holds, as pieces of near-equal boxes in the page's order (7 → 4, 3);
 *  each piece keeps the question and its answer, with only the problems of its own boxes. Any other question as it is. */
function inPieces(q: Q): Q[] {
  if (q.group || q.value_type !== "address" || q.shape.phone || boxes(q) <= PART_BOXES) return [q];
  const cut = pieces(ADDRESS_BOXES.map(([k]) => k), PART_BOXES);
  return cut.map((bs, i) => {
    const piece = { index: i + 1, of: cut.length, boxes: bs }, own = { ...q, piece };
    return { ...own, answer: q.answer ? { ...q.answer, problems: q.answer.problems.filter((m) => inPiece(own, m)) } : null };
  });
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
function partOf(id: string, title: string, units: Unit[], group: ViewSection["group"]): ViewSection {
  const part = partBody(id, title, units, group);
  UNIT_TITLES.set(part, new Map(units.flatMap((u) => u.questions.map((q) => [q.fact, u.title] as const))));
  return part;
}
function partBody(id: string, title: string, units: Unit[], group: ViewSection["group"]): ViewSection {
  const first = units[0].from, questions = units.flatMap((u) => u.questions);
  // QA-1127 (review I1): a question's missing line is its piece 1's part's only, so "Still needed" and progress name it once.
  const facts = new Set(questions.map((q) => q.fact)), labels = new Set(questions.filter((q) => !later(q)).map((q) => q.label));
  const all = sectionAnswers(questions, group);
  const froms = [...new Set(units.map((u) => u.from))];
  return {
    subjectId: first.subjectId, about_label: first.about_label, section: id, title, questions, group,
    answered: all.length, confirmed: all.filter((a) => a.confirmed).length,
    invalid: sectionAnswers(questions, null).filter((a) => a.problems.length).length,
    missing: froms.flatMap((f) => f.missing.filter((m) => labels.has(m) || (!!group && f.group === group && m === groupLabel(f.title)))),
    problems: froms.flatMap((f) => f.problems.filter((p) => facts.has(p.field) && (() => { const q = questions.find((x) => x.fact === p.field); return !q?.piece || inPiece(q, p.message); })())),
  };
}

/** Where each of a person's own single questions sits (`<person>|<fact>` → part key and title): the partition of the
 *  questionnaire with no answers given, which the parts keep while the client answers (review I1 on #PL-17). */
export type PartMap = Map<string, { id: string; title: string }> & {
  /** QA439-DECIDERS-FIRST: the parts' order with no answers given (`<person>|<part key>`), list parts included, which the
   *  parts keep while the client answers. */
  order?: string[] }; // title: the question's own piece ("Personal details (2 of 6)")
export function partMapOf(v: QuestionnaireView): PartMap {
  const m: PartMap = new Map();
  // QA-1127: a relative's questions are cut too, so they are in the map; a later piece of a question has its own key.
  for (const p of v.sections) if (!p.group) for (const q of p.questions) m.set(factKey(p.subjectId, q), { id: p.section, title: UNIT_TITLES.get(p)?.get(q.fact) ?? p.title });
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

/** QA-1127 (BIC-19): a repeating group's part, in pieces when one entry has more boxes than a part holds (an employment
 *  entry: 7 questions, 9 boxes → 5 and 4). Piece 1 keeps the group's key and the list (its counts, "none apply" and the
 *  rows); a later piece, key `<group>~e<n>` (never a key of the section's own pieces, `~<n>`), holds the other questions of the same entries, counted as a part with no list.
 *  Cut on the group's questions (hidden ones too), never on answers, so the parts never move (QA-388). */
function listParts(id: string, title: string, units: Unit[], group: ViewSection["group"]): ViewSection[] {
  const qs = units.flatMap((u) => u.questions), cut = pieces(qs, PART_BOXES, () => false, boxes);
  if (cut.length < 2) return [partOf(id, title, units, group)];
  const from = units[0].from;
  return cut.map((piece, i) => {
    const name = `${title} (${i + 1} of ${cut.length})`, unit = [{ id, title: name, from, questions: piece }];
    if (i === 0) return partOf(id, name, unit, group);
    return { ...partOf(`${id}~e${i + 1}`, name, unit, null), group, list_piece: { index: i + 1, of: cut.length } };
  });
}

/** The client's parts of a questionnaire view (see the head of this file). Sections in, parts out, each person's parts
 *  where that person first shows. `base`: the parts of the same questionnaire with no answers given (partMapOf); a
 *  question it holds stays in its part, so an answer never re-cuts the parts; a question only an answer adds (a form
 *  that starts to apply) goes into a new part of its own section, after the parts before it. */
export function clientParts<V extends QuestionnaireView>(v: V, base?: PartMap, screening: (q: Q) => boolean = () => false, reads: (q: Q) => ReadonlySet<string> = () => new Set()): V {
  const out: ViewSection[] = [];
  /** Where each (person, fact) now is, so a check on it names its part. */
  const partOfFact = new Map<string, string>();
  // A check names the part of a question's piece 1, never a later piece's.
  const push = (p: ViewSection) => { out.push(p); for (const q of p.questions) if (!later(q)) partOfFact.set(`${p.subjectId}|${q.fact}`, p.section); };

  // Each person's sections, and each relative's, in their order (review I1: a relative between a person's own sections
  // never splits that person's run). QA-1127: an address over the cap is in its pieces from here on.
  const runs = new Map<string, ViewSection[]>();
  for (const s0 of v.sections) { const s = { ...s0, questions: s0.questions.flatMap(inPieces) }; (runs.get(s.subjectId) ?? runs.set(s.subjectId, []).get(s.subjectId)!).push(s); }

  for (const run of runs.values()) {
    if (relativeOf(run[0].subjectId) && run.some((s) => s.group)) {
      // A list relative is already one repeating group (its key stays), one part, as a repeating group is. QA-1127: a
      // relative with no list (a parent) is cut as a person is, below.
      const groups = run.filter((s) => s.group);
      if (groups.length <= 1) {
        const g = groups[0], units = run.map((s) => ({ id: s.section, title: s.title, from: s, questions: s.questions }));
        listParts(g ? g.section : run[0].section, g && run.length === 1 ? g.title : run[0].about_label, units, g?.group ?? null).forEach(push);
      } else run.forEach(push); // never met: two repeating groups of one relative stay as they are
      continue;
    }
    const groupKeys = new Set(run.filter((s) => s.questions.some((q) => q.group)).map((s) => s.section));
    if (base) { byBase(run, base, groupKeys).forEach(push); continue; }
    // No base (the questionnaire with no answers given is being cut): repeating groups stand alone; the other questions
    // are cut into units of at most PART_BOXES, then neighbouring units share a part while it holds at most PART_BOXES.
    let open: Unit[] = [], size = 0;
    const close = () => {
      if (!open.length) return;
      const titles = [...new Set(open.map((u) => u.title))];
      push(partOf(open[0].id, titles.join(" · "), open, null));
      open = []; size = 0;
    };
    for (const s of run) {
      // QA-439: a screening question (an answer a form waits for: date of birth, marital status) goes into the section's
      // first piece, so the parts it decides never come before it.
      const grouped = s.questions.filter((q) => q.group), single = [...s.questions.filter((q) => !q.group && screening(q)), ...s.questions.filter((q) => !q.group && !screening(q))];
      // A question whose condition reads one just before it (the details a "yes" requires) stays on that question's part.
      // QA-1127: cut by answer boxes; a later piece of an address is never glued to the piece before it (its own part); piece 1
      // stays with the question that shows it when both fit (review nit).
      const cut = single.length ? pieces(single, PART_BOXES, (q, chain) => { if (later(q)) return false; const r = reads(q); return chain.some((c) => r.has(c.fact)); }, boxes) : [];
      cut.forEach((qs, i) => {
        const unit: Unit = { id: cut.length === 1 && !grouped.length ? s.section : `${s.section}~${i + 1}`, title: cut.length > 1 ? `${s.title} (${i + 1} of ${cut.length})` : s.title, from: s, questions: qs };
        const n = qs.reduce((k, q) => k + boxes(q), 0);
        if (size + n > PART_BOXES) close();
        open.push(unit); size += n;
      });
      if (grouped.length) { close(); listParts(s.section, listTitle(s), [{ id: s.section, title: s.title, from: s, questions: grouped }], s.group).forEach(push); }
    }
    close();
  }

  // Every part stays, even one whose questions a condition hides for now: its answers are kept, and the total never moves.
  // QA-439: the parts keep the case view's order (people and the application's parts interleaved as it orders them, what
  // decides before what it decides): each part where its first question was; inside a part, the questions in that order.
  // QA-1127: a later piece sits right after the piece before it.
  // Round 5 (QA-439 with QA-1127): a screening question sits where its section starts, as the cut put it in the section's
  // first piece; so that piece never sorts behind a later piece holding a question read before it (personal_details~2).
  const at = new Map<string, number>();
  { let i = 0; for (const s of v.sections) { const start = i; for (const q of s.questions) { at.set(`${s.subjectId}|${q.fact}`, !q.group && screening(q) ? start : i); i++; } } }
  const atQ = (subjectId: string, q: Q) => (at.get(`${subjectId}|${q.fact}`) ?? Number.MAX_SAFE_INTEGER) + (q.piece ? (q.piece.index - 1) / 100 : 0);
  const first = (p: ViewSection) => Math.min(...p.questions.map((q) => atQ(p.subjectId, q)));
  // Round 5 (CP1 F2): a relative cut as a person is (a parent) is named by who they are ("Client A's father", "(1 of 3)"
  // when cut), as their one part was before QA-1127, never by the release's shared section title ("Your parent 1").
  const relTitle = new Map<ViewSection, string>();
  for (const id of new Set(out.map((p) => p.subjectId))) {
    const mine = out.filter((p) => p.subjectId === id && relativeOf(id) && !p.group && !p.list_piece);
    mine.forEach((p, i) => relTitle.set(p, mine.length > 1 ? `${p.about_label} (${i + 1} of ${mine.length})` : p.about_label));
  }
  const sorted = out.map((p) => ({ ...p, title: relTitle.get(p) ?? p.title, questions: [...p.questions].sort((a, b) => atQ(p.subjectId, a) - atQ(p.subjectId, b)) }));
  sorted.forEach((p, i) => { const u = UNIT_TITLES.get(out[i]); if (u) UNIT_TITLES.set(p, u); });
  const byFirst = sorted.map((p, i) => [p, first(p), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([p]) => p);
  const sections = base?.order ? inBaseOrder(byFirst, base.order) : byFirst;
  const checks: ViewCheck[] = v.checks.map((c) => (c.fact && c.section !== null && partOfFact.has(`${c.subjectId}|${c.fact}`) ? { ...c, section: partOfFact.get(`${c.subjectId}|${c.fact}`)! } : c));
  // The view's totals count a question once: a later piece's answer and its missing line are piece 1's (QA-1127).
  const once = (x: ViewSection) => { const own = x.questions.filter((q) => !later(q)), dup = new Set(x.questions.filter(later).map((q) => q.label).filter((l) => !own.some((q) => q.label === l)));
    const all = sectionAnswers(own, x.list_piece ? null : x.group); return { answered: all.length, confirmed: all.filter((a) => a.confirmed).length, missing: x.missing.filter((m) => !dup.has(m)).length }; };
  const totals = sections.map(once);
  return { ...v, sections, checks, summary: { ...v.summary, answered: totals.reduce((n, x) => n + x.answered, 0), confirmed: totals.reduce((n, x) => n + x.confirmed, 0), missing: totals.reduce((n, x) => n + x.missing, 0) } };
}

/** One person's parts on the base's partition: each single question in the part the base gives it; a question the base
 *  does not hold, in new parts of its own section (cut at PART_BOXES); repeating groups whole. In the order the parts
 *  first show while the person's questions are read in order. */
function byBase(run: ViewSection[], base: PartMap, groupKeys: Set<string>): ViewSection[] {
  type Bucket = { id: string; title: string; units: Unit[]; group: ViewSection["group"]; added?: ViewSection };
  const order: Bucket[] = [], byId = new Map<string, Bucket>();
  const bucket = (id: string, title: string, group: ViewSection["group"] = null, added?: ViewSection) => {
    let b = byId.get(id);
    if (!b) { b = { id, title, units: [], group, added }; byId.set(id, b); order.push(b); }
    return b;
  };
  // A part is named by the pieces it shows now (the base's unit titles of its questions), never by one it does not.
  const add = (b: Bucket, from: ViewSection, q: Q, title = from.title) => { const u = b.units.at(-1); if (u?.from === from && u.title === title) u.questions.push(q); else b.units.push({ id: b.id, title, from, questions: [q] }); };
  for (const s of run) for (const q of s.questions) {
    if (q.group) { add(bucket(s.section, listTitle(s), s.group), s, q); continue; }
    const at = base.get(factKey(s.subjectId, q));
    // A base part key a repeating group now uses (never met) takes a suffix, so part keys stay unique.
    if (at) add(bucket(groupKeys.has(at.id) ? `${at.id}~s` : at.id, ""), s, q, at.title);
    else add(bucket(`${s.section}~new`, s.title, null, s), s, q);
  }
  return order.flatMap((b) => {
    if (b.group) return listParts(b.id, b.title, b.units, b.group);
    if (!b.added) return [partOf(b.id, [...new Set(b.units.map((u) => u.title))].join(" · "), b.units, b.group)];
    // Questions only an answer added: their own section's new parts, at most PART_BOXES each.
    const qs = b.units.flatMap((u) => u.questions), cut = pieces(qs, PART_BOXES, () => false, boxes);
    return cut.map((piece, i) => partOf(cut.length === 1 ? b.id : `${b.id}${i + 1}`, cut.length > 1 ? `${b.title} (${i + 1} of ${cut.length})` : b.title, [{ id: b.id, title: b.title, from: b.added!, questions: piece }], null));
  });
}
