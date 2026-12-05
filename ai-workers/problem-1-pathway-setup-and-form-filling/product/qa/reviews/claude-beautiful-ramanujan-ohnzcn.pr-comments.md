# PR comments for https://github.com/expat-ready/xpatready/pull/4888 (FO-7m), for the tech lead to post

## Comment 1: review round lines (one per round, as REVIEW.md asks)
Reviewer: Changes 771c64812a23825a22f9cf467fe768f10223c5cf

Reviewer: Approve b06da43408de27b2f96fff42a3e52370151369b4

Reviewer: Approve 0cb83db9ef7913e323ed8ed29fa9406cb2dd1bd4

Records only since 0cb83db9ef7913e323ed8ed29fa9406cb2dd1bd4: ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-beautiful-ramanujan-ohnzcn.pr-body.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-beautiful-ramanujan-ohnzcn.pr-comments.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-7m/review-3.md

(0cb83db is the last code commit; the round 3 reviewer approved it diff-only from b06da43, as Lead 15 allowed. No app, test, schema or pipeline file changes after it.)

Round 1's line is listed so `review-rounds` counts three rounds; its verdict was Changes.

## Comment 1b: after the merge of main (Lead 16), to post on the head
Reviewer: Approve dfed5fa6e24342f7f74746dd80c6b921ec340754

Records only since dfed5fa6e24342f7f74746dd80c6b921ec340754: ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-7m/review-merge-1.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-beautiful-ramanujan-ohnzcn.pr-comments.md

Merge of main (asked for by Lead 16; the PR conflicted).
* Conflicts: `web/src/modules/client-money/area.tsx` and `routes.tsx`. Both sides are kept, main's "To move" item and route first, then FO-7m's "Monthly check".
* The reviewer approved the merge diff with 0 Important and 0 Nit (`screens/FO-7m/review-merge-1.md`). The code was approved before at 0cb83db (round 3).
* Checks on dfed5fa, each exit 0:
  * check_fo7m_monthly_check 35/0;
  * fo7a_money_schema 122/0;
  * pf12_walls 110/0;
  * prisma_schema 8/0;
  * fo7t_to_move 49/0;
  * fo7mv_move_list 45/0;
  * fo7v_reversals 28/0;
  * pf1_module_routes 28/28;
  * check_fo7m_monthly_check_browser 16/16 and check_fo7s3b_tomove_browser 32/32, each on a fresh isolated copy;
  * web tsc and eslint clean on the branch's files.
* Main's FO-15a migration sorts before ours and touches no money table.

The builder tried to post this comment itself (`gh api …/issues/4888/comments`). It was refused: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]." So this is for the Lead to post.

## Comment 2: round 3 summary
Round 3 (Lead 15's allowance, diff-only from b06da43) approves 0cb83db: 0 Important, 2 Nit.
* The firm's today now comes from the server, never the browser (LR-138). `GET …/history` gives `today = localDate(firmZone, clock)`, the same rule the server refuses a date by.
  * Test: the API round 3 case (Toronto, then Pacific/Kiritimati). It failed before the fix.
  * Test: browser B8 (firm at UTC+14, browser at UTC−12). A mutant that puts the browser's date back fails it.
* Break m-a: the note is asked for only while the figures shown differ, and is sent only then.
  * Test: browser B7. Both of its checks failed before the fix; the stored row is now `<none>|0`.
* Runs at 0cb83db: API 35/35, browser 16/16 on a fresh isolated copy; the reviewer repeated both runs on its own copy.
* Nits, left as follow-ups:
  1. A refusal's note error is kept and can show early, after a date change or an edit back to a difference.
  2. The firm's today is read once per page load. A page left open past the firm's midnight keeps the old day. It errs on the safe side: the screen never offers a date the server refuses.

## Comment 2b: the row's pack on the tip
On a fresh isolated copy built from the branch tip dc1b9c6dc (`isolated.sh fo7m 4472`, started and stopped in the same command, local sign-in, live AI off):
* `check_fo7m_monthly_check_browser.ts`: 16/16, exit 0.
* `check_fo7m_monthly_check.ts`: 35/35, exit 0.

## Comment 3: Question for the tech lead (follow-up rows)
The Lead's answers 1-4 are recorded in the PR body. These items are left open, written in `screens/FO-7m/break-report-2.md` and `review-2.md`/`review-3.md`. A row for each, or "accepted"?
* m-b: the TOO_LARGE message blames each amount even when only the difference overflows.
* m-c: the refusal shows "CAD -5.00", while the table shows "−CAD 5.00".
* m-d: the history shows two date styles, and the saved day is the browser's.
* m-e: "Saved by" is hidden below 1024 px.
* m-f: the staff name is read live, so a later rename changes past checks.
* m-g: the arrow keys switch tabs at once and drop a typed figure.
* m6: the history shows only the first 50 checks (no "more" button).
* Round 2 Nits N2 (the browser test only checks that "Saved by" is not empty) and N3 (one DW4 clause compares a read with itself).
* Round 3 Nits 1 and 2 (above).
* The zone tests (`check_fo7m_monthly_check.ts` round 3 case, browser B8) do not undo firm A's zone setting if they fail partway. The next run stops with a clear message, never a wrong result.

Hand-over: code head 0cb83db9ef7913e323ed8ed29fa9406cb2dd1bd4 on branch claude/beautiful-ramanujan-ohnzcn; the branch tip is the records commit that adds this file (records only after 0cb83db).
* Done:
  * FO-7m, the whole row (steps 1-5);
  * rounds 1-3: round 1 Changes, all fixed; rounds 2 and 3 Approve;
  * the breaker: round 2 Approve, nothing Major;
  * the Lead's two round 3 fixes, each with a failing test first, and a mutation for each;
  * API 35/35 and browser 16/16;
  * the PR body (`pr-body-check.py` PASS with the `size: exception` label);
  * every record committed and pushed;
  * the row's pack on a fresh copy from tip dc1b9c6dc: browser 16/16 and API 35/35, both exit 0.
* Left:
  * the Lead posts comments 1-3 and the body;
  * the Lead reads the money diff (migration `20261204070000_shared__fo7m_monthly_check`);
  * mark ready, CI green, then the label `review: approved`.
* Not re-run at 0cb83db: the neighbour suites (last green at b06da43; round 3 touches only the monthly-check files) and the API `tsc` (out of memory in this container).
* Next step for the new lane:
  1. Pull the branch.
  2. Run `zsh ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tools/isolated.sh fo7m 4472 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tools/isolated.sh fo7m 4472 stop' EXIT && npx tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_fo7m_monthly_check_browser.ts 4472 xr_studio_fo7m`.
  3. Run `npx tsx --tsconfig api/tsconfig.json tests/check_fo7m_monthly_check.ts` from studio/.
  4. Put both exit codes on the PR, then answer any CI result or Lead comment on #4888.

Hand-over (after the merge, 13:5x IST): the merge of main is dfed5fa6e24342f7f74746dd80c6b921ec340754.
* Conflicts: area.tsx and routes.tsx; both sides kept.
* Reviewer: Approve on dfed5fa (review-merge-1.md).
* Every suite is green on dfed5fa; see comment 1b.
* Only records follow dfed5fa.
* Left: the Lead posts comment 1b, then marks the PR ready, and labels it once CI is green.

## Restamp (4 Dec, FRESH lane on the new account, after Lead 18's read of aef6d29)

Reviewer: Approve aeb5169d359a6bb8523caa3db5957204b0823147

Diff-only re-review (`screens/FO-7m/review-restamp-1.md`): 0 Important, 0 Nit. Merge eb55a01aa2 is a pure merge of main (FO-7m's files unchanged; area.tsx and routes.tsx keep both sides). Commit aeb5169d35 git-mvs the migration to `20261204180000_shared__fo7m_monthly_check` (main's newest 20261204090000) and renames the stamp in the header rollback line, service.ts comment, MODULE.rows/FO-7m.md and the PR body; SQL body unchanged. migration-slots PASS, additive PASS, check_fo7m_monthly_check.ts 35/0, check_fo7m_monthly_check_browser.ts on isolated copy fo7m:4472 16/16, pr-body-check PASS. The commit after aeb5169d35 adds only records (this file and the review).

Hand-over (restamp): code head aeb5169d359a6bb8523caa3db5957204b0823147, Reviewer Approve on it; branch tip is the records commit after it. Next: the Lead reads the records-only diff, marks ready and labels (the lane cannot: gh pr ready is GraphQL, refused).

## Sweeps fix (5 Dec, for Lead 21's 05:2x IST ask: fast red, 2 sweeps)

Reviewer: Approve e7c52cd2889258082b301716f34ba04c15f414a9

Diff-only re-review of aeb5169d35..e7c52cd288 (`screens/FO-7m/review-sweeps-1.md`): 0 Important, 0 Nit. f0ca6d39dd is a clean merge of origin/main (re-merging gives the same tree; none of FO-7m's files change). e7c52cd288: (1) check_aud_values (QA-594): the money_monthly_check.saved audit passes `before: null` and the saved check as `after`, as refunds.ts does; (2) check_bk2_fold_outs (BK-2): the Advanced section uses the shared FoldOut; (3) migration git mv 20261204180000 -> 20261204235400_shared__fo7m_monthly_check, because main's newest is now 20261204190000_audit__aud1c_chain_check; the SQL body is unchanged. Lane checks on e7c52cd288: static-sweeps.mjs --base origin/main exit 0 (18 PASS); migration-slots PASS; typecheck.mjs PASS (no new type errors); check_fo7m_monthly_check.ts 35 passed 0 failed; check_fo7m_monthly_check_browser.ts on isolated copy fo7m:4472 16/16; pr-body-check PASS. Try 1 of 3.

Hand-over (sweeps fix): code head e7c52cd2889258082b301716f34ba04c15f414a9 (Reviewer Approve); the branch tip is the records commit after it (this file and review-sweeps-1.md only). Next: the full check on the head; if main gains a newer migration first, restamp again after main's newest.

## Fast-job guards fix (5 Dec, for Lead 21's 06:2x IST ask: pr-suites part 4 usage line, fast red)

Reviewer: Approve 03436b06c9fe15f5840ced33481eb43ba2b58e07

Diff-only re-review of bd777643c8..03436b06c9 (`screens/FO-7m/review-ciguards-1.md`): 0 Important, 1 Nit. Changes: (1) the browser suite's usage line drops `--ttl 30`, so run-suites.sh reads it (pr-suites part 4); (2) flaky-guard (LR-151): the four `waitForTimeout` calls become waits on what the page shows (animations finished, the refusal words, the third saved row); checks() is still asserted from the database; (3) utc-day-check (LR-138): `// utc-day:` reasons on dayBefore and lastMonthEnd in contract.ts. Their `today` comes from the server as localDate(firm zone, clock.now()), and UTC is only calendar arithmetic. Nit N1, left as a follow-up: `settled()` waits for every animation, so a never-ending one (a spinner or pulse) on screen at lines 99 or 179 would hang the suite; nothing loads there today. Fast-job commands run locally on 03436b06c9: push-guard, mergify scopes, migration-slots, route-has-screen, static-sweeps, own-migration guard, flaky-guard, check-docs, decision-impact, clauses, graph, count-any, utc-day-check, select-suites, spd-2, workflow security, ci-and-lists, suite-exit, live-ai-off, engine-hardcode, gate-b, port contracts: all ok. Exception: check-works-set.mjs fails 1 self-test identically on a clean origin/main worktree, so it is pre-existing and not this PR. run-suites.sh --only both FO-7m suites: PASS (35/0; 16/16 on an isolated copy). pr-body-check PASS. Try 1 of 3 for this ask.

Hand-over (fast-job guards): code head 03436b06c9fe15f5840ced33481eb43ba2b58e07 (Reviewer Approve); the branch tip is the records commit after it (this file and review-ciguards-1.md only). Next: ci, fast and pr-suites on the head. If main gains a migration after 20261204190000 first, restamp again.

## Batch 5035 failure fix (5 Dec, for Lead 24 via the Founder desk; review round 1 of at most 2)

Reviewer: Approve 09e4145113196d5d3c8726f8ed1b5f10b726e44f

Diff-only re-review of 1ebe58fa34..09e4145113 (`screens/FO-7m/review-batch5035-1.md`): 0 Important, 0 Nit. Merge-queue batch #5035 (run 47464236135, shard (1), job 145498162744) failed `check_fo7s5_statements_browser.ts` at "FO-7s5 K: Escape closes the panel and focus returns to "Send statement…"". Root cause: Radix FocusScope 1.1.12 returns focus in a setTimeout(0) after the panel unmounts (index.mjs:87-98), and the check read document.activeElement as soon as the panel detached. Fix: the check waits up to 5 s for focus on the opener (as check_aud4s does), then asserts the exact button; it still fails if focus does not return. No app bug: Panel's onCloseAutoFocus focuses `opener.current`, which stays mounted. This PR's own changes do not touch statements, controls or the party page. The merge of origin/main is pure. Checks: run-suites.sh --only check_fo7s5_statements_browser.ts 30/30, three lane runs plus one reviewer run, on isolated copies; flaky-guard ok; static-sweeps exit 0; migration-slots PASS; pr-body-check PASS (adds "Batch failures covered:").

Hand-over (batch 5035): code head 09e4145113196d5d3c8726f8ed1b5f10b726e44f (Reviewer Approve); the branch tip is the records commit after it (this file and review-batch5035-1.md). Next: requeue. The reviewer leaves it to the Lead (REVIEW.md §6) whether this diff-only check after an Approve counts as a round.
