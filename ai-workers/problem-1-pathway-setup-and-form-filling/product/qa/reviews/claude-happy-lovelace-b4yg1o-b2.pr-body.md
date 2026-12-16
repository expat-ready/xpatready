Title: records: shape S6 batch 2 — RUNS-WAITING-QUEUED, QA-J2a/2b, QA-J3a/3b, ENF-COV, A574, P-901

This PR is records only:
* `product/BACKLOG.md`: one new section, "Ready rows, shaped S6 batch 2", placed above "Later". That is a different place from batch 1's section (above "Next"), so the two PRs do not conflict. It is above the old copies of these rows, so `task-spec.py` and `/next` find the shaped copy first;
* this body.

It has no app code and no pipeline or gate file. It costs US$0. The current Lead reads and labels it (P-385); no label from this session.

## What
Shaping session S6 (compressed plan v2, P-991, P-992), batch 2 of 4. The next "Not shaped" Lab clean-up rows in `moscow.csv` wave order. QA-J2 and QA-J3 are each split: QA-J2 at the gate-file line (C8), QA-J3 into the kit plus the riskiest two journeys, then the other eight journeys. ENF-OPENER and ENF-943 are already done on main (questions 1 and 2).

| Row | CR | Area | Size | Starts |
|---|---|---|---|---|
| RUNS-WAITING-QUEUED | CR-750 | tooling (gate) | S | Sat 19 Dec, founder merges (C8) |
| QA-J2a row-paths map | CR-773 | qa | M | now |
| QA-J2b journey-impact gate | CR-773 | tooling (gate) | M | Sat 19 Dec, founder merges (C8) |
| QA-J3a walk kit + E6, E9 | CR-774 | qa | M | now |
| QA-J3b E4…E10 + rows with no journey | CR-774 | qa | L | after QA-J3a |
| ENF-COV requirement coverage | CR-777 | tooling | M (+S for the nightly part, Sat 19) | now |
| A574 lanes' written contracts | CR-781 | records (Lead) | S | now |
| P-901 WIP caps to plan v2 | CR-799 | tooling | S | after question 3 |

What each row carries: duplicate check, touch list, waits on, the item it sits under, size, what it deletes (P-981 (1)), a testable Done when with "stop after 3 tries" (LR-121), and its decisions quoted. Every row is tooling, qa or records, so focus-check passes without a focus-list line.

Duplicate check: searched BACKLOG.md, the completion register (design/completion-register.csv), `git log origin/main --grep` for each id, the 18 open PRs (10 Dec, one listing) and the code on c9d33d85cf. Found done: ENF-OPENER and ENF-943 (questions 1 and 2). Otherwise none.

Checks: `bash product/tools/check-docs.sh` exits 0 ("docs OK").

## Questions for the tech lead
1. **ENF-OPENER (CR-775) is done on main.** 0dc4976dd1 ("pipeline: OPENER-ROOT-BODY — the opener names the right path for a body file at the repo-root qa/reviews/"), merged via #5904:
   * qa-pr-trigger.yml line 14 fires on the root qa/reviews/**;
   * qa-pr-opener.sh line 83 names the right path.

   **Recommendation:** tick CR-775 Done on that commit.
2. **ENF-943 (CR-776) is done on main.** 73773fee3d ("L-PIPE8 P6 — lead-watch RED lines … ENF-943"): `lead-blockers.py`, run by lead-watch.sh, and check-lead-blockers.sh case (c) cover the pass case and four RED cases (another id, two CURRENT Leads, none titled, no line). **Recommendation:** tick CR-776 Done on that commit.
3. **P-901's cap of 6 is overtaken. Move the WIP caps to the plan's limits?**
   * The rows-in-progress count P-901 owed already runs: lead-watch calls `waves.py wip` (items building against 14, A532; Built-not-Proven against 12).
   * But P-991 asked for maximum parallel lanes, and P-992 (1) fixed the plan's §3 limits: ≤ 40 branches in flight, ≤ 1 row built and ≤ 2 PRs waiting per builder session, ≤ 2 merged-not-proven per qa session.

   **Recommendation:** yes, the row as shaped. waves.py then measures what the plan promised, and the stale 14/12 ACT lines stop firing on a plan that runs 25–40 branches. The other option is to drop P-901 as superseded; then the plan's limits have no check.

## Founder-step rows
None new in this batch (the S6 list is on batch 1's PR).

## Next batches
* Batch 3: P-902, P-909, P-953, P-961, P-965, A164, then AI-POSITION, AI-REG.
* Batch 4: AI-DEMO, AI-EVAL, AI-CAP-DOCS, AI-ENGINE-CORE.
