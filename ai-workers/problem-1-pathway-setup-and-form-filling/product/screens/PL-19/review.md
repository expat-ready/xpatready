# PL-19 NUMBERS-AGREE: Fresh reviewer (whole head f214cdf0f5)

**0 Important, 1 Nit, 0 Pre-existing.** Journey score **9.5 / 10** (passes). **Verdict: Approve** (Ship).

I had no earlier round on this PR (REVIEW.md §6, fresh reviewer). I read the whole change (`git diff 8dcbd81389 f214cdf0f5`) and the fix commit (`git diff 644331f3b0 f214cdf0f5`) closely. The later commit 2140b51869 only changes records (`review.md`, the journey report), so I reviewed the code at f214cdf.
My own isolated copy `rev5_pl19` ran on :4436 (runtime range, never :4400). Live AI was off, US$0. The copy is stopped.
* `tests/check_pl19_numbers_browser.cjs 4436`: **14/14**, including the new review-I1 step. The six give 7, 0, 0, 1, 0, 0, and all four empty drafts read `card:true, box:true, rowsCounted:true`.
* `npx tsx tests/check_setup_checklist.ts 4436 xr_studio_rev5_pl19`: **87/87**.
* `tsc --noEmit -p web`: clean. The web bundle was rebuilt from this code (`web-fresh.sh`, QA-181).
* My own walk of an empty draft (Study permit, Outside Canada) at 1440 and 1024 px: axe found no violations on Review and release, there was no sideways scroll, and no page or console error. Keyboard only, Tab reaches the box's Find forms, and Enter opens the Forms tab.
* `graph.mjs`: G1 0, G2 0, G4 0, G5 0. G3 415 and G6 23 are workspace-wide; nothing new comes from PL-19.

This is not a risky PR (§5): it touches no money, permissions, schema, CI or merge rules. The fix treats the **root cause**. "Nothing to release yet" was left out of the count but was still drawn as a counted row. Now it has its own place (the box). The list leaves it out through the same constant the count uses (`engine/setup-checklist.ts:92`, imported by `api/src/studio.ts:6`, `web/src/pages/review.tsx:9` and `tests/check_setup_checklist.ts:9`).

## Done-when, checked
1. **One count of what blocks release in every place, with a test.** The definition is `counts.blocking` = draft errors (no field map left out) + `releaseLineProblems` (`engine/setup-checklist.ts`, `api/src/programs.ts`). The badge, step 5, the tile, the card, the list (plus its boxes and the unsourced numbers) and To review's row all read it. The test is `check_pl19_numbers_browser.cjs` rule 1 on the six. The parity across 6 combinations × 3 people is in `check_setup_checklist.ts`. Remove the fix and the review-I1 step fails: the card would read "no problem blocks release" and there would be no `[data-nothing-to-release]`.
2. **No next step names a page or control that does not exist, with a test.** Rule 2 of the same check follows 18 next-step links as author, approver and expert, and none names the checklist page. The strip and the header agree.

## Empty-draft wording across the places (asked)
| Place | Empty draft (Study permit, Outside Canada) |
|---|---|
| Tab badge | none (0) |
| Setup strip step 5 | "Not released yet · After Questions and documents" |
| Overview tile | "0 rules · 0 checks · no rule or check problems" (true for its scope; it is not red) |
| Review and release card | "0 draft changes; nothing to release yet" (`review.tsx:87`) |
| Review box | "This combination cannot be released yet". It quotes the empty line, then "Submit and release are refused until then", with **Find forms** (`review.tsx:106`) |
| Review list header | "1 warning (shown and recorded)": only the warning row is under it, and there is no error row |
| "The draft passes validation" | never shown (`lineBox` includes the box, `review.tsx:76`) |
| To review empty state | "… N combinations have nothing to release yet" (`to-review.tsx:100`) |
| Submit API | 400 "Fix 1 problem before submitting: Nothing to release yet", which matches the box's "refused" |
No two places contradict each other. Review and To review use the same words ("nothing to release yet"). The Overview tile speaks only for rules and checks, so it does not repeat those words; that is consistent with F8 and with UX-A1 review m2. I did not raise it as a finding.

## Findings
1. **Nit: the box's Find forms opens the Forms tab, but not on a control called Find forms.** Bug class: action label and landing differ.
   * On a draft whose find has already run (every sample), the Forms tab's button reads "Find again". The box's link (`web/src/pages/review.tsx:106`) does not focus it.
   * The header's own "Find forms" step does focus it (`web/src/components/next-step.tsx:39`, `focusFindForms`).
   * The control exists and the page holds it, so Done-when 2 holds.
   * Fix: land the same way as the next step (focus `[data-find-forms]`), or name the link "Open Forms".
* The earlier Nits are resolved or still stand:
  * Round 644331f Nit 2 (hand-typed code) is resolved: the API, the web and the TS test import `NOTHING_TO_RELEASE`. `check_pl19_numbers_browser.cjs:67` still spells it out, but it is a CommonJS browser check that cannot import the TS engine, which is accepted.
  * Round 644331f Nit 3 (the comment) is fixed (`contracts/review-queue.ts:60-62`).
  * Fresh-1fcde81 Nit 1 ("no problem blocks release · N forms to map") stands. I refer to it and do not raise it again.

## Earlier Important findings (all rounds), checked on this head
* Round 1 I1 (two counts on Review): fixed. The card and the list add up on all six.
* Round 1 I2 (the strip contradicted the next step): fixed.
* Round 1 I3 (the count came from another list): fixed.
* Round 2 finding 1 (Live read "Nothing to do"): fixed (`engine/setup-checklist.ts`, `programs.ts`).
* Round 644331f I1 (empty draft "no problem blocks release" beside an error row): **fixed in f214cdf.** The row is gone, the card says "nothing to release yet", the box says it once with a way forward, and a test fails without the fix.

## Scorecard (screen-review)
* D1 requirement fit: Met (one count in the five places, tested).
* D2 data integrity: Met (API parity 87/87).
* D5 stability: Met (no page error on either walk).
* D8 orientation: Met.
* D9 flow: Met (box to Forms; header to Confirm who can apply).
* D10 words: Met (Nit 1 only).
* D11 feedback: Met (the header counts only what is under it).
* D12 visual: Met (warn box in the same form as the no-form-line and no-document-line boxes).
* D13 accessibility: Met (axe clean on the empty Review at 1440 and 1024 px; keyboard reaches Find forms).
* D14 team look: Met.
* D15 speed: Met (no wait over 1 s on the walk).
* D16 testability: Met (the new step fails without the fix).
* D19 closure: Met.
* D3, D4, D6, D7, D18: N/A.
* D17, D20: simulated only.

BIC-01 to BIC-20 (EXPERIENCE §6): N/A. This is a Studio (content) screen, not a case-side one.

## Questions (left-out work, P-582)
* The question from the fresh review of 1fcde81 still stands: the expert's own "Confirm who can apply" (P-176 Q1) needs its own row.

## Could not check
* I used scripted headless Chromium, not a visible browser.
* I did not check a real screen reader, 200 % zoom, or an intended user's unaided walk (D17/D20 belong to the founder).
* I did not reach To review's "Needs you" empty state live, because Visitor visa's 7 problems keep a row there. I checked its words in code (`to-review.tsx:100`), and the earlier fresh reviewer saw them live.
* I did not re-run B83, screen01, x1 or qa119 (the builder reports them green on this head).

## Earlier rounds (history)
* Round 1, 67f96a4f69: Changes (I1, I2, I3). All were fixed in 7518d273ac.
* Round 2, 054cfaabf2: Block (Live read "Nothing to do"). Fixed in 1fcde81ee2.
* Fresh reviewer, 1fcde81ee2: **Approve** (0 Important; Nit "no problem blocks release · N forms to map").
* Fresh reviewer, 644331f3b0: **Request changes**.
  * I1: the empty-draft Review tab said "no problem blocks release" beside an error row.
  * Nits: the hand-typed `nothing_to_release` code, and the stale `contracts/review-queue.ts` comment.
  * All were addressed in f214cdf0f5.

**Verdict: Approve**

Reviewer: Approve f214cdf0f5a7f1f3d30798b82cf0476cf8b0c37b
