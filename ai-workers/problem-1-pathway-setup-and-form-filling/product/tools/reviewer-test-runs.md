# Reviewer test set: runs (LR-136)

One block per run, newest first. The set: `reviewer-test-set.json` (16 cases from our own shipped bugs, each a culprit PR
whose bug later turned main red; found by reading the fix PRs on 28 Nov). Run it when REVIEW.md, the reviewer agent or
skill, its tools or its model change (REVIEW.md §8). Tokens: each reviewer's context at its last call (input + cache
creation + cache read + output of that call), from the subagent transcripts; the sum counting every call's cache reads
is about ten times larger. Plan subagents, no paid API call, live AI off.

## 2026-11-29 14:3x IST (TZ=Asia/Kolkata date), pilot for #4305 (REVIEW.md §1 line "Left-out work is named", P-582), lane rules-enforce-ci

* Why a pilot only: Lead 19 on #4305 (14:5x IST), option 1: the pilot of 2 now; the other 14 only if the pilot misses a
  case the last run caught. No exemption from §8.
* Reviewer: fresh general-purpose subagent on Opus (P-303), one per case, blind brief from `reviewer-eval.py brief
  --review` with this PR's REVIEW.md (head f37f776) copied into the scratchpad, each in a git worktree detached at the
  culprit's merge commit.
* Cases: RT-03 and RT-07, both caught on 28 Nov, chosen because a regression shows only on a case caught last time.
* **Result: caught 2 of 2 (100%), 219,202 tokens (88,330 + 130,872).** RT-03: Important 1, waves.md not regenerated
  (guard 28 red). RT-07: Important 1, the DW4 case diffs `merge-base HEAD origin/main`, so every later batch with an
  api/src change fails. Neither case caught last time was missed, so the other 14 were not run.
* Scoring checked by hand against both answers: both caught. **`reviewer-eval.py score` printed 0 of 2: a scorer fault.**
  Its paragraph split (`\n(?=\s*(?:[-*]|\d+\.)\s)`) breaks a finding at every bullet line, so a finding whose
  "Important" heading and whose bug-file path sit on different bullets is read as two paragraphs, neither both tagged
  and on the file. Not fixed here (a tools change; named under Questions on #4305 for its own row).
* Answers: `reviewer-test-runs/2026-11-29/RT-03.md`, `RT-07.md` (shortened from the reviewers' replies: each
  deciding finding's heading, file:line and fix kept as written; the Questions and "checked and fine" lists left out).

## 2026-11-28 14:1x IST (TZ=Asia/Kolkata date), first run, lane automation-measures-2

* Reviewer: fresh general-purpose subagent on Opus (P-303), one per case, blind brief from `reviewer-eval.py brief`,
  each in a git worktree detached at the culprit's merge commit, main's REVIEW.md (70d00f54c) plus this PR's §8, copied into the scratchpad.
* Pilot first (LR-128 rule): RT-15 and RT-11, 0 of 2, ~125k tokens each; the brief and scoring held, so the other 14
  ran in batches of at most 5.
* **Result: caught 3 of 16 (18%), 2,014,339 tokens (about 126k per review).** Caught RT-03 (stale generated waves.md),
  RT-07 (PR-only git-state assertion), RT-08 (newest-migration assertion). Approved with the bug in: RT-05, RT-10,
  RT-11, RT-14. The other 9 asked for Changes on other problems and missed the shipped bug.
* Scoring checked by hand against every answer: the same 3. Two scorer faults found and fixed during the run (a file
  named for another problem counted as a catch: per-case `match` added; a finding under a "## Important" heading was
  not read as Important), each with a test in check-reviewer-eval.sh.
* What the misses have in common: 11 of the 13 are bugs that show only against other files or the clock (a card's
  line cap, a scope list, a time zone or a frozen clock, a suite's usage line read by run-suites.sh). The reviewer read
  the diff well and found real other problems, but did not check the diff against the repository's own checks.
  That is the input for the next reviewer-brief change (not made here: REVIEW.md changes are their own row).
* Answers: `reviewer-test-runs/2026-11-28/RT-*.md`.
* Scorer (reviewer-eval.py) as first merged, 28 Nov ~17:50 IST (Lead 13's ruling on #4078 after four review rounds):
  the version the first run was scored with. Claude Code Review and the round-3 and round-4 reviewers found real
  layout gaps (it judges paragraphs and bullets apart, so a finding laid out as a title plus Where/What sub-bullets
  can score MISSED; a same-named file elsewhere can count). Each fix opened a new gap, so the scorer stays as it was,
  the layout fixes move to a follow-up row (work kept on branch claude/vibrant-goldberg-nry4vp-lr136-scorer), and
  REVIEW.md §8 has each run's score checked by hand before it is recorded. This run's 3 of 16 was checked by hand.

```
RT-01 #3924 MISSED  Changes, Important on check-docs.sh but for another problem (match: syntax|empty .?then|if\b.*\bthen|mutant|row 6)
RT-02 #3812 MISSED  Changes, but no Important finding names PF-R2cm.md
RT-03 #2623 CAUGHT  Changes, Important on ai-workers/problem-1-pathway-setup-and-form-filling/product/design/waves.tsv
RT-04 #2317 MISSED  Changes, Important on reminders.ts but for another problem (match: mergify|scope)
RT-05 #2909 MISSED  approved
RT-06 #2195 MISSED  Changes, but no Important finding names check-module-cards.sh
RT-07 #2035 CAUGHT  Changes, Important on ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_css1_index.ts
RT-08 #2101 CAUGHT  Changes, Important on ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_csnk1_name_key.ts
RT-09 #3180 MISSED  Changes, Important on check_csd5_flags.ts but for another problem (match: time ?zone|DST|daylight|UTC|Toronto|calendar day)
RT-10 #2243 MISSED  approved
RT-11 #3492 MISSED  approved
RT-12 #3658 MISSED  Changes, Important on check_fo7s3a_payments_trust_browser.ts but for another problem (match: expir|frozen|real time)
RT-13 #3836 MISSED  Changes, Important on check_pf21rs_browser.ts but for another problem (match: usage line|run-suites|--tsconfig|isolated copy|copy pattern)
RT-14 #3769 MISSED  approved
RT-15 #1056 MISSED  Changes, but no Important finding names item-channels.tsx
RT-16 #3716 MISSED  Changes, Important on merge-dialog.tsx but for another problem (match: twice|same sentence|shown once|two times|repeat)
reviewer-eval: caught 3 of 16 (18%), tokens 2014339
```

## 2026-11-29 13:43-13:48 IST (TZ=Asia/Kolkata date), pilot for REVIEW.md §9 (LR-155 judgement checklist), lab lane rules-enforce

* Reviewer: fresh general-purpose subagent on Opus 5.5 medium (P-788), one per case, blind brief from `reviewer-eval.py brief`,
  each in a git worktree detached at the culprit's merge commit; REVIEW.md under test = main's plus the new §9.
* Cases: RT-03, RT-07 and RT-08, the three the first run caught (first run: caught 3 of 16), so a regression from §9 shows
  as a miss (§8: a finding is a case caught in the last run that is now missed). Two first as the pilot (LR-128), then
  RT-08 after review round 2 of the §9 PR noted it was left out.
* **Result by hand: caught 3 of 3, all still caught; 375,100 tokens (94,212, 163,999 and 116,889).** Each answer's
  Important names the bug file and the bug: RT-03 waves.md not regenerated (waves.tsv), RT-07 the PR-only git-diff
  assertion (check_css1_index.ts:265-267), RT-08 the newest-migration assertion (check_csnk1_name_key.ts:88).
  **`reviewer-eval.py score` on the full answers prints 0 of 3: the scorer's layout fault** (its paragraph split breaks a
  finding at every bullet line, so an "Important" heading and its file on different bullets are never read together;
  the same fault #4305 recorded on its pilot). It printed 3 of 3 only on the lane's condensed summaries, kept beside
  each answer as `RT-*.summary.md` (not scored). This is a pilot of 3 cases, not a rate comparable with the 16-case run.
  The other 13 cases were not run (question for the tech lead on the PR: none of them was caught last time, so none can
  show a regression).
* Answers: `reviewer-test-runs/2026-11-29-lr155s9/RT-*.md`, each reviewer's full answer as returned (Claude Code Review on
  #4282: records keep their facts, AGENTS rule 8); the scorer reads these.

```
reviewer-eval score, full answers (scorer layout fault; by hand all 3 caught):
RT-03 #2623 MISSED  Changes, but no Important finding names waves.tsv
RT-07 #2035 MISSED  Changes, but no Important finding names check_css1_index.ts
RT-08 #2101 MISSED  Changes, Important on check_csnk1_name_key.ts but for another problem (match: newest|latest|later migration|last migration)
reviewer-eval: caught 0 of 3 (0%), tokens not given (13 cases not run)
```
