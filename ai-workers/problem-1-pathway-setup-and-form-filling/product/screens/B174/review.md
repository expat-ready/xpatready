# Review: B174 (R1.80, forms lane): XFA merge-work timing bound, PR #6278

Round 1, head `05bb117eae`, branch `claude/serene-maxwell-a1ah3i`. Not a screen, so there is no journey score; the screen-review and journey-test skills do not apply.

**0 Important, 1 Nit, 0 Pre-existing**

## What I checked myself
1. **What the bound times.** `packages/xfa-engine/src/model/form/__tests__/merge-work.test.ts:22-26` and `:30-40`: `loadTemplate(tpl(...))` and `parseXml(...)` run before `started = performance.now()`, so the 3 s assertion times only `createFormDom` (plus `expectXfa` in the 190,000-children case). The template string that `twoPass(60_000)` builds is also made before the timer starts. Vitest's per-test time covers all of this. Confirmed.
2. **Share of the Vitest time that is timed.** I ran a scratch copy that logs the elapsed time (one worker, `--testTimeout=30000`; the copy was deleted and is not committed, and `git status` is clean). Over 3 runs, the 60,000-field case gave 1,429 of 2,610, 1,487 of 2,661 and 1,327 of 2,347 ms, which is **55 to 57%**. The 190,000-children case gave 485 of 1,162, 485 of 1,067 and 566 of 1,110 ms, which is 45 to 51%. That is a little above the PR's 39 to 52% (see Nit 1), but the conclusion still holds.
3. **Runner timings, three spot-checks against the job logs (60,000-field case and 190,000-children case):**
   * 48118081773: 2,877 and 1,175 ms. These match the PR, and they are its maximums.
   * 47840450899: 1,708 and 771 ms. These match.
   * 42990202067: 2,952 and 1,046 ms. The 2,952 matches the "slowest runner run" the PR cites.
4. **Scope.** `git diff origin/main...HEAD --stat` shows one file, `packages/xfa-engine/PATCHES.md`, with 6 lines added. There is no engine source, test or CI-config change. The engine's behaviour is unchanged by construction, and the suite I ran passes (5 of 5 in the merge-work file).
5. **Conclusion against the Done-when.** The PR gives 12 runner runs (the row asks for about 10), each with its run id and timing. The worst Vitest time is 2,952 ms. At my higher 57% share, the timed part is about 1.7 s, so there is still at least 1.3 s of margin under 3 s, and the 190,000-children case is lower again. "Bound not too tight, no patch row" follows from this, and the P-470 rule (one listed change only if the bound is too tight) is respected because nothing changed.
6. **PATCHES.md wording.** The new section "Checked and left unchanged" says plainly that there is no patch row and the copy stays unchanged. It does not contradict "None yet: the copy is unchanged (B170a)" or the rule "a fix is a listed patch". Its facts match items 1 and 3 above.

Judgement rules (`rules/review-judgement-rules.md`): rule 12 is met (every file in the diff belongs to the row). Rule 92 is met: the PR finds the root cause (the setup is counted in Vitest's time but not by the bound) with measured evidence, not by trial and error. Rule 80: the billing-lock note only reports a failed run and adds no account or plan. No other rule is touched.

## Findings
1. **Nit: the measured share is understated** (bug class: evidence range too narrow). `packages/xfa-engine/PATCHES.md:14` says "so 39 to 52% of Vitest's time … At 52% … the timed part is about 1.5 s". My reruns in the same kind of container gave 55 to 57% for the 60,000-field case, which puts the timed part at about 1.6 to 1.7 s of the 2,952 ms run. Fix (optional): write "about 40 to 57%" and "about 1.5 to 1.7 s, still well under the bound". The verdict does not change.

## Questions (work left out, P-582)
* The row cites "2.88, 2.53 and 2.95 s" for run 42990202067. The first job of that run shows only 2,952 ms for this case (the other two figures may come from other jobs or attempts). The PR repeats the row's figures and adds nothing wrong, so this is not a finding. Nothing is left out that needs an X-row.

Reviewer: Approve 05bb117eae6b6a67d7a5ae09a96180e0293c60e9
