// QA-220 (MINOR-BATCH-C1; C11.9 · EXPERIENCE: one clear state): once the Approver approves a new shared field, its row on
// Shared library › Fields no longer reads "New: waiting for a second person" nor offers Withdraw (an approved change is
// not withdrawn: library-changes.ts withdraw takes only a waiting or returned one); it says it is released with the next
// release. The row's state (api/src/library-items.ts itemState) and its words (contracts/lifecycle.ts changeNote, which
// web/src/pages/library-item-actions.tsx ItemStatusNote shows). No server, no database (US$0).
//   tsx studio/tests/check_qa220_approved_row.ts
import { itemState } from "../api/src/library-items.ts";
import { APPROVED_WHY, changeNote } from "../contracts/lifecycle.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
const draft = [{ status: "DRAFT", version: 1 }] as never;
const change = (status: string, action = "ADD") => ({ id: "c", action, status, by: "Configuration author", by_id: "user-A" });

const approved = itemState(draft, change("APPROVED"));
ok("QA-220: an approved new field's row offers no Withdraw", approved.row_action !== "WITHDRAW", approved);
ok("QA-220: its note says it is approved and released with the next release, not waiting for a second person", /approved, released with the next release/.test(changeNote(change("APPROVED"))) && !/waiting/.test(changeNote(change("APPROVED"))), changeNote(change("APPROVED")));
ok("QA-220: the row's action says why nothing is to be done now", /Approved on To review/.test(APPROVED_WHY));
ok("QA-220: an approved retire says it takes effect with the next release", changeNote(change("APPROVED", "RETIRE")) === "Retire approved: it takes effect with the next release", changeNote(change("APPROVED", "RETIRE")));
const waiting = itemState(draft, change("WAITING"));
ok("QA-220 control: a waiting new field still offers Withdraw and says it waits", waiting.row_action === "WITHDRAW" && changeNote(change("WAITING")) === "New: waiting for a second person", waiting);
ok("QA-220 control: a returned retire keeps its words", changeNote(change("RETURNED", "RETIRE")) === "Retire returned" && itemState(draft, change("RETURNED", "RETIRE")).row_action === "WITHDRAW");
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
