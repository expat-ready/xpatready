Title: test(QA-879): j_54 W2 on BoldSign's sandbox — tick the e-signature disclosure by its id, then Continue

**QA-879, screens lane, for Lead 45 and Lead 46.** In BoldSign's sandbox, j_54's `signBoldSignPage` never got past BoldSign's first screen. It clicked Continue about 60 times in 3 minutes, and W2 failed with "vendor page not finished (clicked: continue, continue, …)". That was run 47729636080 (walks-boldsign on main at 8612127a8). This PR changes only `tests/journeys/j_54.ts` (`signBoldSignPage`). No app code, no workflow, live AI off, US$0.

## Explainer
What the replay shows (artifact 16021563926, `trace-1.zip`; the founder allowed this session's network, so I downloaded it myself):
* BoldSign opens a modal: "I have read and agreed to the Electronic Signature Disclosure Terms", with Continue. Clicking Continue without the tick only shows the tooltip "Please agree to proceed." (screencast frames 3 to 100 are all this screen).
* The checkbox is Syncfusion's `input#agreeCheckbox`. Its label holds only the input and an empty frame span; the words sit in a sibling span. So the checkbox has no accessible name, and `getByRole("checkbox", { name: /agree|disclosure|consent/i })` finds nothing. The walk skipped the tick and clicked Continue forever.

What changed in `signBoldSignPage`:
* While `#btnContinue` is on screen, it ticks `#agreeCheckbox` (`check({ force: true })`, with the label or frame click as a fallback), and clicks `#btnContinue` only once the box is ticked. The old role-and-name checkbox stays as a fallback.
* The generic Continue/Agree click and the new "Start signing"/"Next" click each stop after 3 in a row, so a page that does not move can no longer pin the loop on one button.
* BoldSign's signature dialog (`#bs-signature-dialog`, footer Cancel and **Use**): the Type tab is clicked if offered, an empty name box is filled with "Sample Signer", and **Use** is clicked. "use" is added to the adopt words, and "yes, proceed" to the confirm words.
* The "signature box" click no longer matches BoldSign's own dialog containers (`.e-dlg-container`, `.e-dialog`).

What could break: nothing on the stand-in rail, because `signBoldSignPage` runs only with `PLATFORM_BOLDSIGN_API_KEY`. The steps after the disclosure (Start signing, the field, Use, Finish) are written from BoldSign's DOM in the same snapshot, which already holds those dialogs closed, not from a run past them. If one of them stops, the next dispatch's "clicked:" list names it.

## Plan
1. Read the failed job's log and the replay artifact (done). 2. Fix the disclosure tick and the loop guards in `signBoldSignPage` only (done). 3. Prove the tick on BoldSign's own markup: the disclosure dialog cut from the trace's DOM snapshot, with BoldSign's CSS from the trace, in Chromium (done). 4. j_54 on the stand-in rail on a fresh copy (unchanged path). 5. walks-boldsign W2 on BoldSign's sandbox: see Questions.

## Done when; stop after 3 tries
Done when (Lead 45): walks-boldsign W2 passes. Stop after 3 tries and post the exact error.

Mutation: the new `#agreeCheckbox` locator swapped back to the old `getByRole("checkbox", { name: /agree|disclosure|consent/i })` on the replayed disclosure dialog -> the locator finds 0 checkboxes and Continue does nothing (the run's failure, reproduced); with the change -> ticked, Continue closes the dialog, "Start signing" is next.

## Checks
* The disclosure dialog cut from `trace-1.zip`'s DOM snapshot, with the trace's CSS, in Chromium: old locator `count 0`; new one: `continue shown 1, agree count 1, checked false` → `ticked` → `checked now true` → after Continue, `dialog visible false, start signing true`.
* j_54 on the stand-in rail, fresh isolated copy (`isolated.sh qa879 4445`): see the hand-over comment for the count.
* `eslint tests/journeys/j_54.ts`: see the hand-over comment.

## Questions for the tech lead
* **"walks-boldsign W2 passes on your branch" cannot be run from a branch.** `walks-boldsign.yml` runs `j_54` only `if: github.ref == 'refs/heads/main'`, and its environment `boldsign-test` (which holds the key) allows the main branch only. A lane also has no dispatch right. So W2 on BoldSign can only be proven by a dispatch on main after this merges. Recommendation: merge on the stand-in run and the replayed disclosure proof, then dispatch walks-boldsign on main. If the next screen stops, the "clicked:" list in W2's line names it for one more small PR.

## Size
One test file, `signBoldSignPage` only.

Cost: US$0, no model call, no vendor call from this lane (the BoldSign page was read from the recorded trace). Docs read: none (Playwright's `locator.or`, `check({ force })` and `filter({ visible })` are already used in this repository).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowpEwGxqpvE9vN7QUU
