Title: records: shape S6 batch 3 — P-965, A164, AI-POSITION, AI-REG, AI-DEMO, AI-EVAL, AI-CAP-DOCS, AI-ENGINE-CORE

This PR is records only:
* `product/BACKLOG.md`: one new section, "Ready rows, shaped S6 batch 3", placed above "After the end-to-end production-grade system". That is a different place from batch 1 and batch 2, so the three PRs do not conflict;
* this body.

It has no app code and no pipeline or gate file. It costs US$0. The current Lead reads and labels it (P-385); no label from this session.

## What
Shaping session S6 (compressed plan v2, P-991, P-992), batch 3, the last one. It holds the remaining Lab clean-up rows and the six "Not shaped" AI rows for the built assists, in `moscow.csv` wave order. Nothing tagged "AI worker" (P-989 (3)). Four Lab rows are found done or overtaken and are not shaped (questions 1-4). With batches 1-3, every row of scope S6 is shaped, listed as a founder step, or asked here.

| Row | CR | Area | Size | Starts |
|---|---|---|---|---|
| P-965 standby-Lead keeper | CR-805 | tooling (desk, Mac) | S | now |
| A164 full-power plan items | CR-808 | records (Lead) | S | now |
| AI-POSITION guardrail section | CR-850 | records | S | now |
| AI-REG AI-worker register | CR-851 | records | S | now |
| AI-DEMO guardrail scenes | CR-852 | records (demo script) | S | after DEMO-SCRIPT's file |
| AI-EVAL frozen set + release check | CR-853 | runtime | M | after AI-Q3 (founder) and a focus line |
| AI-CAP-DOCS one cost figure | CR-854 | records | S | now |
| AI-ENGINE-CORE recipe map | CR-857 | evidence | S | now (or after Fri 18, question 6) |

What each row carries: duplicate check, touch list, waits on, the item it sits under, size, what it deletes (P-981 (1)), a testable Done when with "stop after 3 tries" (LR-121), and its decisions quoted.

Facts found while shaping (each is in its row):
* AI-CAP-DOCS: the code (`EXPERIMENT_CAP_USD = 120`, `RUN_CAP_USD = 5`, P-139) and C11.8 agree; only PRODUCT.md §5 ("US$100 total") is behind. §7's "US$26.72 of US$100" is a dated baseline and stays.
* AI-REG: ai-workers/README.md, which P-969 cites, left the tree in adc727c996 (P-676).
* P-965: the backup check exists already (lead-watch's capacity line ACTs under 2 standbys). Only the brief and the task are missing.

Duplicate check: searched BACKLOG.md, the completion register (design/completion-register.csv), `git log origin/main --grep` for each id, `git grep` on c9d33d85cf, and the open PRs (10 Dec, one listing). Found done or overtaken: P-909, P-953, P-961 (questions 2-4). Otherwise none.

Checks: `bash product/tools/check-docs.sh` exits 0 ("docs OK").

## Questions for the tech lead
1. **P-902 (CR-800), a check for the 13:00–14:00 IST pipeline-change window: not shaped.**
   * Since P-986, the founder merges every gate file himself, so he already sets the timing.
   * C8 freezes gate files until Fri 18 Dec anyway.
   * A new check would only add (P-981 (1): "a row that only adds is challenged first").

   **Recommendation:** drop CR-800 as overtaken by P-986 and C8. If you want it kept, the cheapest form is one warn line in lead-watch.sh (not a gate file), size S.
2. **P-909 (CR-801), the 4 Dec tools PR: mostly done or overtaken.**
   * (a) The batch setting: done. .mergify.yml `max_parallel_checks` was re-set from measured failures on 5 Dec (Lead 26) and 8 Dec (7cc34660a5, now 4).
   * (b) Quarantine of the four always-red checks: PIPE-247b's flaky re-run (e6e1235565, flaky-rerun.yml) and tools/flaky-ledger.tsv are the standing mechanism.
   * (c) Clean-up B3, "no full run before the label": overtaken by the 3 Dec switch (#4684; no labels).

   **Recommendation:** tick CR-801 Done with these three fates, after one grep of flaky-ledger.tsv for check_pf21s_complaints_browser, check_fo7r_statement, check_fo7r_statement_send and check_fo7s3c_refund_browser. A row is needed only if one of them is still red on main.
3. **P-953 (CR-802), the 8 Dec audit files: on main.** design/ux-2026-11-11/round-2-2026-12-05.md and design/ux-2026-11-11/score-history.md are in the tree on c9d33d85cf; the evidence branch claude/serene-galileo-ev43xq still exists (ccbe2ec143). **Recommendation:** tick CR-802 Done.
4. **P-961 (CR-803), lead-watch skill item 10: current again.**
   * P-961 found that "no workflow reacts to `/run full` any more".
   * PIPE-247b (e6e1235565, 8 Dec, "comment-run.yml restored") brought it back: comment-run.yml's header lists `/run full`.
   * Item 10 ("The Lead posts `/run full` for lanes …") is therefore true again.

   **Recommendation:** tick CR-803 Done on e6e1235565. A test that a skill line names a live workflow would be over-engineering (F-12Nov).
5. **A focus-list line for AI-EVAL.** It is runtime app code under R1.99, and focus-list.md has no R1.99 line, so focus-check would refuse its brief. It also waits on AI-Q3, the founder's choice of launch model. **Recommendation:** add `| R1.99 | AI-EVAL | <Lead> | AI-EVAL after AI-Q3 |` to the wave-1 table once AI-Q3 is answered. Until then the default model in policy.ts (`MODELS`) is what the set freezes, so the row can also start now and re-run when the answer comes.
6. **AI-ENGINE-CORE is preparation for the AI layer that comes after the demo (P-989 (4)).** It is a small design note: no build, no "AI worker" tag. **Recommendation:** keep it Should and start it after Fri 18 Dec, so it takes no review slot from the Must rows. It stops the fixed R1 rules from being built a second time later.

## Founder-step rows
None new; the S6 list (LAB-AUT-6, A571, A572, A575, A601, A605, P-962, AI-Q2, AI-Q3, AI-Q4) is on batch 1's PR. AI-EVAL waits on AI-Q3.

## S6 coverage (37 rows: 28 Lab clean-up + 9 AI)
* **Shaped (20 source rows → 24 Ready rows):**
  * batch 1: B165, PORT-CHECK, DD-1 (as DD-1a, DD-1b), DD-2 (as DD-2a, DD-2b), DD-6, L-PIPE11;
  * batch 2: RUNS-WAITING-QUEUED, QA-J2 (as QA-J2a, QA-J2b), QA-J3 (as QA-J3a, QA-J3b), ENF-COV, A574, P-901;
  * batch 3: the eight rows above.
* **Founder steps (10):** listed on batch 1.
* **Found done or overtaken (6), closed by this session:** PIPE-FLAKE-FO3ST3 (batch 1), ENF-OPENER and ENF-943 (batch 2), P-909, P-953 and P-961 (this batch). They are marked Done, with evidence, in the completion register's inputs on branch `claude/happy-lovelace-b4yg1o-cr`, a separate PR: tsv and py files are not records, so this PR stays records-only. Questions 2-4 below are answered there. They stay here only as the record of why.
* **Recommended drop (1):** P-902 (this batch).
