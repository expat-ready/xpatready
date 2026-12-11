# Our changes to the engine

Every change we make to this copy (anything that makes it differ from the version that arrived, commit `a0119727`, named in `PROVENANCE.md`) is one row here: what changed, why, the test that proves it, and the PR. Rules (analysis §4.2 (1), P-470): the code is ours and all fixes are ours, small and listed; changed rarely; a long list is the warning that we have started rebuilding. A fix is a listed patch, never a silent edit.

| # | Files | What changed and why | Test that proves it | PR |
|---|---|---|---|---|

None yet: the copy is unchanged (B170a).

## Checked and left unchanged

Bounds we measured because they looked tight, and kept as written (no patch row, the copy stays unchanged).

* **B174, 10 Dec: the merge-work timing test** (`src/model/form/__tests__/merge-work.test.ts`, two cases that assert `createFormDom` finishes or fails closed in under 3 s). The 2.88, 2.53 and 2.95 s that raised it (run 42990202067, 11 Nov) are Vitest's time for the whole test, which also builds the 60,000-field template and parses the data; the 3 s bound times only `createFormDom`. Vitest's time for the 60,000-field case on 12 runner runs of the `xfa-engine` workflow (one worker, 4-vCPU `ubuntu-latest`), in ms: 47733020187 1,840 · 47840450899 1,708 · 47951749725 2,459 · 47999712941 2,415 · 48000946945 1,845 · 48006023294 2,457 · 48081555621 2,392 · 48118081773 2,877 · 48198639157 2,514 · 48200245934 2,489 · 48294963047 1,631 · 48342098220 1,743 (the 190,000-children case: 705 to 1,175). The timed part alone, 5 runs in a cloud container (4 CPUs, one worker; a log line added in a scratch copy of the test, not committed): 1,274 of 2,453 · 1,172 of 2,333 · 1,209 of 2,385 · 997 of 2,563 · 1,258 of 2,528 ms, so 39 to 52% of Vitest's time; the independent reviewer's 3 runs gave 55 to 57%. At 57% of the slowest runner run (2,952 ms in run 42990202067), the timed part is about 1.7 s, well under the bound. The bound is not too tight; no change. Run 48233096075 (nightly, 9 Dec) failed before it started ("account is locked due to a billing issue"), not on this test.
