# LR-138: the first repeated review finding (29 Nov 2026)

Lab register row LR-138 (A426): "a finding repeated on 3 PRs becomes a REVIEW.md line, a lint or a check (system, not
instance)". Done when: "rule in RULES with its enforcer; first instance recorded". The tech lead writes the RULES line.
This page records the first instance, which the enforcer `product/tools/repeat-findings.py` found. Written by the
ship-security cloud lane (Opus 5.5 medium) for the tech lead.

## How it was found

`python3 product/tools/repeat-findings.py --github 7` was run on main 610fb3e54 at 01:57 IST on 29 Nov. It read 3,225
findings from the review.md and break-report.md files under product/screens, plus 7 days of PR comments. A screens
folder and the PR its review names count as one PR. 13 groups appear on 3 or more PRs, every one uncovered. Three of
them (20, 4 and 3 PRs) are the same bug class written three ways, and are recorded here as the first instance. The others are listed
at the end, for the tech lead's choice of next instance.

## The instance: "a rule's test does not fail when the rule is removed"

Bug class: **test proves nothing**. The test named for a rule passes with the rule deleted, so it guards nothing.

| Group the tool printed | PRs | Where |
|---|---|---|
| "removed test fails rule fail" | 20 | #3657 (= screens/AUD-3-3), screens/AUD-4, B104-checkpoint-stage-one, B135, BK-19, C1.3-employer-link, CS-D6-2, FO-3a2b, FO-4sf, FO-5, FO-9a-won, FO-9s, PF-4c, Q2-line-holders, QA-309, QA-439-question-order, c92, qa-445, r1-96-p1, r1-96-p2 |
| "nothing proves test" | 4 | #3998, #4008, screens/PF-8b-f6, PF-F1b |
| "failing test green leaves removing" | 3 | screens/CS-D6-2, PF-10a, PF-F1 |

Examples, word for word:
* screens/C1.3-employer-link: "the race test passes with the row lock removed (STANDARDS §7 [M] 'a rule's test fails
  when the rule is removed')".
* screens/QA-309: "the new Done rule and the case mapping fail no test when they are removed".
* #3998: "the `OS32 comments` mutation row survives (bug class: test proves nothing)".

**Why this is system, not instance.** The rule is already written down three times, and reviewers still find the gap
on PR after PR:
* STANDARDS §7 [M]: "a rule's test fails when the rule is removed".
* REVIEW.md §1: "is each proved by a named test that would fail without the change?".
* REVIEW.md §3 names "test proves nothing" as an example bug class.

The only part enforced by a machine is the pipeline's own tools: the guards.d mutation rows, where
`check-guards.sh --mutate` proves each guard test fails with its guard off. App code has no such check, so the fix is
found in review, late, round after round.

**Recommended system fix (the tech lead decides):** a check, not another line of text. In order of cost:
1. **pr-rules line, cheapest.** A PR that changes app code names, under "Done when", one mutation per rule: the rule
   removed, and the test that then fails, with its exit code. pr-rules refuses the PR without it. (Landed as a pr-rules step, product/tools/mutation-check.py, #4216.) This is
   evidence only; it does not run anything.
2. **Mutation step for the named test, medium.** The PR body names `Mutation: <file>:<line> <test>`. A CI step applies
   the deletion on a scratch copy, runs that one test, and fails when the test still passes. This is the guards.d
   pattern brought to app code.
3. **A mutation-testing tool (Stryker, for example), heaviest.** It would go through STANDARDS §1 first.

The fix (option 1, the tech lead's choice on #4198) landed with three lines in `product/tools/repeat-findings-handled.tsv`,
one per group: `removed test fails rule`, `test failing removing`, `nothing proves test`. `repeat-findings.py` now
lists all three as covered. Note: `nothing proves test` is also REVIEW.md's own example tag, so a later group tagged "test proves nothing" about tooling (which the mutation step skips) would read covered too; narrow that key if such a group appears.

## The other repeats (candidates for the next instance)

Each is uncovered and seen on 3 or more PRs on 29 Nov (labels as printed; PR counts):
* "characters invisible reason accepted database" (5), with "invisible passes text characters blank" (3): text made of
  invisible or bidi characters passes a "filled" or reason check. A shared text validator would answer both.
* "day utc firm's today use" (5): "today" is the UTC day, not the firm's day (P-607).
* "long name page sideways zoom" (4): a long unbroken name pushes the page sideways at 720 px or 200 % zoom.
* "characters units utf- counts limit" (3): a length limit counts UTF-16 units, not characters.
* "lone reason surrogate gives nul" (3): a lone surrogate or NUL in a reason gives a 500.
* "file nothing add added files" (3): a large upload on a door without its own line gets vague words.
* "key answer echoed full names" (3): a key or answer echoed back in full.
* "main merged now plus says" (3): a stale "plus seven merged" comment. This is wording only.
* "edits merges refresh second whichever" (#2444, #2590, #2595): reviewers telling two PRs that touch one file which
  must refresh after the other merges. It is a merge-order note, not a defect. The merge queue serialises these, and
  it needs no fix.

## How the enforcer runs

* **ci:** `python3 -I product/tools/repeat-findings.py --self-test` (11 planted cases) and a plain run, which exits 2
  if no finding is read (format drift), in the tools step.
* **The Lead's weekly check:** `python3 product/tools/repeat-findings.py --github 7`. With `--check` it exits 1 while a
  group on 3 or more sources has no handled line. It is not in ci with `--check`, because today's open instance would
  turn every PR red until its fix lands.
