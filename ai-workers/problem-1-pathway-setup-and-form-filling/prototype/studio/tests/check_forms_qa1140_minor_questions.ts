// QA-1140 (Major, forms): on a Visitor visa case whose application date is not in yet, an adult was asked the two
// required "If under 18" questions (who they travel with, custody), and "travels with" has no true answer for an adult.
// Fixed in engine/render.ts (falseAtAnyAge): the adult is asked the application date, not the minor's facts; a child
// still is. Isolated copy only, never :4400. US$0.
//   zsh studio/tools/isolated.sh forms_q1140 4451 start --ttl 30 && trap 'zsh studio/tools/isolated.sh forms_q1140 4451 stop' EXIT &&
//   tsx studio/tests/runtime/setup_visitor_visa.ts 4451 xr_studio_forms_q1140 && tsx studio/acceptance/lib/setup_vv_m3.ts 4451 xr_studio_forms_q1140 &&
//   tsx studio/tests/check_forms_qa1140_minor_questions.ts 4451 xr_studio_forms_q1140
import { CLIENT, agent, call, main, needVisitorVisa, ok, openCase, yearsAgo } from "../acceptance/lib/m3.ts";

type Q = { subjectId: string; fact: string; required: boolean; hidden: boolean };
const U18 = ["person.travels_with", "person.custody"];

await main("qa-1140-minor-questions", "QA-1140: the 'If under 18' questions are asked of minors only (C6.2, C6.4)", async () => {
  const c = await openCase(needVisitorVisa(), [
    { role: "principal", name: "Sample Client A", dob: yearsAgo(40) },
    { role: "child", name: "Sample Child 10", dob: yearsAgo(10) },
    { role: "child", name: "Sample Child 19", dob: yearsAgo(19) },
  ] as Parameters<typeof openCase>[1]);
  const qs = ((await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body?.sections ?? []).flatMap((s: { questions: Q[] }) => s.questions) as Q[];
  const asked = (who: string) => qs.filter((q) => q.subjectId === c.subjects[who] && U18.includes(q.fact) && !q.hidden).map((q) => q.fact);
  ok("QA-1140: the adult principal (40), no application date yet, is not asked the 'If under 18' questions", asked("Sample Client A").length === 0, asked("Sample Client A"));
  ok("QA-1140: the 19-year-old child is not asked them either", asked("Sample Child 19").length === 0, asked("Sample Child 19"));
  ok("QA-1140 fail-guard: the 10-year-old child is still asked who they travel with", asked("Sample Child 10").includes("person.travels_with"), asked("Sample Child 10"));
  // The date is the firm's to answer (it is not on the client's list), so the officer's view is read.
  const staff = ((await agent(c.id))?.sections ?? []).flatMap((s: { questions: Q[] }) => s.questions) as Q[];
  ok("QA-1140 fail-guard: the application date that settles each age is still asked (the officer's view)", staff.some((q) => q.fact === "case.application_date" && !q.hidden), staff.filter((q) => q.fact.startsWith("case.")).map((q) => q.fact).slice(0, 8));
});
