No migration, no shared contract changed (`contracts/` untouched); Message many's own Send body gains two optional fields (`willSendIds`, `skippedAs`). Draft: the lane does not label, mark ready or merge (brief).

## Explainer
What changed: Message many now sends only to the people its preview named. If anyone joins or leaves the lead list between Preview and Send, Send is refused with "The list changed since your preview. Preview again to see who gets it now." and focus moves to Preview; nothing is written or sent. A new preview names them, and Send then goes to exactly the people shown as getting it. Someone the preview skipped who gives consent before Send is not sent (the number can go down, never up); someone who stops being reachable before Send (consent withdrawn, quiet, frequency limit) is skipped and counted on the results page. The promise under the counts now says exactly that, in place of "The list is read again when you press Send…", which was false (QA-895).
Why: R1.36 "Simple automation, message many with consent" is Partial, 2 of 3 clauses (qa #5420); clause 2 "message-many skips and counts those without" was held by QA-895: a lead who joined after the preview got the email. The Lead approved concept r2 and the one-PR brief on #5481 (answer 23:3x IST 6 Dec).
What could break: a Send whose list really changed is now refused where it used to go out (that is the fix); a client that posts Send without the new fields is held to the list and eligibility as read now (any change → 409).

## What and why (concept `screens/R1.36-c2-preview-people/` r2, brought in from #5481; BR numbers are the concept's)
* `api/.../automation/bulk/service.ts`: the preview key hashes the words, the filter and every person with what the preview showed for them; Send re-reads the list, checks the echoed people against the key (forged or changed → 409 "The message or the list changed…") and against the list now (joined or left → 409 "The list changed since your preview…", code PREVIEW_AGAIN unchanged); recipients are the echoed `willSendIds` still eligible; a person the preview skipped keeps that reason (BR-1, BR-2). The repeat answer stays first, so a retry of the same click still gets its own send (BR-5).
* `api/.../bulk/routes.ts`: the head comment names the Send body.
* `web/.../automation/message-many-dialog.tsx`: Send echoes the preview's people; a 409 with the words unchanged shows the list-changed line and moves focus to Preview (BR-3); in doubt (a lost answer) the doubt words and Close and check stay, focus on Close and check (challenge m1); the new promise line (BR-4); an out-of-date preview is said in words ("Preview, out of date"), not faded.
* Tests: `tests/check_fo12c_bulk.ts` (P lines), `tests/check_fo12s_automation_browser.ts` (FO-12s-f1 lines), `tests/journeys/j_36.ts` (C2: Dee joins after the preview).
* `MODULE.rows/FO-12s-f1.md` (api, web), `qa/built/FO-12s-f1.md`, `screens/R1.36-c2-preview-people/build-notes.md`.

## Build discoveries (also in `build-notes.md`; never a silent deviation)
1. The echo carries the preview's skip reasons too (`skippedAs`), not only `willSendIds`: for BR-2's fail case (skipped at the preview, consent given before Send) the server needs an honest reason to record without a migration. The key covers every person with what the preview showed (a superset of the brief's "every id and the ids shown as getting it"), so a changed echo fails the key. One field without the other → 422. The key is a plain hash, not signed: it does not stop a sender who recomputes it on purpose (they hold bulk-send and could preview again; consent, quiet and the limit still hold at the click and in the worker); see the question below.
2. The board's dimmed old preview failed axe contrast at 375/1024/1440 (opacity 0.6 and 0.75); it is now labelled "Preview, out of date" with a warning border instead.
3. `contract.ts` unchanged (no response shape changed).

## Done when (each with its test); stop after 3 tries on any one step and ask the tech lead
* Server: a join or leave after the preview → 409, no `auto_bulk_send` row; same list → 202; skipped then consented → not sent; withdrawn after the preview → skipped and counted; forged `willSendIds` → 409; same click retried → `repeated: true` with the first counts, a new click to the changed list → 409. Test: `tests/check_fo12c_bulk.ts`.
* Dialog: list-changed line and focus; words changed → today's line; doubt → doubt words; new promise line, old one gone; Close and check lists the send; keyboard only; axe at 375/1024/1440. Test: `tests/check_fo12s_automation_browser.ts`; J-36 C2 `tests/journeys/j_36.ts`.
* qa's `tests/qa/probe_r1_36_preview_people.ts` QA-895 line passes.

## Checks and results (cloud lane copy, isolated copies only, never :4400; live AI off, US$0)
* `tsx tests/check_fo12c_bulk.ts`: 47 passed, 0 failed, exit 0 (at 5dc4eeb and at 028848c).
* `tests/check_fo12s_automation_browser.ts` at 028848c: 68/68 twice on fresh isolated copies (rt_f1b :4683, rt_f1c :4685), exit 0 (67/67 at 5dc4eeb).
* `tests/journeys/j_36.ts`: 31/31 twice on fresh isolated copies (rt_j36 :4682, rt_j36b :4684), exit 0. Walk by screens at 1440 px: j_36 C2 and the browser check walk Leads › Message many › Preview › (a lead joins) › Send refused › Preview again › Send › results › Sales › Message many.
* `tests/qa/probe_r1_36_preview_people.ts` on qa36p :4473: QA-895 line PASS (409 PREVIEW_AGAIN, Mo gets nothing); its QA-894 line still FAILs, a separate known bug outside this row (#5420 Q2).
* `tests/qa/check_qa_r1_36_walk.ts` on qa36 :4472: 24/24, exit 0. `check_pf19r_every_sender.ts`: 23/0. `check_pf28_inputs.ts` on :4487: 51/51.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (513 suites); per `/next` §4 only the suites reading the touched files were run (above); the PR's check runs the rest.
* `typecheck.mjs` (NODE_OPTIONS 12288, as CI): no new type errors (15 known). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.

## Review
* Round 1 at 5dc4eeb: reviewer Approve (0 Important, 2 Nit, 1 Pre-existing; journey score 9.5/10), breaker Approve (0 Blocker, 0 Major, 2 Minor). Taken in 028848c: the key's limit said honestly; the list-changed line scrolled into view at 375 px (new check line). Not taken, with reason: the doubt words after a lost answer and a 409 (concept r2 BR-3, challenge m1); `previewCount` is the click's count (pre-existing on main).

## On the demo
Sales › Leads › Message many (http://localhost:4400 once merged): write words, Preview, add a lead to the same list in another tab, press Send: the dialog says the list changed, focus on Preview; Preview again shows the new person; Send goes only to those it names.

Cost: US$0 (no model call, local email adapter). Context share: about a fifth of the session.

## Questions
None for the founder. For the tech lead:
1. Discovery 1 (`skippedAs` beside `willSendIds`) is the only shape beyond the brief; recommend keeping it (honest skip reason, no migration).
2. Sign the preview key (HMAC with a server secret) so a sender cannot widen the echo on purpose? Recommend a later small row, not this PR: the sender already holds bulk-send and could preview again, and every consent check still runs; main had the same gap.
3. `previewCount` stores the click's count, not the preview's, so the results cannot show "the preview said N" (AG-2-91 rule 7); recommend a later row.
4. #5481 holds the same four concept files (copied here unchanged, as the brief asked): merge or close it so they do not land twice.

Completes: R1.36

Duplicate check: fresh fetch, origin/main 215294434 at 7 Dec 00:1x IST; searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-12s-f1 is the row, nothing built), the 32 open PRs by title and by files (`automation/bulk`, `message-many-dialog`, `check_fo12c_bulk`, `check_fo12s_automation`, `j_36`, `probe_r1_36`): only #5481 (this item's concept and brief, records only), main's `bulk/service.ts` (key = words and filter only) and `qa/BUGS.md`; none.
Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowRAcy6NzqWU11jQts
