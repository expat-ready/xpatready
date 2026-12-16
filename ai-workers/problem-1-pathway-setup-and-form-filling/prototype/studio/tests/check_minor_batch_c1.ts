// MINOR-BATCH-C1 (bulk Minor lane C, forms and packs; the Lead's brief of 16 Dec): one step per qa/BUGS.md row this PR
// fixes; each step fails on main 4cb1d34531 and passes once its row is fixed. Run a part alone with --only QA-<n>.
// Isolated copy only, never :4400; Visitor visa configured as the runtime lane does it (US$0, no AI call):
//   zsh studio/tools/isolated.sh c1 4491 start --ttl 60 && trap 'zsh studio/tools/isolated.sh c1 4491 stop' EXIT &&
//   tsx studio/tests/runtime/setup_visitor_visa.ts 4491 xr_studio_c1 && tsx studio/acceptance/lib/setup_vv_m3.ts 4491 xr_studio_c1 &&
//   tsx studio/tests/check_minor_batch_c1.ts 4491 xr_studio_c1
import { openCase, needVisitorVisa, yearsAgo, call, CLIENT } from "../acceptance/lib/m3.ts";

let fails = 0, ran = 0;
const ok = (l: string, c: boolean, info?: unknown) => { ran++; if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 400)}`); };
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const part = (row: string) => !only || only === row;
type Q = { subjectId: string; fact: string; options: { key: string; label: string }[] | null };

const c = await openCase(needVisitorVisa(), [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }] as Parameters<typeof openCase>[1]);
const A = c.subjects["Sample Client A"];
const view = async () => (await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body;
const qs = async (): Promise<Q[]> => ((await view())?.sections ?? []).flatMap((s: { questions: Q[] }) => s.questions);

if (part("QA-1143")) {
  // QA-1143: "Province or territory, if in Canada" offers the names, while the stored answer keeps the form's code.
  const all = await qs();
  for (const fact of ["person.education_province_state", "person.occupation_province_state"]) {
    const q = all.find((x) => x.subjectId === A && x.fact === fact);
    const labels = (q?.options ?? []).map((o) => o.label);
    ok(`QA-1143: ${fact} offers names (Ontario, Yukon), no two-letter code`, labels.includes("Ontario") && labels.includes("Yukon") && !labels.some((l) => /^[A-Z]{2}$/.test(l)), q?.options?.slice(0, 4));
    ok(`QA-1143: ${fact} keeps the form's code as the answer's key`, !!q?.options?.length && q.options.some((o) => o.label === "Alberta" && o.key.toUpperCase() === "AB"), q?.options?.slice(0, 2));
  }
}

console.log(`${ran - fails}/${ran} passed`);
process.exit(fails ? 1 : 0);
