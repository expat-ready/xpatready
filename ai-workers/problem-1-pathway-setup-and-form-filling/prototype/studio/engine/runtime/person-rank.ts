// Where each person's parts go in the questionnaire (QA439-DECIDERS-FIRST), one rule for the engine's order
// (engine/runtime/case.ts) and the client's screens (web/src/runtime/questionnaire.tsx). Pure: no Node module.
// People in the case's order, never by their id. B128 (QA-153): a relative a form describes (`<person>/parent_1`) comes
// right after the person they belong to (+0.5). The application's own parts (role "case") come after the principal and
// the principal's relatives (+0.75: review I1 of QA439-DECIDERS-FIRST; +0.25 put them between the principal and their
// parents), before the next person (Lead 26, "main applicant first"). With no principal the application is first.
// `caseFirst` (staff views) keeps every person, the application too, at their place in the list, as before.
// `unknownAt`: where a subject not on the list goes (the Agent view's "representative"): the engine puts it last
// (`people.length`, as before); the screens first (-1, their `findIndex` as before; review R2-I1).
export type RankedPerson = { id: string; role: string };

export function personRank(people: RankedPerson[], caseFirst = false, unknownAt = people.length): (id: string) => number {
  const principal = people.findIndex((p) => p.role === "principal");
  const at = new Map(people.map((p, i) => [p.id, !caseFirst && p.role === "case" ? (principal < 0 ? -1 : principal + 0.75) : i]));
  return (id: string) => { const [own, relative] = id.split("/"); return (at.get(own) ?? unknownAt) + (relative ? 0.5 : 0); };
}
