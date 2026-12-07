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
* `check_qa866_upload_menu_focus.ts` on fresh isolated copies: without the fix 4/6 (F1 FAIL `{"open":false,"expanded":"false","active":"Actions for Passport or travel document for Sample Client A"}`); with the fix 6/6, exit 0.
* j_70 recorded walks locally, without the fix: 29/29, then 21/29 (CS-D7 W2 "the line's menu has no \"Document flags…\" (menu: )"). With the fix: RESULTS_PENDING.
* `tsc -p web/tsconfig.json --noEmit`: exit 0. eslint on `checklist.tsx`: the same 4 findings as on main (report-only, pre-existing); the new check: none.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (QA-866, j_70, "line menu", backIfHere), open PRs (none on j_70 or the Documents panel), main's code (`checklist.tsx` hand-back) and qa/BUGS.md (QA-866 only); none.
Docs read: none (no new library API; Radix's non-modal menu closing on focus outside was read from the installed `@radix-ui/react-menu` dist, `MenuRootContentNonModal`)
Card unchanged: no entry point, invariant, table or test line of the web-runtime card changes (a focus detail inside `checklist.tsx`; the new check is QA-866's).

On the demo: Cases › a case › Documents. Upload a file on one line, then at once open another line's ⋯. The menu stays open when the upload ends.
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 45%.

## The 401 in QA-866's first report
qa's local run on 5 Dec also saw a second upload's PATCH refused 401 after a `session/local` sign-in. In none of my runs did the second upload fail: 3 runs of the check plus RUNS_PENDING j_70 walks. The only `session/local` call in j_70 after the start is W6's own Owner sign-in, at the end. Recommendation: close the 401 part as not reproduced, and reopen it if a walk shows it again.

## Questions for the tech lead
None.

Reviewer: REVIEW_PENDING

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovF5MwJQXoLQXqRENm
