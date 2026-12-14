# Review round 1: OPENER-TESTS-DRAFT (branch claude/runtime-opener-tests-draft)

0 Important, 2 Nit, 1 Pre-existing

Reviewed head: **aaad3bc62186cc2d8034f938d92a4ba0e56d1edd**. The coordinator corrected the head from 7cba6bd9ad, which does not exist in this copy. The tools change is in aaa589a49081c0878b36f79dbdc941f1db63b77a. aaad3bc adds only the PR body, so the tools diff is the same at both commits.
Risky path: pipeline file (`product/tools/qa-pr-opener.sh`). The founder merges it (REVIEW.md §5).
This is a fix PR. It fixes the **root cause**: P-915 (builder branches of records only open ready) counted `studio/tests/` files as records. It is not a symptom patch on #6886.
Journey test: not applicable. This is a shell script with no screen and nothing new on the demo. No journey score.

**The head moved during this review.** The branch is now at 7ea6983f5ae1d4680b5bc5d7a8283a615f212eae ("records: … tools change reverted by P-314"). That commit undoes both tools files and keeps only the body. This verdict covers aaad3bc, and therefore aaa589a490's tools diff (`git diff aaa589a490~1 aaa589a490`), which is the change the body's Question 0 asks the tech lead to take. It does **not** cover 7ea6983 (REVIEW.md §6: never an Approve without a review of the current head). 7ea6983 holds no opener change at all.

## What was checked, with evidence
* **Self-test on the reviewed head.** I extracted aaad3bc into the scratchpad (`git archive aaad3bc -- .github <P>/product`), because the shared copy had moved on. `bash product/tools/check-qa-pr-opener.sh` gives **86 passed, 0 failed**, and all three OPENER-TESTS-DRAFT cases pass. (Run from tools/ alone, 13 WORKFLOW cases fail because `.github/` is missing. That comes from the extract, not the PR.)
* **The mutation claim holds.** With origin/main's `qa-pr-opener.sh` swapped in, the result is **85 passed, 1 failed**, and the failing case is "OPENER-TESTS-DRAFT: builder branch of studio/tests … -> a draft" (main opened it ready). I restored the file afterwards.
* **The deviation's own claim holds.** I ran the literal ruling: line 109 without the `case "$title"` guard, so `testsf` always counts as not-records. The result is **85 passed, 1 failed**, and the failing case is the existing "P-915: qa branch whose newest commit is not 'qa:' (a hand-over) -> opens ready" at `check-qa-pr-opener.sh:266-268`. The body's reason for deviating is correct. The deviation is said in the body, not silent.
* **The shell is correct.**
  * Early break (`qa-pr-opener.sh:63`). The loop stops only once `notqa` and `notrec` are both set. A run that breaks before reaching a tests file leaves `testsf` empty, but `notrec` is then already set, so the PR is a draft either way. `testsf` only matters when `notrec` is still empty at the end, and in that case the loop has read every file. No path is lost.
  * set -u: `testsf=""` is set at `:54` before any read, so no unset expansion is possible.
  * Quoting: `testsf=$f` is an assignment (no word splitting), and every read of it is quoted.
  * The case on `$title` (`:109`) uses the same `qa:*[![:space:]]*` pattern as rule 1 (`:55`). `QA:`, `qa:` with only spaces, or any other prefix fails closed and gives a draft. The title has already been trimmed (`:101`).
  * The check sits after every skip and after the title is resolved, so it sees the final title, whether from the Title line or from the commit subject.
  * Edge cases. A symlink under `studio/tests` still sets `notrec` at `:64`. A deleted test file still shows up in the `--raw` output and makes the PR a draft, which is right because a deletion also changes what a gate proves.
* **The draft can become ready.** `studio/tests/` is not a gate file in `ready-opener.sh:10-14` (only `studio/tools/` is), so once the reviewer's Approve names the head, P-917 (the ready-opener marks a draft ready) applies. The new draft does not get stuck.
* **Can a builder defeat it?** Yes, by writing a body file Title of `qa: …` on a runtime branch of tests only. The PR then opens ready, as it did before this PR. This is not new and not made worse. Today a builder can already make its newest commit subject `qa: …` on a branch of `studio/tests` + `product/qa` only, and it opens ready through rule 1 (`:55`, `:66`), before the builder rule runs at all. Neither this PR nor the literal ruling changes that. The impact is limited: the merge still needs ci, pr-suites and Claude Approvals (`.mergify.yml`), and a `qa:` title sends the PR to the verdicts queue (`.github/workflows/pr-rules.yml:533`), where qa's own records are read. Logged as finding 3 (Pre-existing), not as an Important.
* **PR body.** The counts (83 + 3 = 86; 85/1 on main) match my runs. I did not rerun `run-suites.sh --changed`. That has no bearing here: no app or test file changes.

## Findings
1. **Nit — stale comment (doc drift).** `qa-pr-opener.sh:29-30` ("a record … or a qa path of rule 2, the PR opens ready") and `:69-70` ("or the qa paths above") still say every qa path, `studio/tests` included, is a P-915 record. Fix: add "studio/tests only under a `qa:` title (OPENER-TESTS-DRAFT)" to both, as the check file's header (`check-qa-pr-opener.sh:12`) already does.
2. **Nit — the test proves less than its name says (test proves nothing new).**
   * `check-qa-pr-opener.sh:283-285` ("a 'qa:' branch with the same paths … still opens ready") has newest commit `qa: the replay check` and qa paths only. It takes the qa route and never reaches `:109`, so it passes with any version of that line, the literal ruling included (checked by mutation). The `qa:` title exception is actually guarded by the existing hand-over case at `:266-268`.
   * `:286-288` repeats the records-only case at `:262-264`.
   * Fix: rename the first so it says "qa route unchanged". If you want a test of the exception itself, make it a builder-route case: a non-`qa:` newest commit, tests only, and body `Title: qa: …`, expecting ready. That case also documents the opt-out in finding 3.
3. **Pre-existing — opt-out by a self-declared title (self-declared trust).** Whether a branch is qa's or a builder's is decided only by text the author writes: the newest commit subject (`qa-pr-opener.sh:55`) and, since this PR, the body Title (`:109`). So a builder branch of tests only can still open ready. The diff did not cause this: the subject route existed before and stays the same. It belongs to a later row, not to this PR.

## Questions (left-out work, P-582: the Lead names left-out work as a row)
* Finding 3 needs a fix that the author cannot write: for example, the pushing lane's identity, or a `claude/qa-*` branch rule checked together with the lane file. This is a row for the Lead, not scope for this PR.
* The body's Questions 0-2 stand: who applies aaa589a490 under P-314 (the stop check that keeps `product/tools/` for the Lead), the title exception, and the rule's decision number. Recommendation on Question 1: keep the exception. It is no weaker than the subject route that already exists, and it keeps qa hand-overs ready.

Reviewer: Approve aaad3bc62186cc2d8034f938d92a4ba0e56d1edd

Verdict: Approve aaad3bc62186cc2d8034f938d92a4ba0e56d1edd
- 1 Nit: stale P-915 comments at qa-pr-opener.sh:29-30 and :69-70
- 2 Nit: check-qa-pr-opener.sh:283-288, the "qa:" case never reaches the new line and the records case is a duplicate
- 3 Pre-existing: the qa/builder split is decided by a self-declared subject or title (qa-pr-opener.sh:55, :109)
- No Important. This verdict does not cover the current branch head 7ea6983f5a (tools change reverted, body only).
