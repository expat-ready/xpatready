# Review round 1: claude/fervent-tesla-o9wvd8 (QA-866, the open line menu closes when another line's upload ends)

Head reviewed: `ae55956fd543ee126e13ec46ec31b8a0b6c76a83`. Base: origin/main `cea92632c`. Diff read: `git diff cea92632c..ae55956fd -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio` (2 files: `web/src/runtime/checklist.tsx` +9/-2, `tests/check_qa866_upload_menu_focus.ts` new, 101 lines). I did not run the app or the check (the caller runs it separately), so there is no journey-test score from me this round. Risky PR (REVIEW.md §5)? No: no money, permissions, schema, migration, CI or merge rules.

**1 Important, 2 Nit, 3 Pre-existing**

Fix PR: this is the **root cause** for the checklist line's async hand-backs: the hand-back ignored where focus was. The same bug class is still in two places the diff does not touch (Pre-existing P1, P3).

## (1) Is the guard correct? Can focus be lost where it was not before?

`checklist.tsx:167-170` skips the focus move only when `document.activeElement` is a connected element that is neither the body nor inside this line's `<li data-line>`. In that case focus is already on a real element somewhere else, so by definition it is not lost (WCAG 2.4.3, Focus Order). Every case where `back()` was the only rescue still passes the guard. I walked each one through the code:

* **An action from this line's own menu** (Request at :177, Upload at :203 → file picker → :190). Radix's `onCloseAutoFocus` puts focus on the trigger when the item is selected, long before the request or upload answers. The trigger is inside the row, so it passes and the focus call is a no-op. With a pointer selection Radix still focuses the trigger (`hasInteractedOutside` is false).
* **The panel refresh moves or re-renders the row.** If React re-inserts the focused node, Chrome blurs it and `activeElement` becomes the body, which passes. If the row unmounts, `trigger.current` is null both before and after the change, so nothing changes.
* **A modal dialog that was open** (this line's or another line's History, Flags, Providers, Not applicable, File details; the dialogs render in a portal outside the row). Before: `back()` aimed at a trigger behind the dialog, and Radix's FocusScope pulled focus straight back into the dialog. Now: no move. The result is the same. When the dialog closes, its unconditional `back()` (:251-262) still hands focus back. That part is unchanged and correct.
* **This line's own menu reopened while its upload ends** (History stays enabled while busy). The menu content is in a portal, so the guard skips. Before, `back()` closed the person's own menu, the same QA-866 fault on its own line. This is an improvement.
* **A 401 in the middle of the upload:** `handle.current` is kept, so neither `back()` nor `backIfHere()` runs (:187, :190). The sign-in card's path is unchanged.
* **Sign-in completed** (:204): this still uses `back()`. That is correct when the sign-in happened in this line's card (focus is in the row, or on the body once the card unmounts). See P2 for the case with two lines.

Verdict on (1): correct, and I found no case that loses focus where it was kept before.

## (2) Is the check deterministic, and does it prove the rule?

* **It proves F1 by mutation.** The PR body records F1 failing without the fix (4/6, `{"open":false,"expanded":"false","active":"Actions for Passport…"}`) and passing with it (6/6). The mechanism holds against the code. tus-js-client posts, then sends one PATCH (`uploadDataDuringCreation` is not set, `resumable-upload.ts:141-149`), and holding that PATCH (:64-71) is a sound handle. Line 2's non-modal Radix menu closes when focus moves outside it. The stall watchdog is 30 s (`resumable-upload.ts:33`), well above the time it takes to open the menu.
* **It does not prove the request path.** `flush()` (:60) is the only timing assumption: two frames and two tasks after the network goes idle. F1 alone could pass with nothing tested if the hand-back landed later. F2 (:94-96) runs the same `ended → idle → flush` sequence and sees the hand-back land, so it calibrates F1. That is acceptable. The gap is in what is proved, not in timing: see N1.
* **Usage line** (:12): `zsh studio/tools/isolated.sh runtime_qa866 4594 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa866_upload_menu_focus.ts 4594 xr_studio_runtime_qa866`. It matches `run-suites.sh:407`'s pattern. Port 4594 is used by no other test, and the check refuses :4400 (:19). There are no clock sleeps.
* **Waits that do not fail loudly:** see I1.

## Findings

### Important

**I1. Three waits in the check can hang with no limit or swallow their failure** (bug class: silent wait, fails far from the cause; house rule `WAY-OF-WORKING.md:39`: "A wait a test relies on fails loudly when it times out (no `.catch(() => undefined)` after a wait)").
* `tests/check_qa866_upload_menu_focus.ts:73` `await held;`. If no PATCH reaches the route, nothing fails here: the POST is refused, the glob at :64 stops matching after an upload address change, or tus moves to creation-with-upload. The suite then hangs to `run-suites.sh`'s 1200 s guard, ends as exit 124 with no named step, and costs 20 minutes of CI.
* `:57` `idle()` and its four uses (:78, :91, :94) have no limit either. A request that never ends (a stalled refetch, a stream) hangs the run in the same way.
* `:83` `.click({ timeout: 5_000 }).catch(() => undefined)` is the exact pattern the rule forbids. `:84` then reads `isVisible()`, which does not wait, so a dialog that renders one frame late gives a false F1 failure.

Fix: give `held` and `idle()` a limit, for example a `Promise.race` with a 30 s timer that calls `ok("QA-866 <step>: …", false, …)` and exits 1. For :83-84, drop the `.catch` and use `await p.getByRole("dialog").first().waitFor({ timeout: 5_000 }).then(() => true, () => false)` as the value passed to `ok`.

### Nit (at most 3)

**N1. The request hand-back (`checklist.tsx:177`, `run`'s `finally`) is changed but no test covers it** (bug class: unpinned call site). The PR body's mutation line names "the upload and request hand-back". Reverting only :177 to `back()` leaves the check green: the guard itself is proven through `follow`, but this call site is not. Fix: an F3 that holds `POST /runtime/checklist-lines/<L3>/request` the same way while line 2's menu is open, or narrow the mutation line to the upload path.

**N2. `!a.isConnected` (`checklist.tsx:169`) can never be true** (bug class: dead condition). `document.activeElement` never returns a detached node: when the focused node is removed, focus falls to the body, and the `a === document.body` test already covers that. Fix: drop the clause, or say in the comment why it is kept.

### Pre-existing (not caused by this diff; for a later row)

**P1. `focusCard` still takes focus on its own time** (`checklist.tsx:187` → `:202`; bug class: async focus steal, the same class as QA-866). A staff session refused in the middle of an upload sets `asked`. The `asked && !token` effect then moves focus into this line's sign-in card, even if the person has meanwhile opened another line's menu, which closes under their pointer exactly as in QA-866. A sign-in prompt may justify taking focus, but this is a product choice the PR does not mention. Possible fix: the same guard for the 401 case, with the card still shown and announced, or a written reason for keeping the steal.

**P2. One sign-in fires the `token && asked` hand-back in every line that asked** (`checklist.tsx:204`; bug class: global trigger, local action). The token is page-wide (`useStaffToken`). If two lines show their sign-in card and the person signs in on line A, both lines run `back()`, and the later one in render order wins. Focus can land on line B's ⋯. Fix: hand back only in the line whose card holds focus (use `backIfHere` here as well, since that card is inside the row).

**P3. The fee receipt upload has the same unconditional hand-back after an async send** (`web/src/runtime/submission.tsx:166`, called after `sendReceipt` and the refresh; bug class: async focus steal). It is on the same case page, so a checklist line's menu opened while a receipt is stored would close in the same way. Fix: the same guard there.

## (3) What the fix leaves out (for the Lead's rows, P-582)

* P1 (`focusCard` after a 401 in the middle of an upload) and P3 (`submission.tsx` fee receipt) are the same class as QA-866 and are not fixed here. P2 is a smaller relative. The PR's "Questions for the tech lead: None" should name P1 at least, because the PR's own explainer says the fix covers an upload "that ends on its own time", and a 401 is one way an upload ends.
* The PR body still has `RESULTS_PENDING` and `RUNS_PENDING` for the j_70 walks with the fix (Done when line 1). They must be filled in before Approve can count for the merge.

## Judgement rules (REVIEW.md §9)

* Rule 92 (no hit-and-trial): met. The cause is proven from trace frames and by the mutation.
* Rule 12 (every file in the diff belongs to the row): met; both files are QA-866's.
* No other rule is touched.

Reviewer: Changes ae55956fd543ee126e13ec46ec31b8a0b6c76a83
