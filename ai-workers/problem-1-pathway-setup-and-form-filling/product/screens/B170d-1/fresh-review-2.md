# B170d-1 "View form": fresh reviewer 2 (whole head)

**0 Important, 3 Nit, 1 Pre-existing**

**Verdict: Ship** (Approve). No Blocker or Major is open. This is not a risky PR: no money, permissions, schema, migration, CI or merge rules (REVIEW.md §5).

This is a fresh context with no earlier round on PR #6000 (REVIEW.md §6, rounds and stopping). I reviewed the whole of `git diff origin/main...85b8ae775e2af50cfbf278393b7c4c43783ce19a` (19 files, 12 of them app code or tests). I read the earlier review files only to check that their fixes hold.

**Evidence I gathered myself:**
* **Browser check** on the running copy :4519, `B170D1_KEEP_DATA=1 npx tsx tests/check_b170d1_view_form_browser.ts 4519 xr_studio_scr_b170d1`: **60 passed, 0 failed, exit 0**. The PR's 61 includes the Reset/Load step, which `KEEP_DATA` skips. Page 1 was shown in 2.4 s.
* **Other checks:** `check_b170c_xfa_adapter.ts` 44/0. ESLint exit 0 on the 8 changed code files. `tsc --noEmit` (web) clean. `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0.
* **My own walk** as the case officer (`user-O`), with Playwright, on case `7dbfc0e0…` (IMM 5257, 5476 and 5645 copies):
  * widths 1440 px, 1024 px, and 512 px at scale 2 (that is 1024 px at 200 % zoom);
  * keyboard Tab order through the panel, and the heading outline;
  * a break pass (below);
  * screenshots in `/tmp/claude-0/s/504950123331/scratchpad/walk2/` (`viewport-1440.png`, `panel-1024.png`, `viewport-512.png`, `refused-1440.png`, `partly-*.png`).
* **Data underneath:** `audit_event` had 3923 rows before my walk and 3923 after, so viewing writes nothing. The check asserts the copy's SHA-256 is the same before and after.
* **Journey score: 9/10, pass**, in `journey-test-fresh-reviewer-2-2026-12-08.md`.

## Done when (brief, Lead 67)
| Line | Held? | Evidence |
|---|---|---|
| A filled IMM 5257's pages shown read-only | Yes | Check: "Page 1 of 5". The case's family name and date of birth are on page 1 and the passport number on a later page. The frame has `sandbox=""` and the page carries `default-src 'none'`, with no script and no input. Seen live at 1440 and 1024 px. |
| An engine-refused form says why, never blank | Yes | IMM 5476 shows "This form cannot be shown here" plus the engine's reason (the postal-code picture pattern), with Download kept on the line. IMM 5645 is refused as `NOT_DRAWN` (`layout="lr-tb"`) rather than drawn with parts missing. |
| Switch off: the app as before (mutation) | Yes, by record | The mutation ran on f26d762f1d: 6 FAIL as committed, and 11/0 with `B170D1_SWITCH=off`. I checked `git diff f26d762f1d..85b8ae775e`: the off path is unchanged. `xfaOn` is still the first line of both routes (`api/src/form-view.ts:42,48`), and every new element in `forms.tsx:277,288` is still behind `viewOn &&`. The only change in `forms.tsx` is the focus order in `closeView`. I did not re-run the mutation, because I may not restart :4519. |
| Keyboard-only and axe-core clean at 1024 and 1440 | Yes | Check: axe at both widths with a page and with a refused form, and paging by keyboard. My walk found the Tab order heading → Previous → Next → Close → page box, and headings in order (H3 form, then H4 copy). There is no sideways page scroll at 1440, 1024 or 512 px at scale 2. At 200 % zoom the page scrolls inside its own focusable box (the form is 2-D content). |
| ci green | Not seen | `gh pr view` was refused to me. The tech lead confirms on the PR. |

## Findings
1. **Nit: the "View form" and panel names do not say which form.** Bug class: ambiguous accessible name.
   * Where: `web/src/runtime/forms.tsx:277,288` and `web/src/runtime/form-view.tsx:85,93`.
   * Steps: on a case with copies of three forms made in the same minute, list the buttons. All three are named "View the copy of 8 Dec, 12:32". Their Close buttons and page regions are named "… Copy of 8 Dec, 12:32" (my walk, 1024 and 1440 px).
   * The row heading separates them on screen, but a screen-reader button list does not.
   * Fix: put the form in `label`, for example `the IMM 5257 copy of 8 Dec, 12:32`.
2. **Nit: a time limit in a merge-queue suite.** Bug class: timing assertion (flaky test).
   * Where: `tests/check_b170d1_view_form_browser.ts:168` asserts that the next page draws in under 4 s after the aborts.
   * One draw took about 2 s here. The PR body itself measured 3.0 to 3.5 s for page 1 right after the burst. A slower CI runner can cross 4 s with no fault in the code.
   * Fix: time one draw just before the aborts, and assert `nextMs < baseline + 2 s`. "Not behind 6 requests" is then still proved, without a fixed number.
3. **Nit: the PR body's demo line says what the demo will not show.** Bug class: claim not true.
   * Where: `product/qa/reviews/claude-screens-view-form-pages.pr-body.md:99` says "On the demo: … › View form".
   * The same body says the demo offers no View form until the engine is built there. That is `xfaEngineReady()`, `engine/xfa/index.ts:105`, and the fail-closed behaviour is correct.
   * Fix: say "On the demo: not shown until the engine is built there (Question 1)."
4. **Pre-existing: the Download button has the same nameless label.** Bug class: ambiguous accessible name. Where: `forms.tsx:276`, "Download the copy of <time>". Log it with Nit 1's fix for a later row; do not fix it in this PR.

The earlier fresh review's Pre-existing 3 (Chrome rejects the engine's CFF fonts, so fallback fonts are used) still holds and is not counted again.

## Earlier fixes: each claimed fix holds
* **Round 1, Important 1 and 2:**
  * Focus stays on Next and Previous: tested, and I saw it live.
  * The page box is reachable by Tab and scrolls by keyboard.
* **Round 2:**
  * **Important 6:** `withViewSlot`'s `finally` gives the slot back on every path; the temporary folder is made inside the work.
  * **Important 7:** the aborts are tested. The note in my run: 2 engine processes while the 6 requests were open, 0 after; 0 `xr-view-` folders.
  * **Important 8:** a busy page keeps the page on screen and the bar, and offers Try again.
* **Earlier fresh review, Important 1:** the route answers 404 when there is no engine build (`form-view.ts:44,49`).
* **Breaker Blocker 1:** NOT_DRAWN, held.
* **Breaker R3-1 to R3-3:** Try again keeps the focus, and short-lived failures are not cached. All four checks pass.
* **Slot logic, read by hand:**
  * A freed slot passes straight to the next request waiting, so `running` never goes over 2.
  * A waiter that aborts leaves the line.
  * An abort after `go()` frees the slot through `finally`.
  * `free` runs only once.
  * The close listener is added before `CaseForms.file`.

## Code and rules checked
* **Brief:** `engine/xfa/index.ts` is the only door to the engine (`check_b170c` proves it). Only `viewForm` is on. No new library (the STANDARDS §1 gate). Forms stay data (P-319/P-425): there is no form number in the code. `PATCHES.md` is not touched.
* **Access (wrong role by URL):** the view route answered exactly as Download for every role: officer 200, author 404, client `user-P` 403, other firm `user-S` 404, `user-C` 404, no person 401. The view goes through `CaseForms.file` under `@CaseRead()`.
* **Input:** each of these is a 400 in words: `page=0`, `two`, `01`, `1000`, `%201`, `page=1&page=2` and an extra field. A bad id is 404, and a page past the end is `no_page` with the page count.
* **Safety:**
  * The HTML is sent as JSON text and shown in an `iframe sandbox=""` that has its own CSP.
  * The app sends no CSP that the frame would inherit.
  * `forViewing` changes only text the engine wrote: the escaped form data cannot match the regexes.
* **Break pass:**
  * Close while a page draws: 1 engine process before, 0 after, and the focus returns to View form.
  * A double click opens and closes the panel.
  * A reload while a page draws leaves no process.
  * Next pressed during a load is ignored until the page is drawn.
  * No console error and no page error.

## BIC scorecard (case-side part; evidence: the screenshots above)
* **N/A:** BIC-01 to 10, 12, 13, 15 to 17 (no facts are asked, edited or filed here).
* **BIC-11 one primary action:** Met. No filled button; Previous, Next and Close are secondary or ghost.
* **BIC-14 help:** Met. Every button is named; each end button says "this is the first/last page".
* **BIC-18 states:** Met. Skeleton plus "Drawing page N…", the drawn page, "could not be drawn this time" with Try again, refused with why, and busy.
* **BIC-19 layout:** Met. One heading and no primary button. The refusal's engine path (`IMM_5476.Page1…#picture`) appears only on the refused path, labelled "in the engine's own words", as the brief asks.
* **BIC-20 keyboard and zoom:** Met. Keyboard-complete; no page-level sideways scroll at 200 %.
* **D17 and D20:** simulated only.

## Questions (left-out work, P-582)
1. Should the engine be built in `start.sh` and the image? BACKLOG's standard Done when says "then the demo (:4400) runs it". Until the engine is built there, the demo offers no View form (fail closed). These are pipeline files, so the founder merges them. The PR already asks this.
2. In CI, the check builds `packages/xfa-engine/dist`. Any suite that runs after it on the same machine then sees View form on every copy line. I found no test that depends on the copy line's buttons, but the order between suites is a hidden input.
3. Should the line limit be shared per firm (breaker R3-4), and should there be a page cache? Both are for the tech lead.

## Could not check
* ci status.
* A real screen reader, Firefox and Safari.
* A real Adobe-validated copy (barcode placeholder).
* Re-running the switch-off mutation myself.
* An intended user's own walk (D17/D20 stay with the founder).

Fresh reviewer: Approve 85b8ae775e2af50cfbf278393b7c4c43783ce19a

## Round 4 (diff since 43e4595)
**1 Important, 0 Nit, 0 Pre-existing (new).** I read only `git diff 43e459579e..29a6712f90`: 4 files, 19 lines added and 9 removed. This is a further round after the limit. The coordinator says the Lead's last line allowed a diff-only review by me and that it will ask the Lead to extend it; I have not seen that extension, so this verdict counts only once the Lead gives it.

* **The fix is at the root cause.** The cause was in this PR: on a runner without the form engine built, `GET /api/runtime/form-view` answered 404, every case page logged that as a failed load, and `check_runtime_r1c` counts a failed load as a page error. Now `on()` answers 200 `{ on: false, reason }` both when the switch is off and when the engine is not built (`api/src/form-view.ts:43-48`). The page route still answers 404 when off (`:50-51`).
* **The screen still hides View form when it is off.** `useViewFormOn` reads `!!…on`, so `{ on: false }` means nothing is offered, as a 404 did before. The ApiError catch stays for real failures. No other caller of this route depends on the 404: I searched the app and the tests.
* **The test now catches it.** The check's off mode expects 200 `{ on: false }` with the reason, and it fails on any failed load on the case page. Failed loads are kept in their own list (`failedLoads`) and are no longer dropped.
  * In on mode that list is collected but not asserted. That is right, because the busy test makes 503s on purpose.
  * The engine-not-built case (CI's own failure) is proved by `check_runtime_r1c` on an engine-less CI runner, which failed before this fix, plus the pure `xfaEngineReady` test. No check in this PR calls `on()` with no engine built; I note this, not as a finding.
* **The 404 still described in the module note is the page route's** (`api/src/features/MODULE.rows/B170d-1.md:1`, "404 off"), so the note is still true.
* **Re-run on :4519, switch on:** **60 passed, 0 failed** with `KEEP_DATA` (the builder's 61 includes the Reset/Load step). `/api/runtime/form-view` answers `{"on":true}`. ESLint is clean on the 3 changed code files. I took the builder's off-mode result (22/0) as recorded, because I may not restart the copy.
* **The PR body's new section** matches the diff, and it names the masking 4xx filter as part of the cause.
* **Important (my own miss in round 1, raised now because CI found it): the view route reads its query by hand, not through zod.** Bug class: input not schema-checked (CS-V1, the rule that every case-side input is parsed by zod).
  * Where: `api/src/form-view.ts`, `pageNumber()`, called from `view()`.
  * Evidence: CI part 3 on 43e459579e failed `check_csv1_inputs.ts`. The same code is unchanged at 29a6712f90, so that head cannot go green.
  * Fix (the coordinator says it is under way): a `z.strictObject` `ViewPageQuery`, parsed in `view()`, with the 400 from `problemFromZod`, as the rest of the repository does.
  * Not reviewed yet: the commit with that fix, which is not pushed. Round 4 is to be extended to that head, with `check_csv1_inputs.ts` and the browser check re-run.

Fresh reviewer: Changes 29a6712f90899a82069342d19e3d5c6b554ea82d
