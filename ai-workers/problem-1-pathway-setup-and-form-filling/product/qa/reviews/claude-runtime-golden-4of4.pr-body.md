Title: runtime: GOLDEN-4OF4 (R1.80, Film 1 blocker) — the golden copy passes where the validated Paper copy is kept: the Paper filing stays open for the representative

Hand-over: (in progress) see the last "Hand-over:" comment.

No migration. No changed shared contract. No screen. Live AI off (US$0).

## Explainer
What broke: on the founder's Mac, `tools/demo-golden.sh` printed "case: 4 of 4 filings submitted … readiness: open: none; waits for nothing … FAIL golden demo copy". Film 1 is recorded on that golden copy, so the failure blocks the film.

Cause (reproduced here, see Checks): it is **not a commit**. The finished story's Paper stage reads back the Paper IMM 5257's validated copy, but only where the validated PDF is kept, in the local folder `STUDIO_VALIDATED_DIR` or `.tools/solution-1-prototype/validated-imm5257/`, which exists only on the Mac (QA-285). The saved read-back (`samples/validated-imm5257-paper.json`, last changed 12 Dec, #6586) matches the story's copy on every main since at least 14 Dec. So on the Mac the story reads the copy back, prints it and signs it. Nothing then blocks the Paper filing, the representative reviews it, and it is recorded with the family: 4 of 4. In the cloud and CI the folder is absent, so the filing waits (3 of 4), and `check_pl2_golden.ts` passes. The check passed on the Mac on 15 Dec, most likely from a copy that had no such folder: not known, as the Mac is not readable from here.

Which side is wrong: the story. QA-1081 (row QA1081-FAMILY-READY) and the demo script's scene 10 (`design/demo-script-2026-12.md:39`, "the filing waiting for the representative") need the finished case to leave one filing open, waiting for the representative. The sample's own basis (tech lead's ruling of 8 Nov) says the Paper filing is split out and "the other filings are recorded together". But two older checks of the validated path (C10.2, Lead 37, 9 Nov) expect all four recorded: `acceptance/C10.2.test.ts` C10.2-5/5b and `tests/check_c102_paper_readback.ts`. **Ruled by the tech lead (Lead 2 on this PR, 12:2x IST): (A).** The story leaves the validated Paper filing waiting for the representative on every machine. C10.2-5/5b and `check_c102_paper_readback.ts` move to 3 recorded plus the Paper filing waiting only for `representative_review`. The read-back equality check stays.

The fix: in the story's "ready" stage, the Paper person's filing is left for the representative of record's review on every machine. The story never takes that review for it. On the cloud path nothing changes: that filing is already blocked by its validated copy, and it is held with its block's words as before. On the Mac path the read-back, print and pen-signing still happen. The filing is then split out of the family group with its reason, and the other three are recorded together. Readiness then reads "open: Visitor visa: Kiran Raman; waits for the representative's review".

## Plan
1. Reproduce on main on a fresh isolated copy; bisect (done).
2. A fail-first test of the Mac's path: `tests/check_golden_validated_paper.ts`. It uses a test-only validated file (adobeValidated) in the copy's own folder, as `check_c102_paper_readback.ts` does (done: FAILS on main with the Mac's exact output).
3. The story fix plus the two C10.2 validated-path expectations (done, this push).
4. Proofs: the new test, `demo-golden.sh` twice on a fresh isolated copy, `check_pl2_golden.ts`, `check_c102_paper_readback.ts`, then the reviewer.

## Done when; stop after 3 tries
* `tests/check_golden_validated_paper.ts` passes. With the validated copy kept, `demo-golden.sh` exits 0 with "3 of 4 filings submitted", and readiness reads the Paper person's filing waiting only for the representative's review. It FAILS on main.
* `bash tools/demo-golden.sh <port>` prints PASS twice on a fresh isolated copy of the fix.
* `tests/check_pl2_golden.ts` and `tests/check_c102_paper_readback.ts` pass.
* Both golden states on one copy (Lead 2's addition): `tests/check_golden_validated_paper.ts` step 1 (no file, the CI state: 3 of 4, waiting for the validated copy and the representative's review) and step 3 (test-only file, the Mac state: 3 of 4, waiting only for the representative's review), each `demo-golden.sh` exit 0. Suite line: its usage line, `zsh studio/tools/isolated.sh g4of4 4702 start PLATFORM_IDENTITY=local STUDIO_VALIDATED_DIR=/tmp/xr_g4of4 STUDIO_VALIDATED_PAPER=/tmp/xr_g4of4/paper.json && tsx studio/tests/check_golden_validated_paper.ts 4702 xr_studio_g4of4`. Selecting it on every PR: `product/tools/risk-suites.tsv` line `golden<TAB>.<TAB>check_golden_validated_paper.ts check_pl2_golden.ts` (pipeline scope, founder-merged; where it goes is asked on the PR).
* `Reviewer: Approve <full head sha>`; CI green.

Mutation: M1, the story's new line (`if (paperSubject && f.applicants.some(...)) { held.push(...); continue; }`) removed. That is exactly main's code, run as the fail-first: `check_golden_validated_paper.ts` 3 passed, 4 failed, exit 1. demo-golden printed "case: 4 of 4 filings submitted", "readiness: open: none; waits for nothing", "FAIL  golden demo copy" (the Mac's output).

## Checks
All on fresh isolated copies in this cloud copy, started and stopped in the same command.
* Reproduce on main 7dd6c6c99e: `demo-golden.sh` PASS without the validated file (cloud; 3 runs). With the test-only validated file, `tests/check_golden_validated_paper.ts` 3/7, exit 1, with the Mac's exact output (above).
* Bisect: f52a4a8d44 (14 Dec), a046b32040 (15 Dec 00:00 UTC), 513db05b79 (15 Dec 18:00 UTC), e1dd516889 (the desk's Mac commit) and 7dd6c6c99e each give PASS without the file. On each, the Paper stage says "validated in Adobe on the Mac and read back equal". No commit in the window changes the outcome; only the folder's presence does.
* Fix, head 36e38c9bd6:
  * `tests/check_golden_validated_paper.ts`: 7/7, exit 0. After Lead 2's addition (both states asserted; port 4702), 8/8, exit 0. CI state: "3 of 4", "waits for the validated copy and the representative's review". Mac state: "3 of 4", "waits for the representative's review"; Paper stage done. With the file: "case: 3 of 4 filings submitted", "readiness: open: Visitor visa: Kiran Raman; waits for the representative's review", PASS; Paper stage done (read back, printed, signed).
  * `bash tools/demo-golden.sh 4691` twice on one fresh copy: PASS, exit 0, both times (3 of 4).
  * `tests/check_pl2_golden.ts`: 41/41, exit 0.
  * `tests/check_c102_paper_readback.ts`: 8/8, exit 0.
  * `acceptance/C10.2.test.ts`, cloud path (no file): 15/15, exit 0 (C10.2-5b PENDING as before).
  * `acceptance/C10.2.test.ts`, validated path (the same copy after `GOLDEN_KEEP_DIR=1 check_golden_validated_paper.ts`, folder kept): 17/17, exit 0. C10.2-5: three Ready, then recorded together. C10.2-5b: the Paper filing split out with `paperBlocks: []`, `paperCritical: ["representative_review"]` (review r1 I1, fixed in round 2's commit).
* `run-suites.sh --changed` selects ALL (1152, through the shared sample file), so per /next §4 only the touched files' suites ran here; the PR's GitHub check runs the rest. `graph.mjs --check` exit 0; `count-any.mjs` 413 = 413. eslint clean on the 4 changed .ts files.
* No screen changes, so no walk at 1440 px. On the demo, the change shows only where the validated file is kept (the Mac): the family case ends at 3 of 4 with the Paper filing waiting for the representative, as scene 10 says.

Duplicate check: read origin/main 6efab17055 at 10:57 IST (the desk) and 7dd6c6c99e: no open PR or branch on this failure; nearest is QA1081-FAMILY-READY (merged rule, kept); searched BACKLOG*.md, qa/BUGS.md, `git ls-remote --heads origin` for golden/4of4/validated-paper; none.
Docs read: none (no new library API).
Card unchanged: no entry point, invariant, table or test line of `api/src/MODULE.demo.md` changes. "A block is never passed" and "the read-back is never simulated" still hold.

## Review
* Round 2 (29b38349f7): Approve, 0 Important.
* Round 3: a fresh reviewer on the whole head (REVIEW.md §6), after Lead 2's both-states addition.
* Round 1 (36e38c9bd6): Changes. I1: C10.2-5b read `representative_review` among the blocks, but it is a CRITICAL warning (`engine/runtime/readiness.ts:44`), so 5b could never pass on the validated path. Fixed: it now reads no blocks and the critical warns, proven by the validated-path run above.

## Question for the tech lead (answered: (A))
C10.2's two validated-path checks (Lead 37, 9 Nov) expect 4 of 4. QA-1081 and scene 10 expect 3 of 4 with the fourth waiting for the representative. Both cannot hold.
* **(A, recommended, this PR):** the story leaves the Paper filing for the representative on every machine. C10.2-5/5b and `check_c102_paper_readback.ts` now expect 3 recorded plus the Paper filing waiting only for `representative_review`.
* (B) Keep C10.2's 4 of 4 and loosen the golden check. Scene 10 then has no filing waiting for the representative on the Mac, so the film script changes.
* **Film 1 today, no code:** start the Mac demo with an empty validated folder, then reset. The story then behaves as in the cloud (3 of 4, the fourth waiting for the validated copy and the representative) and the check passes: `STUDIO_VALIDATED_DIR=/tmp/xr-empty-validated zsh studio/start.sh`, then `bash studio/tools/demo-golden.sh`.
