// IR-10 (investor-ready audit fix 10; second track, Lead 44): one status per form under Prepare application. The row's
// chips became one status (web/src/runtime/form-status.ts), its parts in the words the row said before, the evidence in
// the row's drawer. A pass and a fail per rule, on plain data: no server, no database, no browser, US$0.
//   tsx studio/tests/check_ir10_form_status.ts
import { formStatus } from "../web/src/runtime/form-status.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
type V = { current: boolean; words: string; barcodes?: { matched: boolean | null } | null };
const copy = (v: V | null = null, elsewhere: string | null = null) => ({ status: "GENERATED", validated: v, validated_elsewhere: elsewhere }) as never;
const form = (o: Partial<{ applies: boolean; for_filing: boolean; trial_passed: boolean; needs_validate: boolean; copies: never[] }> = {}) =>
  ({ applies: true, for_filing: true, trial_passed: true, needs_validate: false, copies: [], ...o });
const s = (...a: Parameters<typeof formStatus>) => formStatus(...a);

ok("IR-10 pass: a form with every fact confirmed says one status, \"Facts confirmed\", ok", JSON.stringify(s(form(), 0, 0)) === JSON.stringify({ parts: ["Facts confirmed"], tone: "ok" }));
ok("IR-10 fail: a form with 2 facts open never says \"Facts confirmed\" (QA-318), its status warns", JSON.stringify(s(form(), 2, 0)) === JSON.stringify({ parts: ["2 facts to answer or confirm before filing"], tone: "warn" }));
ok("IR-10 pass: one fact reads in the singular", s(form(), 1, 0).parts[0] === "1 fact to answer or confirm before filing");
const trial = s(form({ trial_passed: false }), 0, 3);
ok("IR-10 pass: a form whose filling is not proven, with fields left empty, is still ONE status, its parts in order",
  JSON.stringify(trial.parts) === JSON.stringify(["Checked copy, not for filing", "Facts confirmed", "3 mandatory form fields left empty"]) && trial.tone === "warn", trial);
ok("IR-10 pass: a form filed Online says \"Copy, not for filing\" first, and never \"Checked copy\"", (() => { const x = s(form({ for_filing: false, trial_passed: false }), 0, 0); return x.parts[0] === "Copy, not for filing" && !x.parts.includes("Checked copy, not for filing"); })());
ok("IR-10 fail (C-9): a barcode form with facts confirmed but no validated copy says \"Validate before filing\", not \"Facts confirmed\"",
  JSON.stringify(s(form({ needs_validate: true, copies: [copy()] }), 0, 0).parts) === JSON.stringify(["Validate before filing"]));
const done = s(form({ needs_validate: true, copies: [copy({ current: true, words: "Validated copy read back", barcodes: { matched: true } })] }), 0, 0);
ok("IR-10 pass (C-9): once read back, the barcode form says \"Facts confirmed · Validated copy read back\", ok",
  JSON.stringify(done) === JSON.stringify({ parts: ["Facts confirmed", "Validated copy read back"], tone: "ok" }), done);
ok("IR-10 fail (BK-19): a read-back whose barcodes do not match says \"Read back, not validated\", warn",
  (() => { const x = s(form({ needs_validate: true, copies: [copy({ current: false, words: "0 of the 5 barcodes …", barcodes: { matched: false } })] }), 0, 0); return x.parts.includes("Read back, not validated") && x.tone === "warn" && !x.parts.includes("Facts confirmed"); })());
ok("IR-10 pass: a form that no longer applies says only \"No longer applies\" (QA-391: no Facts confirmed, no not for filing)",
  JSON.stringify(s(form({ applies: false, trial_passed: false }), 3, 2)) === JSON.stringify({ parts: ["No longer applies"], tone: "neutral" }));
console.log(`\nIR-10 one status per form: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
