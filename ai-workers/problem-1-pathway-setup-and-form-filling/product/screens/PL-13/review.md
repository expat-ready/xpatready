# PL-13 (CR-357) review: consent checkbox 24 px on the signing page (QA-924)

Reviewer: fresh Opus context, round 1, full review of head `0a6319a7d336977aa5892f9630874757c660925c` (branch `claude/trusting-wright-rmz4ix`, base origin/main 145bf8b43a). Root `REVIEW.md` applies. Live AI off, US$0.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.** Risky PR (REVIEW.md §5)? No: no money, sign-in, schema, migration or CI files touched.
Fix PR: **root cause**. The box was drawn `size-5` (20 px). It is now `size-6`, and the walk now always scores the box, so the size cannot slip back without a failing test.

## What I checked (my own isolated copy `rev_pl13`, :4491, started and stopped by me)
* Diff (`git diff 145bf8b43a..HEAD`): 3 files, all on the row's touch list plus the PR-body record. `sign-page.tsx:236` `size-5` → `size-6`. In `check_pl13_pay_sign_mobile_browser.ts:215-219` the `if (QA924)`/NOTE branch becomes one unconditional `ok(...)` (`cbOk` = width and height ≥ `MIN - 0.5`, `MIN = 24`, line 38). `tests/qa/check_qa924_consent_checkbox_size.ts` is unchanged.
* `tests/qa/check_qa924_consent_checkbox_size.ts 4491 xr_studio_rev_pl13`: **50/50, exit 0**. Line: `PASS QA-924 (Minor): the consent checkbox is at least 24 × 24 px at 375×812 without any exception — {"width":24,"height":24}`.
* `tests/check_pl13_pay_sign_mobile_browser.ts 4491 xr_studio_rev_pl13` (no QA924): **50/50, exit 0**, with the same QA-924 PASS line. The line is scored whether QA924 is set or not.
* Mutation: I did not rebuild a copy with `size-5`, because I was told not to edit code. I checked it by reading the code instead. The `ok` is now unconditional, and 20 < 23.5, so the line fails and the run exits 1. This matches the row's own record ("fails today 49/50 with 20 × 20") and the builder's 49/50 runs.
* Alignment: I ran a throwaway Playwright copy of the walk outside git, then deleted it. It measured the box against the label's first line and took screenshots at 1440, 1024, 375 and 200 % zoom (720 px). No sideways scroll at any width (scrollWidth = viewport).

| Width | Box top / centre | Label first line: top / centre (line-height 20) | Box centre below line centre |
|---|---|---|---|
| 1440 | 623 / 635 | 621 / 631 | 4 px |
| 1024 | 623 / 635 | 621 / 631 | 4 px |
| 375 | 711 / 723 | 709 / 719 | 4 px |
| 720 @ 200 % | 1478 / 1502 (48 px box) | 1474 / 1484 | 18 px at 2× (≈ 9 px at 1×) |

## Findings
1. **Nit: box sits low against a one-line label** (bug class: vertical misalignment). `sign-page.tsx:236` keeps `mt-0.5` (2 px) from the 20 px box. The box is now 24 px against a 20 px text line (`text-sm`), so its centre is 4 px below the first line's centre. It was 2 px before. You can see it at 1440 px, where the label is one line: the box's bottom edge hangs below the text. At 375 px the label wraps to two lines and the gap hardly shows. Fix: `-mt-0.5` (2 px upward) puts the box centre exactly on the first line's centre (top −2, centre 10 = line centre 10). Or use `items-center` only while the label is one line. Optional, does not block.
2. **Nit: one PR-body sentence is inaccurate** (bug class: claim not matching measurement). `product/qa/reviews/claude-trusting-wright-rmz4ix.pr-body.md`, "What could break": "the label's first line sits 2 px higher next to it … still aligned to the first line". Measured: the label is where it was, and the box now reaches 4 px further down (bottom 647 against the line's bottom 641). The box centre is 4 px below the text centre. Fix: reword to the measured offset, or apply Nit 1.
3. **Pre-existing: stale header comment** (bug class: stale comment). `tests/qa/check_qa924_consent_checkbox_size.ts:4-5` still says "drawn 20 × 20 px … Fails today". With this PR the wrapper is also redundant, because the walk scores the box without QA924. The row says to leave the file unchanged, so this is not for this PR. qa can refresh or retire it when it closes QA-924.

## Done when (PL-13 row, BACKLOG.md:1240) against evidence
* qa924 check passes, box ≥ 24 × 24: **met** (my run, 50/50, 24 × 24).
* Walk at 375 × 812 passes sign and pay in test mode, no sideways scroll, every target ≥ 24 px: **met** (my run, 50/50; per-state target and scroll lines PASS).
* "with no NOTE": **met, read as written in context.** The row's own text says the walk "stays green with a NOTE: the consent checkbox …". "No NOTE" therefore means the QA-924 NOTE, and that NOTE is gone (the branch is deleted, line 219). Two NOTEs remain, and neither is a defect this row owns. (a) The inline link "Open the signing page in a new tab" (250 × 17) passes SC 2.5.8 by the inline-text exception: an information line, not an open finding. (b) QA-923 is a separate open UX Minor on the return page after paying, outside the touch list. I agree with the builder's recommendation. Turning either into a failure would be new scope.
* Mutation back to `size-5` fails both checks: **met by reading the code** (unconditional `ok`), plus the builder's runs. Not rerun by me (see above).

## Screen review checklist (screen-review skill, cut to this S-size fix)
* Concept: no `screens/PL-13/concept.md` exists. The row is the brief, and every item in it is done. Words, menu and behaviour are unchanged (label, error "Tick the box to agree to sign electronically", Continue/Decline).
* Standards: EXPERIENCE WCAG 2.2 AA SC 2.5.8 is now met without the spacing exception. axe states in the walk PASS. 1024 px and 200 % zoom have no sideways scroll, and the box scales to 48 px. Keyboard: native checkbox, untouched.
* Code: a class change only. No API, data, authorisation or concurrency surface. The rule's test fails when the rule is removed (see Mutation).
* D1–D20 and BIC-01–20 (case-side scorecard): N/A here. This is the client-side public signing page and the change is one size class, so a full scorecard adds nothing. D17/D20 are simulated only.
* REVIEW.md §9 judgement rules: 12 (every file in the diff belongs to the row) holds; 80 (no account or key) holds; 99 (wording) is Nit 2 at most. Graph check: the builder reports `graph.mjs --check` exit 0. I did not rerun it.

## Journey test (reviewer role, the one score for this check)
Journey: Client A, on a phone, opens the emailed signing link, confirms the code, ticks consent, signs, pays in test mode. Error branch: Continue without the tick shows an error in words. I walked it as the scripted walk plus my own measurement pass at 1440, 1024, 375 and 200 %. I did not walk it in a visible browser by hand. Data underneath: the walk's own checks.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 50/50, sign and pay reach their end states |
| Next step obvious | 1 | Continue to sign, then the frame. (QA-923's return page is pre-existing, outside this diff) |
| Plain words | 1 | unchanged consent words |
| Feedback and state | 1 | refusal without the tick, in words, no frame |
| Correct data | 1 | walk's request, invoice and paid checks PASS |
| Error recovery | 1 | tick after the error clears it and continues |
| Accessibility and screen sizes | 1 | 24 px target, axe PASS, no sideways scroll at 375/1024/1440/200 % |
| Speed | 1 | no waits flagged by the walk |
| Visual quality | ½ | box 4 px low against a one-line label (Nit 1) |
| Trust and sources | 1 | test-mode payment labelled, no vendor call (routes aborted) |

**Journey score: 9.5 / 10, pass.** Not tested: a real screen reader, an intended user's unaided walk.

## Questions (left-out work, REVIEW.md §1)
* QA-923 (open, UX Minor, return page after paying) has no BACKLOG row (`grep -c QA-923 BACKLOG.md` = 0). The Lead may add one so PL-13's walk can lose its last open-bug NOTE.
* QA-924 closing in `qa/BUGS.md` and Nit 3's stale wrapper are qa's to do.

**Verdict: Approve** (no open Important).

Reviewer: Approve 0a6319a7d336977aa5892f9630874757c660925c
