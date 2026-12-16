# IR-15 review, round 1: commit 8283799ca2741a7348b6a5e6e71627fb4857fe75

**3 Important, 1 Nit, 0 Pre-existing**

* **What this is:** row IR-15 (second track, screens lane), "the app's own confirm dialog in place of the browser's confirms", on draft PR #5775, branch `claude/stoic-ritchie-pk3fcv`.
* **How it was reviewed:** this is the full review of the head above. I read `git diff origin/main...8283799ca2` (64 files). I ran the app on an isolated copy `rev_ir15` on :4791 (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`; live AI off, US$0), never :4400, and stopped the copy afterwards.
* **Journey score:** 9.5 / 10, a pass. Report: `screens/IR-15/journey-test-reviewer-2026-12-07.md`.
* **Commits pushed after this head:**
  * `a13f33c034` fills in the PR body's results and adds two mutation lines.
  * `4bf4d305c6` removes the scratch walk script.
  * Round 2 checks them as a diff only.

**Verdict:** Ship after fixes (**Changes**). Open Important findings: I1 to I3.

## Findings

**I1 · Important · bug class: touch-list breach.** The diff changes a billing and Stripe file, which the brief forbids.
* The files:
  * `web/src/modules/platform/saas/address-panel.tsx:8,50,55` (the Business address panel. It saves to `/api/platform/billing/address`, imports `billing-contract` and opens before "Save and continue to Stripe").
  * Its check `tests/check_pf5s2_billing_browser.ts:21,280,282`.
* The rule: `design/second-track-IR-rows-2026-12-07.md:17` says "Touch nothing on the 13's touch lists: … billing and Stripe files". IR-15's own text adds: "Skip any file an open PR of the 13 touches".
* The PR skips 2 files but not these 2.
* Fix:
  * Revert both files to main.
  * List them under "Skipped, for a follow-up".
  * Add `address-panel.tsx` to `SKIPPED` in `tests/check_ir15_confirm_dialog_browser.ts:51`.
  * Or get the Lead's written exception into the PR.
* **Question for the tech lead:** do the client-money files also count as "billing"? They are `invoices/credit-note-panel.tsx`, `payments/record-payment.tsx` and `trust/requests/record-deposit.tsx`, plus the checks for them that this PR changes. Only the confirm call changes in each, and no money logic.

**I2 · Important · bug class: stray scratch file (judgement rule 12, every file in the diff belongs to the row).**
* `tests/.tmp-ir15/walk.mts:1-28` is a one-off screenshot script.
* It is hard-wired to :4781 and writes into `product/screens/IR-15/screenshots/`. It is committed in this head.
* Fix: delete it. `4bf4d305c6` appears to do that; round 2 confirms.

**I3 · Important · bug class: claim not proven.** At this head the "Done when" section does not show its proof.
* In `product/qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md`, line 26 says "Results: pending" and line 27 says "Mutation: pending".
* The brief requires one `Mutation: <rule removed> -> <test> fails` line (LR-138, the mutation-line rule).
* My runs pass: the IR-15 check 11/11, and the scan leaves `window.confirm(` only in `workspace.tsx` and `template-page.tsx`. Main had 40 calls in 32 files; 30 files are converted and 2 skipped.
* Fix: record the results and the mutation lines. `a13f33c034` adds two; round 2 checks them.

**N1 · Nit · bug class: guard without a mutation.** The guard against the Escape race (`asking()`, `web/src/components/ui/controls.tsx:88,116`) has no mutation line.
* The line to add: `asking()` removed -> "Escape on the question is no (5 of 5)" fails.
* It would prove the race fix, not only the host mount and the focus return.

## The five hard-look points
1. **Behaviour kept at every converted site.** I read all 30 files; each keeps its old result:
   * office-panel's `draft.discard()` runs only on yes.
   * The complaints drawers' `kept = null` runs only on yes or when nothing was touched.
   * Availability's colleague picker, set list, Add and Make default (`await mayLeave()`) wait for yes. The controlled Select goes back to its value on no.
   * `!busy &&` still keeps the payment, deposit and retainer panels open while a request runs.
   * The video page's "Keep it" still clears the draft.
   * The help, offices, credit-note, add-lead, payment, availability, branding, video, conflict, custom-field, staff and trust-request checks pass on my copy.
2. **The Escape race.** I could not reproduce it.
   * Escape on the question 5 times: no question was left open and the panel stayed.
   * Escape three times quickly: the third press asks the question again, as expected.
   * Clicking outside the question 5 times: the panel stayed with its text.
   * The footer Close behind the question cannot be clicked: the overlay blocks it.
   * The Dialog variant has the same `asking()` guard. The trust-requests check (Dialog `guard`) passes 33/33.
3. **Focus and semantics.**
   * The question has role alertdialog and is named by its title. aria-describedby is set only when there is a second line.
   * Focus starts on the safe button (Keep editing), and Tab stays inside the question.
   * Focus goes back to the field on no, and to the opener on yes (the lead and help checks).
   * axe WCAG 2.2 A/AA finds nothing.
4. **The test helper.** `autoConfirm` reads its answer from sessionStorage on each page load, so it survives a reload. It is per tab, so a new tab starts with its own answer. `__ir15On` stops a second install.
5. **Unchanged checks that may have relied on Playwright auto-dismissing the browser confirm.**
   * I searched the unchanged checks: the ones that still listen for a browser dialog handle only beforeunload, or treat any dialog as an error.
   * I ran two that close filled panels: invoices (Escape on a filled credit note) 36/36 and offices 28/28. Both pass.
   * I found no other check that relied on it, but I did not run every suite.

## D1–D20 (this element)
* **D1 requirement fit:** met except I1.
* **D2 data integrity:** no lost writes. Discard saves nothing (database counts checked).
* **D3 reuse:** met. One host, four helpers and one Radix dialog; no new package.
* **D4 rule integrity:** not applicable.
* **D5 stability and recovery:**
  * Answered once only (`settle` guard).
  * The guard against a key or click reaching the panel below holds (point 2).
  * With no host mounted, the answer is no.
* **D6 freshness and governance:** not applicable.
* **D7 AI trust:** not applicable.
* **D8 orientation:** met. The question sits over the panel it belongs to.
* **D9 flow of information:** met. Two named buttons.
* **D10 language and guidance:** met. A plain question and a plain second line.
* **D11 feedback and state:** met.
* **D12 visual quality:** met. Team tokens; red only on the destructive button (screenshot help-question-1440).
* **D13 accessibility and screen sizes:** met. Point 3; 400, 1024, 1440 and 200 % with no sideways scroll.
* **D14 looks like the team's product:** met. The same Button and Radix pieces as `controls.tsx`.
* **D15 speed:** the question opens at once; no LCP/CLS run with `JOURNEY_STRICT=1`.
* **D16 testability:** partly. The IR-15 check passes, but the proof is pending at this head (I3, N1).
* **D17:** simulated only.
* **D18 information provenance:** not applicable.
* **D19 end-to-end capability:** met in the 3 areas walked.
* **D20:** simulated only.

## BIC scorecard (EXPERIENCE.md §6)
* This is a shared component, not a case-side screen, so most checks are N/A.
* BIC-11 (one primary action, named): met. "Discard", "Remove link", "Close anyway".
* BIC-13 (errors in place): N/A.
* BIC-19 (low cognitive load): met. One heading and two buttons, at 1440 and 1024 px.
* BIC-20 (accessible and keyboard-complete): met (point 3).
* BIC-01 to 10, 12, 14 to 18: N/A.

## Graph and other checks
* `graph.mjs` ran (G1 0, G2 0, G4 0, G5 0). IR-15 adds no page or API route, and no element is scaffolding.
* No migration, no schema change, no API change. Live AI off.
* `template-page.tsx` is skipped as a file. Its two guarded Dialogs (`:324`, `:337`) now ask the app's question through `controls.tsx`. Its check, `check_pf120_*`, answers no browser confirm on those Dialogs, so nothing breaks.

## Could not check
* Whether an open PR of the 13 touches a changed file: my `gh pr list` call was refused here.
* A real screen reader, Safari and Firefox.
* Every browser suite. `check_fo7s3a_payments_trust_browser` passed 43/45: its 2 failures are an API setup call that answered 404 on a copy other checks had already used. I did not rerun it on a fresh copy, and this PR changes no API.
* The mutations, which I did not run.

Reviewer: Changes 8283799ca2741a7348b6a5e6e71627fb4857fe75
