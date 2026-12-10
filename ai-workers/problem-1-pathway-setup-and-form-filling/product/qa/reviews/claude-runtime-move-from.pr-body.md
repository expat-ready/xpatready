Changed shared contract: POST /api/platform/emails/:id/move takes an optional `from` record in its body; /unfile takes optional `?fromKind=&fromId=` (additive). No migration.

## Explainer
What changed: when someone moves or un-files an email from a record's Emails section, the screen now tells the server which record it saw the email on (`from`). If the email has left that record since the page was opened (a colleague moved or un-filed it, or another tab did), the server answers "Changed" (409 CHANGED) and changes nothing: no move, no audit line. Without `from`, the routes behave exactly as before.
Why: #6107's breaker finding N1 (Pre-existing, LR-133): the routes moved an email from wherever it was now, so a stale screen could move it a second time from a colleague's record. R1.52-F3's screen covered this with a re-read just before sending, which left a gap of one request and could not tell on a long list.
What could break: (1) A caller that already sends some other field still gets 422 (the bodies stay strict). (2) Un-file reads `from` from its query (`?fromKind=&fromId=`, both or neither; none is fine), never a body. (3) The screen no longer re-reads the record's emails before acting; the stale case is the server's 409 CHANGED, which the screen already showed in the same words ("This email was moved or un-filed after this page was opened…").

## What and why
Row R1.52-F3b (item R1.52, Connected mailbox), from Lead 79 on #6107; LR-133.
* `api/src/platform/messages/mailbox/sync/unmatched.ts`: `MoveBody` gains `from: MailRecord.optional()`; new `UnfileQuery = { fromKind?, fromId? }` (both or neither, else 422). After the email is read (and the person's rights are checked as before), a `from` that is not where the email is filed → `changed()` (409 CHANGED), before anything is written. The ids compare in any letter case. Un-file now checks a malformed id before the body (the one 404), as Move does. The in-transaction guard (`updateMany ... where filedKind, filedId`) is unchanged, so a change between the read and the write is still CHANGED.
* `inbox-routes.ts`: the unfile route passes its query to the service.
* `web/src/modules/platform/mailbox/refile.tsx`: Move sends `from: record` in its body, Un-file `?fromKind=&fromId=` (the record the section belongs to); the read-before-write `stillOn` check is removed (the server now guards it).
* `tests/check_r152f3_refile_browser.ts`: M5 expects the one refresh; two F3b lines read the requests' `from`.
* `tests/check_pf19mi_inbound.ts`: F3b checks (stale `from` → CHANGED, nothing moved, no line; malformed → 422; right or none → today's behaviour), and H1 proves the unfile route hands the body to the service.

## Plan
One S PR: service and route, the screen's call, one check; then the reviewer.

## Done when
- a check posts a move with a stale `from` and gets 409 CHANGED with nothing moved and no mail.refiled line: `check_pf19mi_inbound.ts` "PF-19mi F3b fail (R1.52-F3b)" (Move with another record, Move with the right id of another kind, Un-file with another record).
- with the right `from` or none, today's behaviour holds: "PF-19mi F3b pass" (right `from` in upper case moves, then a move with no `from` moves back; one mail.refiled line each), and every existing M1, R2, U1, P1-P3, A1 line unchanged.
- the screen sends `from`: `check_r152f3_refile_browser.ts` "R1.52-F3b M5" and "R1.52-F3b U3" read the Move and Un-file requests' `from` (the lead the page shows); M2 and U3 (a stale screen after a colleague's move is refused with the panel's words, nothing changed) now pass through the server's 409, with the client re-read removed.
- `ci` exit 0; the reviewer's `Reviewer: Approve <full sha>`.
- stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- `run-suites.sh --only "check_pf19mi_inbound.ts check_r152f3_refile_browser.ts"`: check_pf19mi_inbound PASS 147 passed, 0 failed (the three F3b lines and H1 PASS); check_r152f3_refile_browser on a fresh isolated copy PASS 21/21, exit 0 (dcddfa95e8).
- Try 1 of the browser check failed once (M5 counted the screen's removed read before the write: `listReads` 1, wanted 2); M5 now expects the one refresh and reads the Move request's `from`; U3 reads the Un-file request's `from`.
- `run-suites.sh --changed origin/main..HEAD` selected every browser suite (`inbox-routes.ts` is reached from the shell around every page), so per /next §4 this lane ran the touched files' suites above; the PR's GitHub check runs the rest.
- `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base, exit 0.
- `tsc` (web): exit 0. `tsc -p api/tsconfig.check.json`: no error in the touched files (the errors it prints are in other, untouched checks on main).

- CI round 1 (ebcbc156, `parts (2)`): `check_pf28_inputs` FAIL `["POST /api/platform/emails/:id/unfile missing → 404"]`. Cause in this PR: Un-file's new body had no required field, so PF-28's `{}` probe reached the random-id lookup (404, which the rule does not accept). Fix: Un-file's `from` moved to the query (judged by the query probe: an unknown field 422), no allow-list change (its ceiling is the Lead's). After: `check_pf19mi_inbound` 147/0, `check_pf28_inputs` 52/52, `check_r152f3_refile_browser` 21/21, all exit 0; `tsc` clean in the touched files.

## Mutation
Without the `from` guard in the service (the two `if (from && !this.filedAt(e, from)) changed();` lines removed), the F3b fail lines fail: `check_pf19mi_inbound` exit 1, "PF-19mi F3b fail (R1.52-F3b)" FAIL with `["none","SAME_RECORD",…]` (the stale Move went through). Restored, PASS again.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("from", "F3b", "expected from"), open PRs (R1.52, move, unfile), main's `unmatched.ts` (`MoveBody` has only `record`) and qa/BUGS.md; none (the row's own Lead 90 check found the same).

## On the demo
:4400 → sign in as the Owner → a lead with a filed email → Emails → open a thread → Move… or Un-file: as before. To see the guard: open the same lead in two tabs, move the email in one, then try Move or Un-file in the other: "This email was moved or un-filed after this page was opened. Nothing was changed".

## Cost and context
US$0: no model call. Context: about 35% of this lane's window.

## Review
- Round 1 (fresh screen-reviewer): to run.

## Questions
- None.

Docs read: none (no new library API; zod's `.optional()` and `strictObject` as already used in this file)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJq6qgknQMdEY1MoL1G
