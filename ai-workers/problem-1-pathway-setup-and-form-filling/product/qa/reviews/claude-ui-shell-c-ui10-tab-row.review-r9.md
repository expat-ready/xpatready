# Review r9: UI-10, the tab row opens records only (R1.80), PR #7779, head dd4406e2

Reviewer: Approve dd4406e25a260b82e74e40bdf7ce994480b3abd6

Fresh reviewer; I did not write this change. This round covers only the push since the approved code head ad9e32de (round 8, `review-r8.md`): `git diff 4ec79280..dd4406e2` (4ec79280 = ad9e32de plus records only), as REVIEW.md §6 says for a push after Approve. It is a fix PR for the queue failure the tech lead found (`check_case_rq07b_links_page_browser.ts:145`).

**0 Important, 2 Nit, 0 Pre-existing**

## 1. Scope (`git diff 4ec79280..dd4406e2`, 5 files, +75 / -5)
* `web/src/runtime/clients.tsx`: NewCasePanel gets `done` (close the panel and clear its link, no focus move) and calls it before `nav`; OfferCard gets `opened` state and returns null once its case is made.
* `web/src/runtime/lmia/open-file.tsx`: `close()` before `navigate(filePath(...))`.
* `web/src/modules/front-office/sales/lead-page.tsx:129`: Engage's `onSuccess` calls `setEngaging(false)` before `go`.
* `tests/check_tab_row.ts:382-422`: new step R11.
* Records: the PR body section "Queue test run (draft #7837)".

## 2. Each fix: root cause, double send, focus, hooks
**Root cause, not symptom.** UI-10 keeps the page that started a save mounted in its own tab when the move goes to another record (`workspace.tsx:301-302`, `add(path)`) or from a record to a view (`:304`, `toView`). Before UI-10 the move unmounted the page, so a panel that never closed did not matter. Each fix closes the form at its source before the move. The test is not loosened (rq07b is unchanged). This is the root cause.

* **NewCasePanel (`clients.tsx:270`, `:516`).** `done()` calls `setNewCase(false); setLink(null)` without setting `backToButton`, so the effect at `:228` does not move focus to New case. React batches it with `nav`, so the panel unmounts in the same commit that hides the client's tab. A second press cannot send: `sending.current` stays true after success (the early `return` at `:518` skips the reset), and the panel is gone. On Back, `panel` is false, so New case shows (`:269`), which is what rq07b:145 waits for.
* **OfferCard (`clients.tsx:334`, `:390`, `:405`).** `const [opened, setOpened] = React.useState(false)` sits with the other hooks. The early `if (opened) return null` at `:405` comes after every hook in the function: `open()` is a plain function and holds none, and nothing between `:351` and `:405` calls a hook. So the hooks order is valid; eslint (`react-hooks`) passes. `sending.current` also stays true after success. Hiding the card is safe: the offer query is invalidated at `:386`, and once read again it reports `USED` (`mayOpen`), so New case takes the card's place.
* **LMIA (`open-file.tsx:81-83`).** `close()` is `setOpen(false)` in `OpenLmiaFile` (`:33`). The panel unmounts with no focus call of its own. Radix's `onCloseAutoFocus` (`controls.tsx:205`) asks `returnFocus` for `opener.current`, which is in the client tab's box. That box is out of the document once the tab is hidden (`workspace.tsx:492-497`), so `focus()` does nothing and `preventDefault` stops focus falling to `<body>`. Before the fix, `Panel` closed anyway while hidden (`open && shown`, `controls.tsx:203`) and opened again on Back with the filled form and its used idempotency key. The fix removes that.
* **Lead Engage (`lead-page.tsx:129`).** It calls `setEngaging(false)`, not `panel(false)`. That matters: `panel(false)` would run `focus.back()` (`prospect-actions.tsx:38-42`), which uses `document.querySelector("main h1")` after a timeout and would find the *new* view's heading. The focus would then be moved by a page that is no longer shown. The opener that Radix falls back to is in the hidden lead box, so nothing is stolen. A second Engage cannot send: the panel is closed, and opening it again runs `engage.reset()` (`:125`).

No focus is stolen from the new tab in any of the four.

## 3. R11 proves the NewCasePanel fix
Without the fix, the panel stays mounted with `busy` true, and `panel` keeps the New case button out (`clients.tsx:269`, `mayOpen && !panel`). So `[data-workspace]:visible [data-new-case]` counts 0, `ready` is false and the step fails. That matches the builder's pre-fix output (`panel: 1, ready: false`). With the fix, the client page has no `[data-new-case-panel]`, no `[aria-busy='true']`, and exactly one new `runtime_case`. That last check also covers "no second send". `data-workspace` exists (`frame.tsx:140`), and hidden boxes are out of the document, so `:visible` selects only the shown tab. I did not re-run the browser suites (the brief allows this). I accept the builder's runs: rq07b 25/25, `check_tab_row` 66/66 and `check_pf31_multitab` 77/77 on main merged with the fix, and on main merged with 4ec79280, rq07b failed at :145 and R11 failed.

## 4. The sweep
I ran my own search of `web/src` (`nav|navigate|go(` to cases/clients/leads/prospects/lmia, plus `location.assign/href`, plus `useLeaveTab`). Every save-then-move from a case, client or lead page is in the PR body, with one exception, `lead-owner.tsx:38` (Nit 1). The others I found are fine as the body says: `add-lead-panel.tsx:83` closes first; `retainer-card.tsx:29` and `pipeline-page.tsx:132` run on view pages (prospect, pipeline), so the move replaces them in the same view; `message-many-dialog.tsx:44,70` runs from Leads (a view) and closes first; `readiness.tsx:344` and `representative-review.tsx` stay within one case; `case-links.tsx:112` sends nothing; `hand-off.tsx:65` changes who you are, with no form. The one place not fixed, `runtime/cases.tsx:339`, is correctly named as on the never-touch list and left for the tech lead.

## 5. Checks run here
* `npx tsc --noEmit -p web/tsconfig.json` (prototype/studio): no errors.
* `npx eslint` on the four changed code files: exit 0, no messages.

## Findings

### Important
None.

### Nit
1. **Sweep list incomplete and line numbers off** (bug class: record drift). `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md:167-176`: the sweep says "every place that saves and then moves", but it leaves out `modules/front-office/sales/lead-owner.tsx:38`, Reassign a lead away and go to Leads. That place already calls `onOpenChange(false)` before `go`, so it needs no code change. Its cited lines are also the pre-fix ones: `clients.tsx:387`/`:508` are now `:398`/`:523`, and `open-file.tsx:81` is now `:83`. Fix: add the lead-owner line ("already closes its panel first; no change") and update the line numbers.
2. **Three of the four fixes have no step that fails without them** (bug class: untested sibling fix). R11 covers only NewCasePanel. The OfferCard (`clients.tsx:390`), LMIA (`open-file.tsx:82`) and Engage (`lead-page.tsx:129`) fixes are correct when I read the code (§2), but no suite does "save › Back" for them. Not Important, for three reasons: the PR's Done-when is rq07b plus R11; these are defensive fixes of the same mechanism R11 proves; and their pre-fix effect is mild (the offer card goes once the offer is read again; LMIA and Engage open again unbusy, with the server refusing or deduplicating a resend). Fix: add a Back step for LMIA (company client) and Engage to `check_tab_row.ts` R11, or mark those three lines in the PR body "fixed by code reading, no step".

### Pre-existing
None raised (§6: nothing outside the diff).

## Questions (left-out work, for the tech lead)
* `lead-owner.tsx:38`: after "Reassign" to someone else while "everyone sees all" is off, the move to Leads goes to the view (`workspace.tsx:304`), and the lead's tab stays in the row for a lead the person may no longer open. Opening that tab again reads the lead and gets its 403. Should it use `useLeaveTab()` (close the record's tab) as a row? This is outside this push's diff, so it is not a finding.
* `runtime/cases.tsx:339` (/cases "Open a case" dialog left behind the new case's tab): the builder names it and it is on the never-touch list. It needs a row.

Journey test (`journey-test` skill): not run in this round. It is a diff-only round on a code fix with no screen named, and the brief says browser suites need not be re-run. The last full-head review (r4) holds the journey score.

Reviewer: Approve dd4406e25a260b82e74e40bdf7ce994480b3abd6
