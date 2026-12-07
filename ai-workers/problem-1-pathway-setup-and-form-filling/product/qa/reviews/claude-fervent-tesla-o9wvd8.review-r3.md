# Fresh reviewer (REVIEW.md §6): PR #5641, claude/fervent-tesla-o9wvd8 (QA-866)

Head: `aae6a748401e41e99d6991aee673e4c2fa980b67`. Base: `cea92632c`. Read the whole diff. Did not run the app. The app code is the same as at 066e5633f (`git diff 066e5633f..aae6a7484 -- '*.ts' '*.tsx'` is empty).

**0 Important, 2 Nit, 0 Pre-existing** (round 1's P1 to P3 are still open. They are named under Questions in the body and comments, so I do not raise them again.)

Fix PR: this fixes the **root cause** for the checklist line's async hand-backs (the hand-back ignored where focus was).

## 1. The guard (`web/src/runtime/checklist.tsx:167-170`, used at :177 and :190)
* It is correct. The focus move is skipped only when focus is already on a live element outside this `<li data-line>`, so focus is never lost (WCAG 2.4.3, Focus Order). I checked these paths:
  * An action from this line's own menu: Radix `onCloseAutoFocus` puts focus on the trigger, which is in the row.
  * A focused node re-rendered away: focus falls to the body, which passes the guard.
  * A row that unmounts: `trigger` is null, as before.
  * A modal dialog that is open: focus is in a portal, so there is no move, and the dialog's own `back()` on close is unchanged (:258-268).
  * This line's own menu open when its upload ends: the menu now stays open (before, it closed: an improvement).
  * A 401 in the middle of an upload: `handle.current` is kept, so no hand-back runs. Unchanged.
* `back()` stays where it belongs: dialog closes and the sign-in completion (:204).

## 2. The check (`tests/check_qa866_upload_menu_focus.ts`)
* It is deterministic where it matters. It holds the first tus PATCH (`:66-73`) until line 2's menu is open (`:78-81`), then releases it. There are no clock sleeps. `flush()` waits on frames and 0 ms tasks only.
* Each wait fails loudly: `within()` gives named 30 s limits (`:53-57`, `:64`, `:77`); every `waitFor` has a timeout that throws; History is read via `.then(() => true, () => false)` into `ok`.
* The usage line (`:13`) matches `run-suites.sh:407`. Port 4594 is used by no other test. `:20` refuses 4400. Synthetic Sample PDFs only, live AI off, so US$0.
* It proves the rule. F1 fails without the upload guard (body: 4/6, `open:false`). F2 shows that focus still comes back when it is on the page, and it calibrates F1's timing.

## 3. Records
* The body's claims match the code. The mutation line names only the upload hand-back, which is what F1 pins.
* The BUGS row keeps qa's original text. Runtime's addition is accurate, including "the 401 part: closed as not reproduced (Lead 46)" with a reopen condition. The run counts (the check's 4 runs, 8 walks) match the body.
* No personal names: an added-lines scan finds only Sample Client A and roles.
* Round 1's I1 is fixed in 066e5633f (named limits, the `.catch` is gone). N1 (the mutation wording) and N2 (the dead `isConnected` clause) are fixed. Round 2 Approved 066e5633f. Nothing from earlier rounds is left open in the code.

## Nit
1. `tests/check_qa866_upload_menu_focus.ts:84` (bug class: timing-dependent mutation proof). F1 can only fail without the fix if the hand-back lands before `idle` + `flush` finish. If it lands later, the mutant passes (a false pass, never a false fail with the fix). F2 calibrates this, so it is acceptable. A one-line comment saying so would help.
2. `claude-fervent-tesla-o9wvd8.pr-body.md`, Done when, line 1 (bug class: claim not yet proved). "and on walks (GitHub)" is not met yet. The body says so openly and asks the Lead to dispatch the run, so this does not block the code. The Lead should not count Done when as met until that walk is green.

## Questions for the tech lead
* Round 1's P1 (`focusCard` after a 401 in the middle of an upload), P2 (the sign-in hand-back in every line that asked) and P3 (`submission.tsx:166`, the fee receipt): one runtime row, Minor, as the body proposes.
* Dispatch the j_70 walk: `gh workflow run walks.yml --ref claude/fervent-tesla-o9wvd8 -f journeys=j_70`.

Fresh reviewer: Approve aae6a748401e41e99d6991aee673e4c2fa980b67
