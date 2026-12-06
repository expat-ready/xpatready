# Brief: /next runtime FO-12s-f1 — Message many sends only to the people its preview named (R1.36 clause 2; QA-895)

/next runtime FO-12s-f1
Item: R1.36
Model: Opus 5.5, effort: medium (P-930)
Status: ready once the Lead approves `concept.md` r2 after `challenge.md` (P-223 (4)) and answers its Q1 (one PR, recommended; the lane is the Lead's pick, runtime shown here because most of it is server) and Q2 (focus list). No app code before that.

## What (concept r2, BR-1..BR-6)
* Server: the preview key hashes the words, the filter, every id on the list and the ids shown as getting it; Send echoes `willSendIds`; the server re-reads the list and refuses any join or leave with 409 PREVIEW_AGAIN (the key check moves after the re-read); the recipients are the echoed ids still eligible (lower allowed and counted, never higher). The repeat answer stays as on main.
* Dialog, the same PR so main never says something false (challenge M3): the list-changed line after a 409 with unchanged words, focus to Preview (doubt state unchanged); the new promise line in place of "The list is read again when you press Send…"; Send sends `willSendIds`.

## Touch list
* `prototype/studio/api/src/front-office/automation/bulk/service.ts` (key, Send order, recipients)
* `prototype/studio/api/src/front-office/automation/bulk/routes.ts` (head comment: the Send body)
* `prototype/studio/web/src/modules/front-office/automation/message-many-dialog.tsx`
* `prototype/studio/web/src/modules/front-office/automation/contract.ts` (only if a shape changes)
* `prototype/studio/tests/check_fo12c_bulk.ts` (the server's existing check, new lines), `prototype/studio/tests/check_fo12s_automation_browser.ts` (new lines), `prototype/studio/tests/journeys/j_36.ts` (C2's new lines)
* `prototype/studio/api/src/front-office/MODULE.rows/FO-12s-f1.md` and `prototype/studio/web/src/MODULE.rows/FO-12s-f1.md` (row items, P-712)
Nothing else; another open PR on these files → ask the Lead for the baton.

## Done when (each with its test; stop after 3 tries on any one step and ask the tech lead)
* The server check passes a pass and a fail line each: a lead joining or leaving after the preview → 409, no `auto_bulk_send` row; same list → 202; a lead shown as skipped then given consent is not sent; consent withdrawn after the preview is skipped and counted; a forged `willSendIds` → 409; a retry of the same click → `repeated: true` with the first counts, while a new click to a changed list → 409. Exit 0.
* `tests/check_fo12s_automation_browser.ts` new lines (list-changed line and focus; words changed → today's line; doubt → doubt words; new promise line present, old one gone; Close and check lists the send; keyboard only; axe at 375/1024/1440) and `tests/journeys/j_36.ts` C2: exit 0 twice on fresh isolated copies.
* qa's `tests/qa/probe_r1_36_preview_people.ts` (#5420) passes its QA-895 line on the branch.
* `run-suites.sh --changed origin/main..HEAD` exit 0; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` not above base; reviewer and breaker (sends messages) approve the exact head.

Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac read at 06 Dec 21:56 IST; searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-12s, FO-12s-f1, J-36: FO-12s-f1 is the row, nothing built for it), the 26 open PRs by title and by files (`automation/`, `bulk/`, `going-cold`, `j_36`, `sales/leads-page`): only #5420 (qa records and `tests/qa/`, no app file), main's `front-office/automation/` and `bulk/service.ts` (key = words and filter only, l.93-94), `qa/BUGS.md` on main (QA-895 only in #5420); none.

## Do it yourself
git (branch from origin/main, push after every step), `product/tools/gh.sh` for the GitHub API (draft PR, comments), Playwright for the walks, the screen-build skill for the dialog, the screen-reviewer and screen-breaker agents. Live AI off, US$0. Never label, mark ready or merge; a refused step is quoted, never worked around.
