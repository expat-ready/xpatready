Title: runtime: GOLDEN-4OF4 (R1.80, Film 1 blocker) — the golden copy passes where the validated Paper copy is kept: the Paper filing stays open for the representative

Hand-over: (in progress) see the last "Hand-over:" comment.

No migration. No changed shared contract. No screen. Live AI off (US$0).

## Explainer
What broke: on the founder's Mac, `tools/demo-golden.sh` printed "case: 4 of 4 filings submitted … readiness: open: none; waits for nothing … FAIL golden demo copy". Film 1 is recorded on that golden copy, so the failure blocks the film.

Cause (reproduced here, see Checks): it is **not a commit**. The finished story's Paper stage reads back the Paper IMM 5257's validated copy, but only where the validated PDF is kept, in the local folder `STUDIO_VALIDATED_DIR` or `.tools/solution-1-prototype/validated-imm5257/`, which exists only on the Mac (QA-285). The saved read-back (`samples/validated-imm5257-paper.json`, last changed 12 Dec, #6586) matches the story's copy on every main since at least 14 Dec. So on the Mac the story reads the copy back, prints it and signs it. Nothing then blocks the Paper filing, the representative reviews it, and it is recorded with the family: 4 of 4. In the cloud and CI the folder is absent, so the filing waits (3 of 4), and `check_pl2_golden.ts` passes. The check passed on the Mac on 15 Dec, most likely from a copy that had no such folder: not known, as the Mac is not readable from here.

Which side is wrong: the story. QA-1081 (row QA1081-FAMILY-READY) and the demo script's scene 10 (`design/demo-script-2026-12.md:39`, "the filing waiting for the representative") need the finished case to leave one filing open, waiting for the representative. The sample's own basis (tech lead's ruling of 8 Nov) says the Paper filing is split out and "the other filings are recorded together". But two older checks of the validated path (C10.2, Lead 37, 9 Nov) expect all four recorded: `acceptance/C10.2.test.ts` C10.2-5/5b and `tests/check_c102_paper_readback.ts`. **See the Question below. This PR follows the brief (fix the story) and changes those two checks' validated-path expectations with it.**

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
* `Reviewer: Approve <full head sha>`; CI green.

Mutation: (filled in after the runs)

## Checks
(filled in after the runs)

Duplicate check: read origin/main 6efab17055 at 10:57 IST (the desk) and 7dd6c6c99e: no open PR or branch on this failure; nearest is QA1081-FAMILY-READY (merged rule, kept); searched BACKLOG*.md, qa/BUGS.md, `git ls-remote --heads origin` for golden/4of4/validated-paper; none.
Docs read: none (no new library API).
Card unchanged: no entry point, invariant, table or test line of `api/src/MODULE.demo.md` changes. "A block is never passed" and "the read-back is never simulated" still hold.

## Question for the tech lead (recommendation first)
C10.2's two validated-path checks (Lead 37, 9 Nov) expect 4 of 4. QA-1081 and scene 10 expect 3 of 4 with the fourth waiting for the representative. Both cannot hold.
* **(A, recommended, this PR):** the story leaves the Paper filing for the representative on every machine. C10.2-5/5b and `check_c102_paper_readback.ts` now expect 3 recorded plus the Paper filing waiting only for `representative_review`.
* (B) Keep C10.2's 4 of 4 and loosen the golden check. Scene 10 then has no filing waiting for the representative on the Mac, so the film script changes.
* **Film 1 today, no code:** start the Mac demo with an empty validated folder, then reset. The story then behaves as in the cloud (3 of 4, the fourth waiting for the validated copy and the representative) and the check passes: `STUDIO_VALIDATED_DIR=/tmp/xr-empty-validated zsh studio/start.sh`, then `bash studio/tools/demo-golden.sh`.
