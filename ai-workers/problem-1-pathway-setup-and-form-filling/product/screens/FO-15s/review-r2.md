# FO-15s review, round 2 (same reviewer, 5 Dec; head f104e65a24ffb31b4626c62d91a20783da821c3c)

**1 Important, 2 Nit, 0 Pre-existing.** Round 1's Important is fixed, and so are the breaker's four Majors. One new bug
sits in the round-1 fix for "7e": once a number field is flagged, emptying it does not clear the flag, so Run is refused
even though the message says "or leave it empty".
Scope read (P-277, round 2 is diff only): `git diff 89970405a0..f104e65a24` (service.ts, assessment-panel.tsx,
run-sheet.tsx, the browser check, concept.md), answers-r1.md, break-report.md. I raise nothing outside that diff.
Ran: the builder's check on my own copy (`rev2_fo15s`, :4563, PLATFORM_IDENTITY=local): **55/55 passed**, run three
times (M2 list timing 652 ms). Then a scratch Playwright probe (not committed) on the same copy. The copy is stopped and
its database removed. Live AI off, US$0.

## Round-1 findings, checked
* **Round-1 Important 1 (the tests did not prove B1, M1 and M2): fixed.** M2: "M2 pass" empties an answered yes/no fact
  and runs again; the stored row is gone and the card shows its "Answer:" link (`check_fo15s_assessment_browser.ts`,
  section "M2"). M1: `history?limit=1` gives `current` 2 and `items` 1. B1: the Owner's board load asks 0 `/assessment/`
  routes. Each check fails if its rule is undone.
* **Round-1 Nit 2 ("7e" dropped silently): fixed for the case reported**, with a test ("nit 1 fail"). Finding 1 below
  is a new bug in this fix.
* **Round-1 Nit 3 (board read cost, 20,000 cap): fixed** together with breaker MJ-2.
* **Round-1 Nit 4 (stale field note): fixed.** The note now reads "Saved when you run." or "Cleared when you run…"
  (`run-sheet.tsx:153-154`), with a test ("nit 3").
* **Breaker MJ-1 (a long word widens the page): fixed.** `[overflow-wrap:anywhere]` is on reasons, missing answers,
  overrides, reviews and History lines (`assessment-panel.tsx:92,95,111,112,161`). The test puts a 476-character word in
  an override and a review, opens History, and finds no sideways scroll at 375, 1024 and 1440.
* **Breaker MJ-2 (badges dropped past 20,000 runs): fixed.** `badgesOf` (`service.ts:108-125`) is one DISTINCT ON read
  per root and program. Its order is `created_at DESC, id DESC`, its newest override is `at DESC, id DESC`, and erased
  runs are left out. That is the same as `currentRuns` and `badgeRuns`, so the list's word cannot differ from
  `GET badge`. It has no cap and loads no full result. The test adds 21,000 newer runs on another prospect and checks
  that P1's list badge equals its own badge, in under 1 s. The test fails on the old `take: 20000`.
* **Breaker MJ-3 (Run turned "maybe" into No): fixed.** Run sends only the fields typed in this sheet
  (`run-sheet.tsx:73`). A value the form cannot show appears as "<value> (as stored)", with a test ("breaker M3"). I also
  probed choosing Yes and then going back: the "(as stored)" option goes away once Yes is chosen, so the person cannot
  pick "maybe" again and send `false`. Good.
* **Breaker MJ-4 (target size with 7+ links): fixed.** `min-h-6` (24 px) is on each "Answer:" link
  (`assessment-panel.tsx:98`). The check runs axe with `wcag22aa` (which includes target-size) at 375 on a card with at
  least 7 links.
* **Breaker minors:** mi-1 is the same as round-1 Nit 2. mi-2 (focus moves to Reason, `run-sheet.tsx:84`) and mi-3
  (`ranBefore` read from `current`, `assessment-panel.tsx:48`) are fixed in the code; see Nit 2. mi-4 is not fixed, and
  the builder gives a reason (a minor-bugs line); I accept it. mi-5 is fixed through MJ-3.
* **Restructure:** RunSheet now mounts only while it is open (`assessment-panel.tsx:69`), and its programs come from
  `picked ?? opening` with no effect setting state. Each opening starts fresh, and the keyboard checks still see focus
  return to Assess. Sound.

## Findings
1. **Important: emptying a number field after "7e" leaves the error up, and Run stays refused (bug class: stale
   validation state; added by this change).** `run-sheet.tsx:124` updates `badNumber` only from React's `onChange`, and
   `:146` passes `validity.badInput` only from there. React fires `onChange` on a number input only when `.value`
   changes. "7e" already has `.value` "", so when the box is emptied `.value` is still "" and no event reaches the
   handler. The flag stays set, and `submit` (`:93-94`) keeps refusing with "Enter a number, for example 3, or leave it
   empty." even though the box is empty. Reproduced on my copy: type "7e" in `person.pnp_teer_category` (error shown),
   press Ctrl+A then Backspace (box empty, error still shown), press Run (sheet stays open, 0 runs). The person gets
   out only by typing a digit and deleting it, or by closing the sheet. A comma decimal such as "7,5" leads to the same
   dead end. This breaks BIC-13 (errors that say how to fix them) and the field's own message.
   Fix: read the field's live state when the person presses Run rather than from state that events may never update,
   for example `document.getElementById(factFieldId(f.role, f.key))?.validity.badInput` for each number field in
   `submit`, also on `blur`/`input` through a native listener. Test: type "7e", empty the box with the keyboard, Run →
   no `[data-fact-error]`, one run, and the stored answer handled as an emptied field (kept if it was never answered,
   cleared if it was).
2. **Nit: two breaker minor fixes have no test (test proves nothing, minor).** Focus moving to Reason after the server
   asks for one (`run-sheet.tsx:84`) and `ranBefore` read from `current` (`assessment-panel.tsx:48`) can be undone and no
   check fails. Fix: in "J7", assert that `document.activeElement` is `[data-assess-reason]` after the 400. Add a check
   with `history` paged so that the program's run is not on page 1 and the Reason field still shows.
3. **Nit: leftover props (cleaner form).** RunSheet is mounted only when `sheet?.kind === "run"`
   (`assessment-panel.tsx:69`), so its `open` prop is always true and `opening={sheet?.kind === "run" ? … : {}}` is
   always the first branch. `enabled: open` in `run-sheet.tsx:34` and the comment on the prop no longer mean anything.
   Fix: drop `open` and pass `sheet.opening`.

## Journey test (reviewer, round 2, 5 Dec): 9/10, pass
Round 1's journeys stand (J1-J7 and mine), and round 2 re-walks the changed parts: a long word in an override, a review
and History at 375, 1024 and 1440; 21,000 runs on the List; a stored "maybe" and a Run that does not touch it, then
Yes and back; "7e" refused; "7e" then emptied (Finding 1); the Owner's board request list.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | every journey ends on the card or badge; Finding 1 can be got round by closing the sheet |
| Next step obvious | 1 | one primary action; "Answer:" links focus the field |
| Plain words | ½ | door wording still carries "Sample wording of the fact" (round 1, challenge m6) |
| Feedback and state | ½ | the note now matches what was typed; Finding 1 is a refusal that contradicts its own message |
| Correct data | 1 | untouched values kept (M3), emptied answers cleared (M2), list badge equals `GET badge` |
| Error recovery | 1 | errors appear at the field and the sheet stays open; focus moves to Reason |
| Accessibility and sizes | 1 | axe (WCAG 2.2 AA, target-size) clean at 375 with 7+ links; no sideways scroll with long words |
| Speed | 1 | List with 21,000 runs in 652 ms |
| Visual quality | 1 | lead-375/1024/1440.png show the long word wrapping inside the card |
| Trust and sources | 1 | unchanged: URL and read date per rule, disclaimer, Sample marks |
Could not test: a real screen reader; an intended user's own walk without help (D17 and D20 stay with the founder).

Round 2 is the last round (REVIEW.md §6): one Important is open, so the verdict is Block and the tech lead decides. The
fix is small and is set out in Finding 1. A push after this is a diff-only review only with the tech lead's
`Lead allows round 3:` line, or else a fresh reviewer's verdict goes on a `Fresh reviewer:` line.

Verdict: Block f104e65a24ffb31b4626c62d91a20783da821c3c
