Title: screens: IR-15 — the app's own confirm dialog in place of the browser's confirm

**IR-15 (Lead 44, `design/second-track-IR-rows-2026-12-07.md`; second track), screens lane.** Taken at Lead 52's option 1 on #5718 while L-11u waits on L-11a PR 2. Live AI off, US$0, no priced button pressed, no migration, no schema, no API change. It stays unlabelled until its own qa walk passes and the Lead labels it.

## Hand-over
* Taken over 7 Dec ~19:2x IST by a fresh screens lane (session_0193mKotcHWZiZzhkqnA65Hd, Lead 52's brief via Founder desk 4) from session_0193mKox1we7rKCZMpNoJv32 (stopped at its context bar).
* Done since 23340fab7c: the `asking()` mutation run (fails as expected, line below); the Lead's answer on the client-money panels (keep them; one test per panel: steps M, C and D of the IR-15 check, 15/15); review round 2, diff-only (see Review).
* Next: the Lead posts the staged `Reviewer:` line, walks qa and labels. The Lead reads the client-money diff after merge (P-823).

## Lead 57's three reds on c6ce67ebca (#5775, comment 7499075782)
1. **PF-113 B3** (`check_pf113_maintenance_browser.ts`): when the maintenance page took the focus, the help panel underneath read that as a close and asked "Discard your message?". IR-15's dialog opened outside the inert app, kept the focus and hid the page from screen readers. Fixed in the app: `holdConfirms(shown)` in `maintenance-page.tsx` holds `confirm-dialog.tsx` while the page shows. An open question is answered no, which keeps the typed work, and a new one is not asked. Run here: 31/31, exit 0.
2. **walk j_20 W9/W10**: on CI at c6ce67ebca, W9 found one active individual case in the Sample firm, so the lower plan with a limit of 0 was refused (409 DOWNGRADE_CONFLICTS) and W10 followed from it. IR-15's only change to j_20 is the confirm answering (`autoConfirm`). The same walk passed on CI at 5246325321, with identical IR-15 code and the older main. Run here on this head: 66/66, exit 0. The push re-runs it on CI.
3. **types** (TS2835): the 23 test imports of `./lib/confirm-dialog` now carry `.ts`, as the other test imports do. `product/tools/typecheck.mjs`: exit 0 ("no new type errors", web 0, api 15 known).
Also run on this head: `check_ir15_confirm_dialog_browser.ts` 15/15, exit 0; web `tsc --noEmit` exit 0.

## Explainer
What changed: every "Discard …?" and "Remove …?" question the browser asked with `window.confirm` (a grey box the page cannot style, with OK and Cancel) is now asked in the app's own dialog: the question as its title, a plain second line where there is one, and buttons that say what they do ("Keep editing" / "Discard", "Keep it" / "Remove link", "Stay" / "Close anyway"). One host is mounted once in `main.tsx`; code asks with `askConfirm(...)`, which answers yes or no. Focus starts on the safe button, so Enter never throws work away; Escape or a click outside means no; focus goes back where it was.
Why: the investor-ready audit (#5503) found the browser's box breaks the app's look in a demo; the brief asks for one accessible dialog.
What could break: a close that asked synchronously now waits for the answer, so a panel stays open until the person answers (same result, one tick later). Browser checks that answered the native box with `page.on("dialog")` now answer the app's dialog (`tests/lib/confirm-dialog.ts`); a check that closed a panel with typed work and no handler (relying on Playwright's silent "no") would now meet an open question: none found by search, the ready PR's full check runs every suite.
Found and fixed while building: the Escape that answers "no" could also reach the panel underneath (Radix may count the separate panel tree as the top layer), which then asked again (1 in 4 tries). The question now answers its own Escape, and `Panel`/`Dialog` ignore a close while a question is open or was just answered (`asking()`); the IR-15 check repeats that step five times.

## Plan
1. `web/src/components/ui/confirm-dialog.tsx`: `askConfirm`, `sureOr`, `whenSure`, `onceSure`, `ConfirmHost` (Radix dialog already in use, role alertdialog).
2. `controls.tsx`: `Panel`'s `confirmClose` may answer later (`boolean | Promise<boolean>`); `Dialog`'s guard asks through the host.
3. Each `window.confirm` site converted (30 files).
4. Browser checks that answered the native box: click the dialog's buttons instead.
5. `tests/check_ir15_confirm_dialog_browser.ts`: one browser check per area.

Skipped, for a follow-up (listed as the brief asks):
* `web/src/components/workspace.tsx` (closing a workspace tab with unsaved changes): open PR #5631 (IR-8) touches it.
* `web/src/modules/system/template-page.tsx` ("← Templates" with unsaved changes): its check is `tests/check_pf120_templates_browser.ts`, on the 13's touch list (`tests/check_pf120_*`).
* `web/src/modules/platform/saas/address-panel.tsx` (the billing address before "Save and continue to Stripe") and its check `tests/check_pf5s2_billing_browser.ts`: billing and Stripe files are on the 13's touch list (review round 1 I1); reverted to main.
* The five #5518 files the brief names hold no `confirm(` on main today.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("IR-15", "confirm dialog"), open PRs (titles and the file lists of all open PRs, 7 Dec 11:3x UTC: only #5631 touches a file with a confirm), main's `web/src` (no shared confirm dialog; `session-watch.tsx`'s alert dialogs are its own) and qa/BUGS.md; none.

## Done when
* `tests/check_ir15_confirm_dialog_browser.ts`: S the scan finds `window.confirm(` only in the three skipped files; P platform (Ask for help): an alertdialog, focus on Keep editing, axe clean, Enter keeps, Escape is no (5 of 5), the X then Discard closes and sends nothing, the browser's confirm never called; F front office (Add a lead): question with its second line, Keep editing keeps, Discard saves no lead, focus back on Add a lead; M client money (Record payment): Close asks, Keep editing keeps the amount, Discard records nothing; C client money (Use a credit note): Escape asks "Discard this credit note?", Keep editing keeps the amount and issues nothing, Discard issues no credit note; D client money (Record trust deposit): Close asks "Discard this deposit?", Keep editing keeps the amount and records nothing, Discard records no deposit (C and D: the Lead's one test per client-money panel, #5775). 15/15 (11/11, 3 runs in a row, on 8283799ca2; 15/15 with C and D at this head).
* The other areas are proven by their own checks, changed to answer the app's dialog: Content side (`check_b106_gates_browser.cjs`, `check_forms_b81_browser.cjs`, `check_g1_source_register_browser.cjs`, `check_g4_tests_tab_browser.ts`), runtime case (`check_csdl3_milestones_browser.ts`), front office (`check_fo13s_*`, `check_fo3st2_*`, `check_fo3v_*`, `check_fo4al_*`, `check_fo4p2b_*`, `check_fo9s_*`), client money (`check_fo7s3a_*` ×3), platform (`check_pf114_*`, `check_pf13_*`, `check_pf18s_*`, `check_pf22s_*`, `check_pf31_*`, `check_pf6_*`), journeys J-20, J-45, J-46, J-50.
Mutation: the `<ConfirmHost />` mount removed from main.tsx -> tests/check_ir15_confirm_dialog_browser.ts fails (no question opens; the walk stops, exit 1)
Mutation: `if (asking()) return;` removed from controls.tsx (Panel and Dialog) -> tests/check_ir15_confirm_dialog_browser.ts fails (the Escape that answers the question also reaches the panel, which asks again: "Escape on the question is no (5 of 5)" left 4, 14/15, exit 1)
Mutation: the `holdConfirms(shown)` line removed from maintenance-page.tsx -> tests/check_pf113_maintenance_browser.ts fails (B3: tabInside false, pageNotHidden false, then the return step times out; exit 1)
Mutation: the question's focus return (`onCloseAutoFocus`) removed -> tests/check_ir15_confirm_dialog_browser.ts fails (focus lands on the page body: 9/11, exit 1)
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
* `tsc --noEmit` (web): exit 0. eslint on the 33 changed files: 45 problems before, 45 after (all on main already, none new).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged.
* `run-suites.sh --changed` selects every suite (`controls.tsx` and `main.tsx` are shared); per `/next` §4 the suites of the files touched ran here by their usage lines (`run-suites.sh --only`, on 8283799ca2's code), the PR's check runs the rest: 22/22 PASS, exit 0 (b106 69/69, csdl3 22/22, fo13s 41/41, fo3st2 53/53, fo3v 35/35, fo4al 27/27, fo4p2b 30/30, fo7s3a p2 34/34, p3 33/33, payments 45/45, fo9s 32/32, forms_b81 34/34, g1 60/60, g4 54/54, ir15 11/11, pf114 24/24, pf13 40/40, pf18s 30/30, pf22s 39/39, pf31 76/76, pf5s2 55/55, pf6 93/93). After that run only the billing address panel and its check went back to main (round 1 I1).
* Journeys on their own copies: J-20 66/66, J-45 17/17, J-46 22/22, J-50 21/21 (exit 0 each). `check_pf22s_custom_fields_browser.ts` 39/39. `tests/qa/check_qa_r13_two_firm_walk.ts`: 31 passed, 2 failed, both QA-896 (the x-actor identity hole, R1.3's #5518 then #5534), not this row.
* Walk at 1440 px, light and dark, and at 375 px (no sideways scroll): the question sits over the dimmed panel, focus on Keep editing, Tab reaches Discard; screenshots in `product/screens/IR-15/screenshots/` on this copy (git-ignored).

## Review (Opus, P-303)
* Round 1 on 8283799ca2741a7348b6a5e6e71627fb4857fe75: Changes, 3 Important, 1 Nit (`screens/IR-15/review.md`; journey score 9.5/10). I1 (the billing address panel and its check are billing/Stripe files on the 13's touch list): reverted, listed as skipped, the scan's list updated. I2 (scratch `tests/.tmp-ir15/walk.mts` committed): removed in 4bf4d305c6. I3 (results and mutation lines pending at that head): filled in a13f33c034. N1 (no mutation line for `asking()`): run, it fails as expected; see the Mutation lines.
* Round 2 on 222d0405e834fbe47dea832920fa5ad00c565032, diff-only from 8283799ca2 (P-277): **Approve**, 0 Important, 1 Nit (`screens/IR-15/review-r2.md`; the reviewer re-ran the IR-15 check 15/15 and `check_pf5s2_billing_browser.ts` 55/55 on its own copy). N1 (step D sets the Sample firm's trust answer to Yes and does not put it back): not changed. The check runs only on its own isolated copy, whose database is dropped at stop; a change now would need another review round. Later commits change only records files (this body, `review-r2.md`, `pr-comments.md`).
* Merge of origin/main at b8a48916f8331c9a937b57bc922c63a1a956b915 (asked by Lead 54; one conflict in `web/src/main.tsx`, both sides kept: IR-2a's `<SampleRibbon />` and IR-15's `<ConfirmHost />`): diff-only review, **Approve**, 0 Important, 0 Nit (`screens/IR-15/review-merge.md`). The IR-15 check was 15/15, exit 0, in both the builder's run and the reviewer's. `journeys/j_3.ts` (new on main) had 33 pass and 1 fail; the failure is W4 (QA-897), which its header says fails until CS-W4 part 3, so it is not IR-15's.
* Second merge of origin/main at ee6a0fd5443366e00a3c106a531e0ad8dcb318d8 (Lead 55; no conflict): diff-only review, **Approve**, 0 Important, 0 Nit (`screens/IR-15/review-merge2.md`). The IR-15 check was 15/15 in both the builder's run and the reviewer's; `check_qa_r13_two_firm_walk.ts` had 32 pass and 1 fail, the known W4 gap (QA-897), not IR-15's.

## Answered by the tech lead
1. (Lead 53, https://github.com/expat-ready/xpatready/pull/5775#issuecomment-7482729146: keep them; they are the firm's client money, not IR-13's billing and Stripe; one test per panel, confirm goes ahead and cancel changes nothing: steps M, C, D.) Do the client-money panels count as the 13's "billing files" (`client-money/invoices/credit-note-panel.tsx`, `client-money/payments/record-payment.tsx`, `client-money/trust/requests/record-deposit.tsx`)? Only their `window.confirm` changes, and their checks (`check_fo7s3a_*`) answer the app's dialog. Recommend: keep them (they are the firm's client money, not ExpatReady's own billing or Stripe); if you say no, I revert them and add them to the skipped list.

Docs read: none (no new library API; `@radix-ui/react-dialog` as already used in `controls.tsx` and `session-watch.tsx`)
Card: web-components gets its row fragment `components/MODULE.rows/IR-15.md` (the dialog, its hooks and its test).
Card unchanged: web-shell, web-pages and web-runtime: each file only swaps `window.confirm` for the shared dialog (one mount line in `main.tsx`); no entry point, invariant, table or test of theirs changes. `api/src/MODULE.cases.md` is 41 lines on main already, not touched here.
Branch: `claude/stoic-ritchie-pk3fcv` (this cloud session's assigned branch).
Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox1we7rKCZMpNoJv32
