# LR-138: the first repeated review finding (29 Nov 2026)

Lab register row LR-138 (A426): "a finding repeated on 3 PRs becomes a REVIEW.md line, a lint or a check (system, not
instance)". Done when: "rule in RULES with its enforcer; first instance recorded". The tech lead writes the RULES line.
This page records the first instance, which the enforcer `product/tools/repeat-findings.py` found. Written by the
ship-security cloud lane (Opus 5.5 medium) for the tech lead.

## How it was found

`python3 product/tools/repeat-findings.py --github 7` was run on main 610fb3e54 at 01:48 IST on 29 Nov. It read 1,433
findings from 388 sources: the review.md and break-report.md files under product/screens, plus 7 days of PR comments.
Four groups appear on 3 or more sources. Three of them are one bug class written three ways, so they are recorded here
as one instance. The fourth is a process note, not a code finding (below).

## The instance: "a rule's test does not fail when the rule is removed"

Bug class: **test proves nothing**. The test named for a rule passes with the rule deleted, so it guards nothing.

| Group the tool printed | Sources | Where |
|---|---|---|
| "removed test fails rule" | 12 | #3657 and screens/AUD-3-3, B135, BK-19, C1.3-employer-link, FO-4sf, FO-9a-won, PF-4c, Q2-line-holders, QA-309, r1-96-p1, r1-96-p2 |
| "failing rule test" | 3 | #3037 and screens/M3-S3, PF-13c |
| "nothing proves test" | 3 | #3998, #4008 and screens/PF-8b-f6 |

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
   removed, and the test that then fails, with its exit code. brief-check.sh refuses the PR without it. This is
   evidence only; it does not run anything.
2. **Mutation step for the named test, medium.** The PR body names `Mutation: <file>:<line> <test>`. A CI step applies
   the deletion on a scratch copy, runs that one test, and fails when the test still passes. This is the guards.d
   pattern brought to app code.
3. **A mutation-testing tool (Stryker, for example), heaviest.** It would go through STANDARDS §1 first.

When the fix lands, its PR adds a line to `product/tools/repeat-findings-handled.tsv`:
`test fails removed rule<TAB><where the fix lives>`. From then on `repeat-findings.py` lists the group as covered.

## The fourth group, not an instance

"edits merges refresh second whichever" (#2444, #2590, #2595) is reviewers telling two PRs that touch one file which of
them must refresh after the other merges. It is a merge-order note, not a code defect. The merge queue already serialises
these. It needs no fix: it stays visible in the report, and no handled line is needed.

## How the enforcer runs

* **ci:** `python3 -I product/tools/repeat-findings.py --self-test` (8 planted cases) in the tools step.
* **The Lead's weekly check:** `python3 product/tools/repeat-findings.py --github 7`. With `--check` it exits 1 while a
  group on 3 or more sources has no handled line. It is not in ci with `--check`, because today's open instance would
  turn every PR red until its fix lands.
