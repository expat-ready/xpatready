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

## 5. Lead 14 (4 Dec): pr-suites parts (9) and (10) on 16a0525c77: not a hang, and not the checker (for the desk to post on #4768)
**The hypothesis is wrong: neither part hung.** Both kept starting suites until the step's 50-minute limit stopped them. `check_x2b_bulk_preview.ts` took 20 s and `check_x9b_ai_now_refused.ts` 17 s. From run 47253275614:
```
part 9 (job 144774796479)
03:23:25.708 run-suites: check_x2b_bulk_preview.ts starts, 2312 s into this part
03:23:45.161 run-suites: check_b106_gates_browser.cjs starts, 2332 s into this part
... 8 more suites start ...
03:34:57.590 run-suites: check_w1_structure_browser.cjs starts, 3004 s into this part
03:35:06.435 ##[error]The action 'the change's suites, part 9 of 12 (run-suites.sh --changed; US$0)' has timed out after 50 minutes.
part 10 (job 144774796511)
03:17:23.769 run-suites: check_x9b_ai_now_refused.ts starts, 2045 s into this part
03:17:40.292 run-suites: check_bk3_frame_browser.cjs starts, 2062 s into this part
... 7 more suites start ...
03:33:24.220 run-suites: check_s6_queue_browser.cjs starts, 3006 s into this part
03:33:30.741 ##[error]The action 'the change's suites, part 10 of 12 (run-suites.sh --changed; US$0)' has timed out after 50 minutes.
```
**Why they ran out of time:** the whole run was slower than `product/tools/suite-times.tsv` (21 Nov medians), with no single slow suite (none over 2x its median + 30 s; the longest, `check_qa446_confirm_counts_browser.ts`, 287 s). Each suite's time is the gap to the next suite's start, against the table:

| part | suites with a table time | actual / expected | result |
|---|---|---|---|
| 8 | 45 | 1910 / 1807 s (x1.06) | passed, 39 min |
| 1 | 42 | 2217 / 1731 s (x1.28) | passed, 44.5 min |
| 11 | 54 | 2403 / 1819 s (x1.32) | passed, 45 min |
| 9 | 46 | 2626 / 1835 s (x1.43) | timed out (63 suites started, 17 not in the table) |
| 10 | 44 | 2342 / 1825 s (x1.28) | timed out (63 suites started, 19 not in the table) |

Parts 1 and 11 had the same slowdown and passed only about 5 minutes under the limit. Parts 9 and 10 carried 17-19 suites the table does not know (newer than 21 Nov), so the planner under-counted them. This PR selects a very large set of suites, because it changes `ports/alert.ts`, which nearly every route-calling suite reads.

**The checker does not block writers (measured, 4 Dec).** It takes no table or advisory lock and holds no long transaction. Its one write transaction is the `platform.bypass` line, committed alone at the start of a run; everything else is plain reads plus small updates on `aud_chain_check`. A scratch run on PostgreSQL 18 with every migration and 30,000 sealed lines on 3 chains (two firms, `platform`), while another connection wrote one audited line every 50 ms on the same chains:
* full pass: 817 ms, 30,009 lines read; 18 audited writes meanwhile, median 2 ms, max 110 ms;
* incremental: 15 ms; 4 writes, max 5 ms;
* full again: 587 ms; 15 writes, max 2 ms.

In the CI run the checker's ticks fell at 03:00 and 03:30 UTC. The suites around 03:00 ran normally (part 9: `check_pf8r_nightly_job.ts` 2 s, `check_prisma_schema.ts` 19 s, at 03:10), and the timeouts came at 03:33-03:35.

**So no code change.** Adding the requested 2-second test would only test a fault that is not there; it is not added. What turns these two parts green is a re-run of the failed jobs, or the planner's times refreshed (`suite-times.tsv`) or more parts: a pipeline matter for the Lead, not this PR's.

## 6. Restart on the new account (4 Dec, Lead 17)

**Merge of main:** `git merge --no-edit origin/main` → 29243293b02b7357bab66ea76a7a4d305ff709f5, clean (no conflict, `git show --cc` empty), pushed. Main's newer migration `20261204060000_shared__fo15a_assessment_record` sorts after ours and touches only its own `fo_assessment*` tables.

**Tests on 29243293b (isolated copies, live AI off, US$0):**
* `run-suites.sh --only` the 24 suites that import `ports/alert.ts` (this PR's own suite included): 24 PASS, 0 FAIL (exit 0). `check_aud1c_checker.ts` 44 passed, 0 failed.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413.
* Not run here: `--changed` picks 800 suites (the alert port is read by nearly every route suite), hours on one machine; PR CI runs them. `check_pf8r_restore.ts` needs docker and the test image (nightly job).

Reviewer: Approve 29243293b02b7357bab66ea76a7a4d305ff709f5

(review in `screens/AUD-1c/review-head-29243293b.md`: merge of main only, 0 Important, 0 Nit; commits after it are records only.)

Hand-over: branch claude/great-cori-8gpc5b, AUD-1c part 2 complete, main merged clean, 24 alert-port suites green on an isolated copy, Reviewer: Approve 29243293b (records only since), next step: Lead 17 posts these lines on #4768, marks it ready and labels `review: approved`; if pr-suites parts time out again (no FAIL line, as on be147b3f0) the Lead re-runs the failed jobs or refreshes `suite-times.tsv`; must merge by 13:00 IST 6 Dec. Head: see the commit that adds this line.

## 7. Migration re-stamp (4 Dec, desk for Lead 18)

The fast job refused the stamp 20261204030000 (older than main's newest, 20261204090000_shared__pf114_banner). Main merged in clean (d27258249c), then `git mv` to `20261204190000_audit__aud1c_chain_check` (5bc6171c7e): migration.sql byte-identical (100% rename), the stamp constant in `tests/check_aud1c_checker.ts` and the PR body updated; the old stamp is left only in review records.

**Tests on 5bc6171c7e:** `migration-check.py --base origin/main` 0 reported, exit 0; `run-suites.sh --only` check_aud1c_checker (44/0, K0: newest before it 20261204090000), check_prisma_schema (8/0), check_pf8b_f4_migrations (9/9), check_pf12b_bypass_audit (70/0), check_aud1b_adapter (44/0): 5 PASS, exit 0.

Reviewer: Approve 5bc6171c7e4d0fa514d0350b14c87d75aaafaf91

(diff-only review since 29243293b0 in `screens/AUD-1c/review-head-5bc6171c7.md`: 0 Important, 0 Nit; commits after it are records only.)

Hand-over: branch claude/great-cori-8gpc5b, migration re-stamped to 20261204190000 after main's newest, suites green, Reviewer: Approve 5bc6171c7e, next step: Lead 18 posts these lines on #4768, marks ready and labels; if main gains a newer migration before the merge, re-stamp again; must merge by 13:00 IST 6 Dec. Head: the commit that adds this line.

## 8. Merge of main for the 24-part plan (5 Dec, Lead 21's comment)

As Lead 21 asked (P-270 exception: #5005 moved pr-suites to 24 parts; the re-run of run 47350345783 kept the old 12-part plan and parts 1 and 11 timed out): `git merge --no-edit origin/main` → 2a5f3be38d8b84c74a9dce9909b64488d2de17ab, clean (`git show --cc` no hunks), pushed. Nothing else changed: `git diff 5bc6171c7e 2a5f3be38` on this PR's files is empty; our migration `20261204190000_audit__aud1c_chain_check` is still after main's newest (`20261204090000_shared__pf114_banner`); `migration-check.py --base origin/main` 0 reported.

Reviewer: Approve 2a5f3be38d8b84c74a9dce9909b64488d2de17ab

(diff-only re-read since 5bc6171c7e in `screens/AUD-1c/review-head-2a5f3be38.md`: merge and records only, 0 Important, 0 Nit; the commit that adds this section is records only.)

Hand-over: branch claude/great-cori-8gpc5b, main merged so a fresh run plans 24 parts, Reviewer: Approve 2a5f3be38 (merge of main only), next step: Lead 21 posts this line on #4768 and lets the fresh pr-suites run on the new head (a new run, not a re-run of 47350345783); must merge by 13:00 IST 6 Dec. New head: the commit that adds this section (records only after 2a5f3be38).
