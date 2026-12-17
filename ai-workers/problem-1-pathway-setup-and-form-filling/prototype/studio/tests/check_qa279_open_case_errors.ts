// QA-279 part 1 (bulk Minor lane I, validation and limits): Open a case. After an empty press, a field's refusal goes as
// soon as the person types in that field, as the reference's already did; before, "Give the principal applicant a display
// name" stayed under the name until the next press. Static check of web/src/runtime/cases.tsx (no server, US$0):
//   tsx studio/tests/check_qa279_open_case_errors.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}`); };
const src = readFileSync(join(import.meta.dirname, "../web/src/runtime/cases.tsx"), "utf8");
const field = (label: string) => new RegExp(`<Field label="${label}"[\\s\\S]*?</Field>`).exec(src)?.[0] ?? "";
const clears = (f: string, key: string) => new RegExp(`if \\(errors\\.${key}\\) setErrors\\(`).test(f);
ok("unchanged: typing a reference clears the reference's refusal", clears(field("Your own reference \\(optional\\)"), "reference"));
ok("QA-279 fail case: typing the principal applicant's name clears its refusal", clears(field("Principal applicant's name"), "principal"));
ok("QA-279 fail case: choosing the client login clears its refusal", clears(field("Client login that answers"), "clientActor"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
