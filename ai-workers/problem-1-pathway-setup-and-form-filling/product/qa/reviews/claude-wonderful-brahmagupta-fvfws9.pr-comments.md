# PR #6683 (PL-22-K4, Program structure): lines for the Lead to post (P-911)

Reviewer: Changes 250f2702bc95317d7dba49e95f5a8f564686d4f0

Reviewer: Approve 140f43cb741aad24281e31d10da0730c775e8a1d

Reviewer: Approve 1e1e573e3eeec1f79874297e50bac5699bcb15ea

## For the Lead
* Round 1 (250f2702bc): Changes. I1 (a click hid the reason) was fixed in b943f2af6f with fail-first steps. I2 (D3 7) was handled on Lead 17's ruling in 140f43cb74 (try 2 of 3): the intro line and the legend moved, word for word, into the title's info tip.
* Round 2 (diff since 250f2702bc, plus the independent S-B re-score with the PL-22a method): Approve 140f43cb74. D1 (K4 part) is 8, D3 is 8 and D11 is 8; the weighted score is 6.6.
* 1e1e573e3e holds records only (review files and the PR body); the same reviewer confirmed Approve on it, diff only. After it comes one more records-only commit, this file.
* For your eye: the reviewer calls D3's 8 "the low edge". The method's raw count is 248 words at 1440 against the rubric's ~120, which read literally would be 7. The reviewer holds 8 because the excess is the 12 tree rows in view; only 59 words of page text sit above the tree. D3 is not under 8, so per your brief no question is posted. Say if you read it otherwise.
* Open Nits, not changed (a fix would be a new push and a third round):
  * `Tip keepOnPress` ignores every close while the control is focused, not only the press's own close. After a click, the reason stays until Escape or blur, and two reasons can show at once.
  * At 375 px the tip covers the row name.
  * Both could go in a follow-up row.
* Checks:
  * w1_structure_browser 149/149.
  * The 12 configuration suites pass. forms_s4_library missed one 1 s speed line under shared load and passed 114/114 alone.
  * GJ15, GJ6 and GJ4 pass, each exit 0.
  * axe 0/0 at 1440, 1024 and 375; no sideways scroll at 375.
* Then: `gh pr ready 6683` and the label `review: approved`. My PR comment with the D3 question was blocked in this cloud session, so the question and your answer are in the PR body only.

## After "Lead read a9de442b87" (13 Dec)
CI `types` failed on a9de442b87 with "web/src/components/status.tsx(35): TS2322: Type 'RefObject<HTMLElement | null> | undefined' is not assignable to type 'Ref<HTMLButtonElement> | undefined'". The error was this PR's own.
* Fixed in 41aa482a90: a one-line type change (the `keepOnPress` trigger ref is `useRef<HTMLButtonElement | null>`), with no runtime change.
* Local `npm run typecheck`: tsc web 0 errors, "PASS no new type errors" (15 known), exit 0.
* The same reviewer looked at the diff only and approved; the line to post:

Reviewer: Approve 41aa482a90df0c803bb99f1ef74f642445319de5

* The head after 41aa482a90 is this file only (records). If the gate needs a line on that exact head, a "Lead read <head>" covers it.
