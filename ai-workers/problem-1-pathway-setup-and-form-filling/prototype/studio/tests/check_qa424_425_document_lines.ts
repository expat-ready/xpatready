// MINOR-BATCH-S4 (screens): QA-424 and QA-425 on a combination's Documents tab (web/src/lib/document-lines.ts), a pass
// and a fail case each. QA-424: a saved line's toast names it and whose it is, and the tab shows the person whose list
// holds it. QA-425: each document type offered says how many combinations use it, so near-twins can be told apart.
// No server, no database, no model call (US$0).
//   tsx studio/tests/check_qa424_425_document_lines.ts
import { personShowing, savedLineWords, typeChoiceWords } from "../web/src/lib/document-lines.ts";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined && !cond ? ` — ${JSON.stringify(detail)}` : ""}`); };

// QA-424: the toast.
const added = savedLineWords(true, "Marriage certificate copy", "spouse_or_partner");
ok("QA-424 pass: adding names the line and the person", added === "\"Marriage certificate copy\" added to the draft for the spouse or partner", added);
ok("QA-424 fail case: never the bare \"Document requirement added to the draft\" when the type is known", !/^Document requirement/.test(added), added);
ok("QA-424 pass: an edit says saved, an unknown person adds nothing", savedLineWords(false, "Passport copy", "nobody") === "\"Passport copy\" saved in the draft", savedLineWords(false, "Passport copy", "nobody"));
ok("QA-424 pass: no name (a new type waits) keeps the dialog's words", savedLineWords(true, null, "spouse_or_partner") === "Document requirement added to the draft");

// Review I1 (round 1): Remove goes through the same dialog and save.
const removed = savedLineWords(false, "Fee payment receipt", "principal_applicant", true);
ok("I1 pass: a removed line is said removed", removed === "\"Fee payment receipt\" removed from the draft", removed);
ok("I1 fail case: a removed line is never said saved, nor named for a person", !/saved|for the/.test(removed), removed);

// QA-424: the person shown after the save.
const roles = [{ role: "principal", lines: [{ lineage: "a" }] }, { role: "spouse", lines: [{ lineage: "a" }, { lineage: "new" }] }];
ok("QA-424 fail case (the bug): a line added for the spouse while the principal is shown moves the list to the spouse", personShowing(roles, "principal", "new") === "spouse", personShowing(roles, "principal", "new"));
ok("QA-424 pass: a line in the shown person's list keeps that person", personShowing(roles, "principal", "a") === "principal");
ok("QA-424 pass: a line in nobody's list yet changes nothing", personShowing(roles, "principal", "missing") === "principal");

// QA-425: the choice words.
ok("QA-425 pass: a type in use says in how many combinations", typeChoiceWords({ name: "Marriage certificate copy", usedBy: { combinations: 3 } }) === "Marriage certificate copy · used in 3 combinations");
ok("QA-425 pass: one combination is singular", typeChoiceWords({ name: "Fee payment receipt", usedBy: { combinations: 1 } }) === "Fee payment receipt · used in 1 combination");
const twin = typeChoiceWords({ name: "Marriage certificate or licence (photocopy)", usedBy: { combinations: 0 } });
ok("QA-425 fail case: a near-twin nothing uses never reads as the bare name", twin === "Marriage certificate or licence (photocopy) · not used yet", twin);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
