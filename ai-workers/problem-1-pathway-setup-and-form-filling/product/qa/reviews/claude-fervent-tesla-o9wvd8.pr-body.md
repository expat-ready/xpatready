Title: runtime: QA-866 — an upload that ends no longer closes the line menu a person has open (j_70 CS-D7 W2, C6.4 / CS-D7)

**QA-866 (Major, j_70 red 3 nights; Lead 45's brief, runtime lane).** Product fault, proven. No test was changed to make it pass. No migration, no shared contract.

## Explainer
What changed: `web/src/runtime/checklist.tsx`. When a line's upload or request ends, the line still hands focus back to its own ⋯ button (review M1, WCAG 2.4.3). It now does that only while focus is still in that line or nowhere (the page). If the person has meanwhile opened another line's menu, focus stays there.
Why: the hand-back ran whatever the person was doing. It moved focus from the open menu of line A to the ⋯ of line B, whose upload had just ended. A non-modal Radix menu closes when focus leaves it, so the menu closed under the person's pointer. j_70 uploads two files, then opens the passport line's menu as soon as the second file is in the database. The browser is still refreshing the panel at that point (about 0.3 s, every case query the upload invalidates), and the hand-back lands after the menu opened.
Proof (trace of a local recorded walk on the code without the fix, `walk.mjs j_70`, run 2 of 2 red, 21/29): the ⋯ click succeeds at +11 405 ms. The screen frame at +11 420 ms shows the passport line's menu open with "Document flags…". The frame at +11 593 ms shows it closed, with the focus ring on the **Proof of fee payment** line's ⋯ (the second upload). No request was sent between those two frames. The nightly's message "locator.click: Timeout 30000ms" (47732223162, walks batch 3) is the same step: the menu item it waited for had gone.
What could break: focus after an action chosen from a line's own menu still returns to that line's ⋯ (focus is in that line, or on the page once the menu closes). Dialog closes keep their unconditional hand-back.

## Plan
1. Read the walk, the panel and the nightly log; reproduce under the walks recorder (done: 1 of 2 red on the code without the fix).
2. Prove the mechanism from the trace frames (done, above).
3. Fix in `LineRow`: `backIfHere` for the hand-back after an upload (`follow`) and after a request (`run`) (done).
4. `tests/check_qa866_upload_menu_focus.ts`: holds line 1's upload answer at the network until line 2's menu is open, then releases it. No sleeps: it waits for the line to be received, then for no request in flight, then one frame and task (done).
5. j_70 three recorded walks locally; walks on GitHub; reviewer.

## Done when; stop after 3 tries on any failing step
* j_70 29/29 three runs in a row locally (`walk.mjs j_70`, the walks recorder) and on walks (GitHub).
* `check_qa866_upload_menu_focus.ts` F1 passes with the fix and FAILS without it; F2 (focus with nobody elsewhere still comes back to ⋯) passes both ways.

Mutation: QA-866 guard removed from the upload's hand-back (follow: backIfHere → back in checklist.tsx) -> tests/check_qa866_upload_menu_focus.ts F1 fails

## Checks and results
* `check_qa866_upload_menu_focus.ts` on fresh isolated copies, head 066e5633f: with the fix 6/6, exit 0; with the upload's guard removed 4/6, exit 1 (F1 FAIL `{"open":false,"expanded":"false","active":"Actions for Passport or travel document for Sample Client A"}`). Same on ae55956fd.
* j_70 recorded walks locally, without the fix: 29/29, then 21/29 (CS-D7 W2 "the line's menu has no \"Document flags…\" (menu: )"). With the fix (ae55956fd): 29/29, 29/29, 29/29, each exit 0. On the head 066e5633f, alone on the machine: 29/29, 29/29, 29/29, each exit 0. One earlier head run, started while two other browser suites ran beside it, passed every W2 step and then failed W5 at 1024 px (`page.reload: Timeout 30000ms`, machine load; a different step, the walk's own reload).
* The Documents panel's own browser suites on fresh copies: `check_csd5_preview_browser.ts` 54/54 exit 0, `check_csd6_reads_browser.ts` 19/19 exit 0. `run-suites.sh --changed` selects every browser suite (`checklist.tsx` is in the shell around every page), so the rest is left to the PR's GitHub check, as `/next` §4 says.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413 = 413).
* j_70 on walks (GitHub): not run from this lane. A cloud lane cannot start a workflow (403). Request on the PR: `/run` the walks for j_70 once it is open, or the next nightly.
* `tsc -p web/tsconfig.json --noEmit`: exit 0. eslint on `checklist.tsx`: the same 4 findings as on main (report-only, pre-existing); the new check: none.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (QA-866, j_70, "line menu", backIfHere), open PRs (none on j_70 or the Documents panel), main's code (`checklist.tsx` hand-back) and qa/BUGS.md (QA-866 only); none.
Docs read: none (no new library API; Radix's non-modal menu closing on focus outside was read from the installed `@radix-ui/react-menu` dist, `MenuRootContentNonModal`)
Card unchanged: no entry point, invariant, table or test line of the web-runtime card changes (a focus detail inside `checklist.tsx`; the new check is QA-866's).

On the demo: Cases › a case › Documents. Upload a file on one line, then at once open another line's ⋯. The menu stays open when the upload ends.
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 45%.

## The 401 in QA-866's first report
qa's local run on 5 Dec also saw a second upload's PATCH refused 401 after a `session/local` sign-in. In none of my runs did the second upload fail: the check's runs (4) plus 8 recorded j_70 walks. The only `session/local` call in j_70 after the start is W6's own Owner sign-in, at the end. **Closed as not reproduced (Lead 46, 7 Dec)**; reopened if a walk shows it again. QA-866's row in `qa/BUGS.md` says so.

## Reviews
* Round 1 (Opus, fresh context, `claude-fervent-tesla-o9wvd8.review-r1.md`) on ae55956fd: Changes. I1 (the check's waits could hang or swallow a failure) was fixed in 066e5633f: each wait now has a named 30 s limit and the `.catch` after the click is gone. N1: the mutation line now names only the upload's hand-back, and the check's header says no step holds a request. N2: the dead `isConnected` clause was dropped in 066e5633f.
* Round 2 (diff only since ae55956fd, `review-r2.md`) on 066e5633f: Approve, 0 Important.
* Later commits on this branch change only records: this body file, the review files, the comments file and QA-866's row in `qa/BUGS.md`.
* Round 3 (Lead 46: a fresh reviewer on the whole head, REVIEW.md §6) on aae6a74840: Approve, 0 Important (`review-r3.md`).
* Types red on 096d787b56 (Lead 49): the check's two request listeners used a union event name, which gave TS2769. Fixed in bbd4fc09b, test only, one literal per `p.on` call. On bbd4fc09b: `typecheck.mjs` PASS (15 known, 0 new); the check 6/6 on a fresh copy, and with the upload guard removed 4/6 (F1 FAIL). j_70 was green on GitHub walks run 47764148116 on 096d787b56; the app code is unchanged since.
* Round 4 (fresh reviewer, whole diff) on bbd4fc09b: Approve, 0 Important, 0 Nit (`review-r4.md`). The commit after it changes only this body file and review-r4.md.

## Questions for the tech lead
1. Round 1 found the same kind of focus move in three places this row does not touch (Pre-existing). Recommendation: one runtime row for all three, Minor.
   * P1: after a 401 in the middle of an upload, the sign-in card takes focus out of another line's open menu (`checklist.tsx` `focusCard`).
   * P2: the sign-in hand-back runs in every line that asked.
   * P3: the fee receipt upload's hand-back (`submission.tsx:166`).
2. j_70 on walks (GitHub): this PR's own walk plan skips j_70. `walk-plan.mjs --event pull_request` answers "changes no journey file and nothing a journey imports" (j_70 does not import web code). A lane may not dispatch a workflow (P-911). Please run `gh workflow run walks.yml --ref claude/fervent-tesla-o9wvd8 -f journeys=j_70` (also in `claude-fervent-tesla-o9wvd8.pr-comments.md`). The result goes on the PR.

Reviewer: Approve bbd4fc09b4e357f91bcb255b8c0eb58cc0e797f9

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovF5MwJQXoLQXqRENm
