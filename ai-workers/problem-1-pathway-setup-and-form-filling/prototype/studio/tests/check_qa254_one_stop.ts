// QA-254 (MINOR-BATCH-C1; C2.6, C6.4 · EXPERIENCE plain words): the Documents panel's History dialog ends "Reason: …" with
// one full stop when the officer's reason ends in one ("(Sample, qa).." before). The line reason's half ("…note)..") is
// already fixed on main by engine/runtime/case-checklist.ts inReason. web/src/lib/sentence.ts endSentence, and the dialog
// (web/src/runtime/checklist.tsx) uses it. Pure (US$0).
//   tsx studio/tests/check_qa254_one_stop.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { endSentence } from "../web/src/lib/sentence.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
const line = "State: Waived, since 7 Nov by Sample Officer. Reason: Not needed for this visit (Sample, qa).";
ok("QA-254: a reason that ends in a full stop gets no second one", endSentence(line) === line && !/\.\.$/.test(endSentence(line)), endSentence(line));
ok("QA-254 control: a reason with no stop gets one", endSentence("State: Waived. Reason: not needed") === "State: Waived. Reason: not needed.");
ok("QA-254 control: a question mark or a closing quote after the stop is kept as the end", endSentence('Reason: "why not?"') === 'Reason: "why not?"' && endSentence("Reason: see (a).") === "Reason: see (a).");
const page = readFileSync(join(import.meta.dirname, "..", "web", "src", "runtime", "checklist.tsx"), "utf8");
ok("QA-254: the History dialog's State line goes through endSentence (no fixed closing stop)", /<p>\{endSentence\(`State: /.test(page) && !/Reason: \$\{l\.state_reason\}` : ""\}\.<\/p>/.test(page));
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
