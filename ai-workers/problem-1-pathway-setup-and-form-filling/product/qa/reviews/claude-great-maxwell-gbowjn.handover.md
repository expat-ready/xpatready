# Hand-over: PF-4ps part (c), branch claude/great-maxwell-gbowjn (screens lane, 6 Dec)

State at hand-over: code commit e72e34a34 pushed (panel, inbox, test, card rows); PR body pushed (the qa PR opener opens it).
* Done: `web/src/modules/platform/client-access/{panel,contract,copy}`, embed in `web/src/runtime/clients.tsx`, `DemoInbox` platform mail in `web/src/runtime/link-page.tsx`, `tests/check_pf4ps_access_panel_browser.ts` 36/36 on a fresh copy (`isolated.sh screens_pf4ps 4581 start --ttl 30 PLATFORM_IDENTITY=local`), tsc, graph, count-any clean.
* In flight when handed over: run-suites `--only` the 24 directly-selected suites + check_csk1s_clients_browser.ts; Opus reviewer (writes `screens/R1.62/review-pf4ps-c.md`) and breaker (`screens/R1.62/break-report-pf4ps-c.md`) on e72e34a34. Those files are uncommitted on the old copy: if absent on the branch, re-launch both on the head.
Next steps for the new lane:
1. Run the two mutations named in the PR body (panel key filter removed; PORTAL_LINK removed) and replace "planned, not yet run" with results.
2. Fix every Important / Blocker / Major with a fail test; post `Reviewer: <verdict> <full head SHA>` after each round (worse of reviewer and breaker); diff-only round 2.
3. On Approve: `gh pr ready`, label `review: approved`, subscribe to PR activity; answer Copilot.
4. When the PR is open: close draft #3771 with a comment pointing to it.
Notes: the Suspend field shows the field's own "This is required." before the server is asked (test accepts it or the server's "Give a reason."). The bare `runtime_case` fixture uses `session_replication_role = replica` (as check_a24). Lead: Lead 37.

## Breaker round 1 (e72e34a34): Changes (report `screens/R1.62/break-report-pf4ps-c.md`)
* **M1 Major, fix first:** a reason of 201-300 characters → 500 on Suspend, Revoke, Restore, End sessions (the audit port caps text at 200, `ports/audit.ts:18`; PF-4pw's reason rule allows 300, `staff/service.ts:45`). In (c): set the panel's reason `maxLength` to 200 and add a fail check (201 characters cannot be typed; the panel keeps the reason on any server error). The server mismatch is PF-4pw's merged code: a "Question for the tech lead" for a runtime follow-up row (cap the rule at 200, or the audit line truncates), not this PR's files.
* Minors m1-m11 in the report: answer each once in the PR (fix or reason). Worth fixing here: m1 focus after an action (return focus to the panel heading or the new main button), m4 show the server's field words (drop the textarea's `required` so the server answers), m5 single-line input for the reason, m9 copy.
* Post `Reviewer: Changes e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15` on #5371 unless the reviewer's round-1 file shows otherwise (worse of the two); the reviewer's result had not arrived at hand-over: re-launch it on the new head if `screens/R1.62/review-pf4ps-c.md` is missing.
* Draft #3771: a lane may not close a PR (P-911); pointer comment posted, close requested in `qa/reviews/claude-great-maxwell-gbowjn.pr-comments.md`.

## Reviewer round 1 (e72e34a34): Changes (`screens/R1.62/review-pf4ps-c.md`)
* **I1 Important:** a double click on Resend sends two POSTs (two emails, invitations 1 → 3); Invite's second POST shows a red 409 after success. Fix: a synchronous in-flight `useRef` guard in `start` and the confirm handlers, cleared in `onSettled`; add a fail/pass check (double click on Resend adds exactly one invitation). Same root as the breaker's m2.
* 3 Nits and 1 Pre-existing in the file: answer each once.
* Round 1 verdict line posted on #5371: `Reviewer: Changes e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15`. Round 2 reads only the diff since e72e34a34 (P-277).

## Suites (`run-suites.sh --only`, the 24 suites that read the touched files + check_csk1s_clients_browser.ts, on e72e34a34 + records)
* 24 PASS, 1 FAIL: **`check_bk2_fold_outs.ts`**: "every element with aria-expanded shows FoldArrow or is a listed exception". Cause: the panel's history "Show all" button (`panel.tsx`, `data-show-all`, `aria-expanded`) has no FoldArrow. Fix: add the shared FoldArrow to it (as the other fold-outs), then re-run that suite. A code cause, so it is fixed in the same round-2 push as I1 and M1.
* PASS: check_csk1s_clients_browser 33/33, check_bk3_client_browser 75/75, check_bk3_links_browser 56/56, check_bk4b_handoffs_browser 45/45 (the inbox suites), check_bk3_frame_browser 431/431, check_pf1_module_routes 28/28, the web-wide static checks.

## Round 2 (6 Dec, new lane, 12:57 IST)
Code ff89d9c098: I1 in-flight guard, M1 cap 200 + reason kept on failure, fold arrow on Show all, m1 focus, m4, m5, N3. check_pf4ps 42/42 on a fresh copy; check_bk2_fold_outs 16/16; tsc, graph, count-any clean. Reviewer Approve ff89d9c098 (N4, N5 Nits), breaker Approve ff89d9c098 (r2-m1..m3 Minors); answers and the staged Approve line in the comments file. Focused suites (9 that read the touched files) running at hand-over; result below when in. Next: the Lead syncs the PR body from the body file, posts the Approve line on the branch head, marks ready, labels, closes #3771.
Suites on ff89d9c098 (`run-suites.sh --only`, the 9 that read the touched files; `--changed` selects every browser suite, so CI runs the rest): all PASS, exit 0 — aud4s 63/63, bk3_frame 156/156, csk1s 33/33, pf1_module_routes 28/28, bk2_fold_outs_browser 51/51, bk3_client 75/75, bk3_links 56/56, bk4b_handoffs 45/45, c616_privacy 50/50. Ready for the Lead's steps (13:07 IST).

## Afternoon (6 Dec, switch postponed to ~17:30)
14:2x IST: both mutations run on ff89d9c098 and reverted (key filter removed → 39/42 exit 1; inbox link removed → B1 times out, exit 1); PR body file updated. No conflict with main (merge-tree clean), draft checks green (guard, pr-rules, lint, CodeQL). Nothing open on the lane's side: Approve staged in the comments file; the Lead's steps unchanged (sync body, post Approve on the branch head, ready, label, close #3771).
