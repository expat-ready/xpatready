Title: records: completion register inputs — six S6 rows found done on main, six AI rows Ready (shaping session S6)

This PR changes only the completion register's hand-kept inputs, in `product/design/completion-register-build/`:
* `decisions.tsv`: P-909, P-953 and P-961 set to Done, each with its evidence.
* `ai.tsv`: the six AI rows shaped in S6 batch 3 set to Ready.
* `build.py`: a `DONE_ON_MAIN` map for three BACKLOG rows. Their fixing PRs' titles do not name them, so the title match misses them.

There is no app code, no gate file and no regenerated output. The register is rebuilt by its own `run.sh` (the Lead's step; it reads the GitHub API). The tsv and py files are not records by `records-only.sh`'s definition, so this PR is separate from the three records-only shaping batches.

## Why
The shaping session S6 (compressed plan v2, P-991, P-992; batches #6263, #6269 and `claude/happy-lovelace-b4yg1o-b3`) found six rows of its scope already done on main. They are closed here with evidence (LR-176: a step this session can do itself):

| Row | CR | Evidence on origin/main c9d33d85cf |
|---|---|---|
| PIPE-FLAKE-FO3ST3 | CR-746 | 164fec08 (8 Dec): tests/check_fo3st3_types_browser.ts lines 206-209 wait for the Dubai reload and compute the hour |
| ENF-OPENER | CR-775 | 0dc4976dd1 (#5904): qa-pr-trigger.yml line 14; qa-pr-opener.sh line 83 names the right path |
| ENF-943 | CR-776 | 73773fee3d (L-PIPE8 P6): lead-blockers.py check (c), five cases in check-lead-blockers.sh, run by lead-watch.sh |
| P-909 | CR-801 | (a) `max_parallel_checks` re-set from measured failures (5 Dec; 7cc34660a5, 8 Dec); (b) overtaken by the standing flaky rule (B122 ledger; PIPE-247b e6e1235565): none of the four named checks is in tools/flaky-ledger.tsv; (c) clean-up B3 overtaken by the 3 Dec switch (#4684) |
| P-953 (audit files) | CR-802 | design/ux-2026-11-11/round-2-2026-12-05.md and score-history.md are on main |
| P-961 | CR-803 | comment-run.yml restored with `/run full` by PIPE-247b (e6e1235565, 8 Dec) |

The six AI rows (AI-POSITION, AI-REG, AI-DEMO, AI-EVAL, AI-CAP-DOCS, AI-ENGINE-CORE) are Ready in BACKLOG's "Ready rows, shaped S6 batch 3".

Duplicate check: these rows have no other closing PR or record (searched the open PRs and `git log origin/main --grep` for each id, 10 Dec); none.

## Checks
* **Offline rebuild.** run.sh's own steps with `CR_OFFLINE=1` inputs, written to a scratch folder and not committed. It lists all six as Done with the evidence above and the six AI rows as Ready. Totals: Done 256, Ready 61.
* **The script still parses:** `python3 -c "import ast; ast.parse(open('…/build.py').read())"` exits 0.
* **Docs:** `bash product/tools/check-docs.sh` exits 0.
