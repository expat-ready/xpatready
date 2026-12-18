Title: pipeline: ENFORCE-FINISH-FIRST 4/5 — Enforcer checks C-briefs-ready and C-bug-retest-2h (P-1093, P-1090)

## What and why
Founder P-1090 named four rules to enforce by tool: WIP cap (1/5), finish-first order (2/5), **briefs ready ahead** and **bug-batch retest within 2 h** (this PR). Both become read-only Enforcer checks, each one PASS/FAIL line.

* `product/tools/finish-checks.py` (new):
  * **C-briefs-ready**: ≥10 ready briefs at 09:00 and 21:00 IST (the 20 minutes after: the Enforcer's 08:59/20:59 run reaches it after ~2-5 min) and for 30 min after a Lead hand-over: the later of the time on `CURRENT-LEAD.md`'s `current_lead:` line ("· 18 Dec 14:2x IST"; x = 9) and the commit that changed that line (records PRs land up to hours later). A ready brief: `product/briefs/ready/*.md` at the ref that `brief-check.sh --brief` accepts, judged at its commit time (night-list.py's own rule, reused). Not due: PASS with the count. Due and under 10: FAIL naming the count, the folder and up to 3 refused files.
  * **C-bug-retest-2h**: every PR labelled `bug-batch` merged in the last 3 days has a `qa:` PR created within 2 h after its merge whose title or body names `#<n>` (one search per batch for its own 2-hour window; a result set GitHub cuts short is exit 2, never a verdict) (`#71020` never counts for `#7102`; a record before the merge never counts). Under 2 h with none: PASS "pending". Over 2 h: FAIL naming each PR and its merge time (stays 3 days, as the record of the miss: a late record never turns it green). Reads GitHub's search API through `gh` (GET only); unreadable → exit 2, never PASS.
* `.claude/skills/enforcer/SKILL.md` step 7a: the Enforcer runs both in its clone of main and adds the two lines to its report to the Lead (skill stays under 10 KB: 10,237 bytes after main grew it to 10,110; to fit, steps 2 and 7 now point to the host rule above instead of repeating it, and step 3 names `<product>`, a duplicate merged under P-203; check-docs exit 0).
* `product/briefs/README.md`: where ready briefs live and what the check counts. `ci.yml`: the self-test.

## Done when, with evidence
Run in this lane's cloud copy, branch from origin/main `627327e553`:
* `python3 -I product/tools/finish-checks.py --self-test` → **exit 0**, 21 PASS / 0 FAIL: due at 09:05/21:10, not at 09:20/13:00; due 11 min after a "14:2x" hand-over, not 40 min after; year boundary; 9 good + 1 refused brief at 09:05 → FAIL "9 ready", the refused file named (real brief-check.sh on a throwaway git repo); 10 at 21:05 → PASS; none after a hand-over → FAIL; end to end on a git repo laid out like the real one (run from the product folder): a hand-over line written 15:24 that landed at 16:09 is due at 16:30; bug_retest end to end with a stand-in search finds a record by its narrow per-batch search; a record that would be result 101 → exit 2 "cut short"; GitHub's incomplete_results → exit 2; due at 09:19, not 09:20; bug-batch: #7100 retested passes, #7101 (not a qa: PR), #7102 (`#71020`), #7103 (after 2 h) FAIL; 1 h with none → pending PASS; a record before the merge does not count.
* Live, read-only, 18 Dec 07:56 IST: `briefs-ready` → `PASS C-briefs-ready: not due ...; 0 ready briefs` (exit 0); with `--now` 09:05 IST → `FAIL C-briefs-ready: 0 ready briefs at 09:00 IST, under 10` (**exit 1**); `bug-retest` → `PASS C-bug-retest-2h: 0 bug-batch merges retested in 2 h` (exit 0: no `bug-batch` label exists yet).
* `enforcer.sh --self-test` exit 0; `check-docs.sh` exit 0; `ci-and-lists.mjs` exit 0.

Mutation: removing the `qa:` title test → 1 FAIL; removing the 2-hour window → 1 FAIL; `git log` without `:(top)` → 1 FAIL; `ls-tree` without `--full-tree` → 2 FAIL.
Duplicate check: searched BACKLOG*.md, open PRs (gh), main's tools: `flow-buffer.py` checks board days, not briefs; `qa-due.sh` checks after-merge qa rounds (C03), not bug batches; no `bug-batch` label or `briefs/ready/` folder exists; none.
Docs read: none (no new library API; GitHub search qualifiers `is:merged`, `label:`, `merged:>=`, `created:>=` as `qa-due.sh` already uses them).
Explainer: at 09:00 and 21:00 IST, and after a Lead hand-over, the Enforcer tells the Lead if fewer than 10 ready briefs wait in `product/briefs/ready/`; and it tells the Lead when a merged bug batch has had no qa retest for 2 hours.

## Review
* Lead 15 read of `c4839613`, minor (1): `product/briefs/ready/` did not exist. Fixed: the folder lands with its own README.md, which is not counted as a brief (self-test case added; a mutation counting it → FAIL). Live at HEAD now: not due, exit 0, 0 ready briefs; at 21:05 IST: `FAIL C-briefs-ready: 0 ready briefs at 21:00 IST, under 10`, exit 1, until the Lead writes 10 briefs there. Minor (2), names split on whitespace: follow-up row (brief file names have no spaces today).
* Round 1 (`989a091`): Changes. I1 (one 3-day `qa` search, 178 results, one page of 100) fixed: one search per batch for its 2-hour window, a cut-short search is exit 2. I2 (hand-over records land on main up to 3 h after the written time) fixed: the 30 min run from the later of the two. N3 window 20 min; N4 the FAIL line says a late record never clears it; N5 SKILL step says exit 1 is a result; temp repos removed. Found while fixing: run from the product folder (as in the Enforcer's clone), `git ls-tree` and `git log -- <path>` read paths relative to that folder, so no brief and no commit time was ever read; fixed (`--full-tree`, `:(top)`), and the self-test now runs from the product folder.

## Risk
* Low (read-only). Two definitions are mine, because the A19 design note is in the Lead's local side notes, not readable here: **"ready brief" = a file in `product/briefs/ready/` that brief-check accepts**, and **"qa retest record" = a `qa:` PR naming `#<n>` created within 2 h**. The label `bug-batch` does not exist yet: the Lead or lanes add it to bug-batch PRs.
* The Enforcer's checklist is capped at 21 checks (A529, A553): these two run as step 7a beside enforcer.sh, not inside its numbered list, so its n/21 is unchanged.
* Pipeline and skill files: the founder's merge.

On the demo: nothing. Cost: US$0. Context share: small.

## Questions
* Question for the tech lead: confirm the two definitions above (or point me to A19's wording); and whether these two should become C22/C23 inside enforcer.sh, which needs the founder to lift the 21-check cap (A529/A553). My recommendation: keep them as step 7a until a check elsewhere is retired.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
