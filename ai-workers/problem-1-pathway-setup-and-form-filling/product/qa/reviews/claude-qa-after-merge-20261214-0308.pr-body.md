Title: qa: after-merge 14 Dec — PASS: 12 items ×2, sweep 0 new, no new bug (main 3bc0a01d)

qa after-merge round (scheduled), main 3bc0a01d (DUE d072ed03a #6856). Report: `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/after-merge-20261214-0308.md`

**What and why.** Tests the 20 merges after 47917b773 (the stale round #6855 covered 010f9a31e..47917b773). Records only, plus one new qa probe.

**Plan.** Each changed item's own checks on a fresh isolated copy, twice; a new probe for the DUE fix's sibling routes; the all-screens sweep; GitHub runs; graph; decision-impact.

**Checks and results** (each command and its exit code):
- `check_case_rq07_case_links.ts` 27/27 ×2, `check_ag9_request.ts` 24/24 ×2 (exit 0): the DUE fix
- `tests/qa/check_qa_6856_malformed_case_id.ts` (new) 8/8 ×2 (exit 0)
- `check_cs98r_lmia_rules.ts` 102/102 ×2, `check_qa144_lmia_release.ts` 23/23 ×2 (exit 0)
- `check_ag1_leaver_handover.ts` 95/95 ×2, `check_ag1_leaver_dialog_browser.ts` 6/6 ×2 (exit 0)
- ADOPT-13 45/45, ADOPT-19 23/23, ADOPT-28 19/19, each ×2 (exit 0)
- QA-439 deciders 21/21, asked-beside 8/8, B107 gates, PL-17 grouping 22/22, each ×2 (exit 0)
- `check_forms_minor_f1.ts` 17/17 ×2, `check_fo7s2_card_browser.ts` 59/59 ×2 (CPU_THROTTLE=4), `check_staging_reset_refusals.ts` 31/31 ×2 (exit 0)
- `check_all_screens_sweep_browser.ts` 9/9 (159 routes × 5 roles, 0 new findings) (exit 0)
- graph G3 442, G6 28; decision-impact: no product decision without a row

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0 (live AI off).

**Risk:** low: qa records and a qa-only check.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): in the report: close stale #6855 and #6721 (recommended: close both, this report is the round of record); `main-smoke` queued 3 h on two main shas.

**Done when:** verdict PASS recorded, `qa/built/ADOPT-19.md` deleted.

Card unchanged: qa records and a qa-only check, no module code

Duplicate check: one after-merge round per DUE; #6855 covers the earlier range only.
