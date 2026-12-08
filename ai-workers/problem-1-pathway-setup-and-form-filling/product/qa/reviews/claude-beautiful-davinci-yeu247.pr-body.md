Title: pipeline: PIPE-CLEAN-REVERT — a "Revert" PR holds only the inverse of the merge it names (pr-rules step)

**Pipeline files (.github/workflows/pr-rules.yml, ci.yml): the founder merges this PR**, not the queue.

## What and why
BACKLOG "PIPE-CLEAN-REVERT (recovery d, 8 Dec)". When a merge turns main red, the fix is a plain `git revert` of that merge within 30 min. Nothing else goes inside it. A flaky suite outside the revert is re-run, not fixed inside it. This PR adds the enforcer. The rule row below is for the Lead to record, because builders never edit RULES.md (P-314).

* `product/tools/revert-clean.sh <head sha>` (new) is a pr-rules step on every PR event. A PR whose title does not start with "Revert" passes at once. A "Revert" PR:
  1. **must name exactly one merge on its base branch.** The script looks in this order:
     * a `This reverts commit <sha>` line in the branch's commits or the body (git revert writes this line);
     * else a sha in the title;
     * else `#N` in the title, or `Reverts owner/repo#N` in the body (GitHub's Revert button), read as the base's `Merge pull request #N from` commit.

     It fails if it finds no merge, two merges, a sha that is not on the base, or a #N the base never merged.
  2. **must have a diff that is exactly the inverse of that merge.** The script compares the PR's diff (merge base..head, the diff GitHub shows) with the merge's inverse (merge..merge^1). Context lines, line numbers and blob ids are left out, so a revert made after main moved on in other files still passes. One extra, missing or changed line, file or mode fails, and the error names the files and gives the fix (`git revert -m 1 <sha>`, nothing else).
* Fails closed (LR-043): if a fetch fails, a read fails or a sha is not in the repository, the step exits 1. Reads git only, no API calls, US$0.
* The step gets `PR_BASE` (the PR's base branch, default main), so a stacked PR is judged against its own base.
* `product/tools/check-revert-clean.sh` (new, 15 cases) runs in ci.yml next to the other pr-rules tests. It uses a throwaway repository with an origin.

## Rule row (for the Lead to record in RULES.md / tech-lead; P-314)
> **PIPE-CLEAN-REVERT (recovery d, 8 Dec).** When a merge turns main red, the Lead opens a plain `git revert -m 1 <merge sha>` of that merge within 30 min of the red. The revert PR holds the revert and nothing else: no fix, no test change, no record edit. A flaky suite outside the revert is re-run (never cancelled, P-371), not fixed inside it. The fix comes later in its own PR. Enforcer: pr-rules step "a "Revert" PR holds only the inverse of the merge it names" (`product/tools/revert-clean.sh`, test `check-revert-clean.sh`). A PR titled "Revert …" must name one merge on its base (git revert's "This reverts commit <sha>" line, a sha, or #N) and its diff must be exactly that merge's inverse, or pr-rules is red.

## Done when: evidence
**Fixture test** `bash product/tools/check-revert-clean.sh`: 15 passed, 0 failed. Cases:
* a plain `git revert -m 1` passes;
* the same revert plus one extra line fails: once in another file, once inside a file of the merge, and both name the file;
* a revert of only part of the merge fails;
* GitHub's Revert-button form passes after main moved on in other files;
* a PR not titled Revert passes;
* a Revert PR fails when it names no merge, an unmerged #N, two merges, or a commit not on main;
* it fails closed on a missing head and on a failed fetch;
* the real fetch from a depth-2 clone (as pr-rules checks out) works both ways;
* the pr-rules wiring is in place.

**On real main history** (local, 8 Dec 16:5x IST, main at 98f0da2ad905). The title in both runs was `Revert "Merge pull request #6008 …"`.
* `git revert -m 1` of #6008's merge gives `PASS clean revert: the PR is exactly the inverse of 98f0da2ad905 …, 2 file(s), nothing else` (exit 0).
* The same plus one extra file gives `::error … not exactly the inverse of 98f0da2ad905 … Files not in the merge: extra.txt. Fix: a plain git revert -m 1 98f0da2ad905, nothing else …` (exit 1).

**Live run links: not done yet.** The row wants two test revert PRs on GitHub, one clean and one with an extra line, with their pr-rules runs. GitHub runs the PR branch's own pr-rules.yml, so the step exists only on branches that carry this PR. A test PR against main would also carry this PR's own files, so it is never a clean revert. The test PRs must therefore be stacked on this branch (base = this branch), and this lane may not push other branches or open PRs.

**Question for the tech lead:** choose one way to get the live runs.
* **(a)** From this branch's tip, push two branches with base = `claude/beautiful-davinci-yeu247` and open draft PRs:
  * `git revert --no-edit -m 1 98f0da2ad905` titled `Revert "Merge pull request #6008 …"`. Expected: pr-rules green.
  * the same plus one extra line in any file. Expected: pr-rules red on the step "a "Revert" PR holds only the inverse…".

  Then close both unmerged.
* **(b)** After this merges, open the same two PRs against main.

Either way, the run links go in a comment here.

## What could break
* A real revert that needed a hand-resolved conflict is not a plain inverse, so it fails. That is the rule. Hand-resolved means it is not "a plain git revert". The Lead then reverts on top of a main where the merge applies cleanly, or the founder decides.
* A non-revert PR whose title starts with "Revert" (for example "Revert wording …") must name a merge or it fails. Retitle it.
* The step adds one fetch of the base and the head (trees only, blobs on demand) to Revert PRs only. Other PRs exit before any git call.

Pipeline, policy and agent-settings files: the founder merges (.github/).
