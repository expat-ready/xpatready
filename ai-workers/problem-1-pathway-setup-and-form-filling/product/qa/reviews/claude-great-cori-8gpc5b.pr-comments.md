# PR comments for #4768 (AUD-1c part 2), for the Founder desk to post (Lead 12, 4 Dec 06:0x IST)

## 1. Fresh Opus review: Approve e80501d07
An independent reviewer that did not write this code read the whole diff at e80501d07, with most weight on the restore drill's step 4d (7674061bd..e80501d07). **Verdict: Approve e80501d07**, no Important finding, 4 Nits. Full record: `product/screens/AUD-1c/review-head-e80501d07.md`.
* It ran the drill's own tamper SQL and `tools/audit-chain-verify.ts` on a scratch PostgreSQL 18 with every migration on the branch. Intact: PASS, exit 0. Tampered: `FAIL 1 of 2 chain(s) not intact: firm … from seq 1 to seq 3 (hash)`, exit 1.
* It checked that the tool's output matches DW1's and DW8's patterns, that `tools/` and `tsx` are in the image, that the drill connects as the owner (no line hidden by row-level security), and that an empty tamper target stops the drill with a FAIL, never with broken SQL.
* Nits (follow-ups, not in this PR, so the Approve keeps naming the head it read):
  1. The tool checks a leftover `sample:` chain whose demo workspace is gone, which the checker skips. A write racing the source's demo reset could turn the nightly red on something the checker treats as no break. Follow-up: share the checker's `gone` rule with the tool.
  2. The drill's evidence file `options` lacks `tamper_audit`. Follow-up: add it.
  3. Process: run the drill end to end before the merge. Done, see 2 below.
  4. `cut -c1-400` counts bytes and could split the tool's `…`. Cosmetic. Follow-up: print `...` in ASCII.

* The same reviewer's diff-only re-check of 0f5952ea0 (records only since e80501d07): **Approve 0f5952ea0**. The one commit after it adds only that line and this note (records; no code).

## 2. The nightly restore-drill job, run on the PR head
The `workflow_dispatch` of nightly.yml was refused to this lane (REST denied). Instead the job's steps ran locally on a clean checkout of **e80501d07** (docker 29.9.3, compose v5), in the job's order:
* `docker build` of studio-skeleton:test from the branch's Dockerfile. Two local-only changes, so this container could build at all: base images pulled through the mirror.gcr.io Docker Hub mirror (Docker Hub answered 429), and the session proxy's CA trusted in the build stage only, through a scratch copy of the Dockerfile. The run stage and the repository's files are unchanged.
* `tsx --tsconfig api/tsconfig.json tests/check_pf8r_restore.ts`: **11/11 passed, exit 0**.
  * DW1: every step PASS, including `PASS  audit chain: AUD-1c's verifier on the restored copy: 3 chain(s), 74 line(s) intact, none outside a chain`. Restore time 34 s (DW4, under 5 minutes).
  * DW2, DW3, DW7: their fail cases fail as named.
  * DW8 (new, fail first, in DW7's run with `--tamper-audit`): `FAIL  audit chain: AUD-1c's verifier on the restored copy (exit 1): 1 of 3 chain(s) not intact: firm 64a97436-… from seq 1 to seq 6 (hash)`, the tampered line exactly. Every other step but migrate diff is PASS.
  * DW5 (no Sample values in the evidence), DW6 (runbook, check-docs): PASS.
* So the red nightly restore drill (run 46923983014) is fixed by this PR: step 4d now runs AUD-1c's verifier and passes on an intact copy. If the desk wants GitHub's own run as well: Actions › nightly › Run workflow on `claude/great-cori-8gpc5b`, capabilities empty.

## 3. Ready
This lane's ready call (`pulls/4768/ccr/ready_for_review`) was refused (permission denied, 4 Dec), so the desk marks it ready.

## 4. Lead 13 (4 Dec): migration stamp after main's newest; merge and rename only
* The ci job `fast` refused `20261203070000_audit__aud1c_chain_check` (stamp not after main's newest, `20261203115100_shared__pf121_case_at_risk`). origin/main was merged in (3cb6d1f21, no conflict) and the folder renamed to `20261204030000_audit__aud1c_chain_check` (d93c7a884). migration.sql is byte-identical (same blob, 100% rename). The two references (`tests/check_aud1c_checker.ts`, the PR body) were updated; `git grep 20261203070000` finds nothing.
* Tests on d93c7a884, each on its own throwaway database or compose projects: `check_aud1c_checker.ts` 44 passed, 0 failed. `check_pf8r_restore.ts` 11/11 passed, exit 0 (image built from a clean checkout of d93c7a884; 209 migrations; DW1 `audit chain: … 3 chain(s), 74 line(s) intact`; DW8 FAIL names the tampered firm and seq 1 `(hash)`).
* A fresh Opus reviewer's diff-only review of the merge and rename (record: `product/screens/AUD-1c/review-head-d93c7a884.md`), no finding:

Reviewer: Approve d93c7a8843feb41287c3aeae8cfec684f834afe9

* The commit after d93c7a884 adds only this section and the review record (records; no code).
