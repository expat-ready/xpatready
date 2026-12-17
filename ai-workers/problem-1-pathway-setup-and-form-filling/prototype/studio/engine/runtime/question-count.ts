// UX-A part 1 (P-273; contracts/counts.ts): the one way a person's questions are counted, for the Questionnaires chips,
// the Overview's total and the Preview's person chips alike: every question of a caseView section about that person
// (the application's go with the principal applicant, who answers them), each fact once per section, as the
// Questionnaires tab lists them. `shown` leaves out the questions a rule hides for these answers (the Preview's "asked").
// QA-1127 round 4 (I1): an address the client page asks in pieces is one question: only piece 1 is counted.
// Pure.
type View = { sections: { section: string; subjectId: string; questions: { fact: string; hidden?: boolean; piece?: { index: number } }[] }[] };

export const aboutPerson = (person: string) => (subjectId: string) => subjectId === person || (person === "principal" && subjectId === "case");

export function questionsFor(view: View, person: string, shown = false): number {
  const mine = aboutPerson(person), seen = new Set<string>();
  for (const x of view.sections) if (mine(x.subjectId)) for (const q of x.questions) if ((!shown || !q.hidden) && !(q.piece && q.piece.index > 1)) seen.add(`${x.section}|${q.fact}`);
  return seen.size;
}
