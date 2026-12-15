Title: qa: capability GJ14-RETEST on main 15b954ed2e — QA-1210 and QA-1211 closed (each twice), GJ14 passes by screens (13/15), PL-22b counts (UI 26/28)

# qa: capability GJ14-RETEST on main 15b954ed2e — QA-1210 and QA-1211 closed, GJ14 pass (13/15), PL-22b counts (26/28)

**What and why.** The tech lead (Lead 3) asked for this round: "on current origin/main (after #7074 and #7184), retest QA-1210 and QA-1211 by their own checks, each twice on a fresh isolated copy; re-walk golden journey GJ14 end to end in a visible browser; score PL-22b (R1 UI row) from #7184 per qa/built. Close only rows proven twice." **Tested commit: main 15b954ed2ed7a0473dd4b0d416f8eb9cfc81096d.** Records and qa checks only; no app code.

**Checks and results** (from prototype/, each on its own isolated copy, never :4400, live AI off):
- `tests/qa/check_qa_gj14_renewal_screens.ts` (QA-1210's and QA-1211's own check): **26/26 exit 0, twice** (qa_gj14 :4476, qa_gj14b :4477). k2 API line: 201 on the filing's only decision, which has a microsecond stamp. The test-only truncation did not run.
- `tests/qa/check_qa1211_gj14_expiry_by_screens.ts` (**new**: GJ14 by screens only, the status expiry typed in "Add status expiry…"): **29/29 exit 0, twice**. Run 1 was headed under xvfb (qa_gj14w :4478), run 2 headless (qa_gj14w2 :4479). After the reviewer's Minor on 351cdc6dbc, the past-date line was tightened: the words must sit in the date field's own note (`aria-describedby`) and the field must be marked invalid. It then passed **29/29 twice more** (run 3 headed on qa_gj14w3 :4478, run 4 headless on qa_gj14w4 :4479), exit 0.
- #7074's `tests/check_gj14fix_status_expiry_browser.ts`: 23/23 exit 0 (qa_fix :4475).
- `tests/check_pl22b_components.ts`: 20/20 exit 0, twice. `tools/count-hex.mjs` exit 0 (72 ≤ 72). `tools/type-scale.mjs` exit 0. `check_pl10_tokens.ts` 76/76. `check_w1_level_tokens.ts` 31/31.
- `tests/qa/check_qa_pl22b_contrast.ts` (**new**: axe colour contrast on /cases/<id> and /content at 1440, 1024 and 375): 7/7 and 6/6, exit 0 (qa_pl22b :4474).
- GitHub walks are green on dff03896ea (run 49483569811) and on 15b954ed2e (run 49485344179).

**Records:**
- `qa/BUGS.md`: the QA-1210 and QA-1211 rows are moved word for word to `qa/BUGS-CLOSED.md`, with their closing evidence. One header line is added.
- `qa/golden-journeys-2026-12-15.md`: GJ14 passes; **13/15**.
- `qa/ui-proven-2026-12-15-pl22b.md`: PL-22b meets its Done-when, 7 of 7 clauses; it counts; **UI proven 26/28**.
- `qa/reports/2026-12-15-capability-gj14-retest.md`: the report.
- `tests/qa/README.md`: index lines for the two new checks.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor new. Closed: QA-1210 (Critical) and QA-1211 (Major).

**Before and after:** the GJ14 screens (the dialog, the past date refused at the field, the step with its four reminders) were looked at in the session. The check replays them with `HEADED=1 xvfb-run -a`.

**On the demo:** nothing (records only).

**Cost:** US$0.

**Risk:** low. Records and two new qa checks that no suite runs.

**How to revert:** revert this PR.

**Questions** (each with my recommendation):
1. #7184 filed no `qa/built/PL-22b.md`, so I scored PL-22b on its BACKLOG Done-when, as PL-4 was scored. I recommend counting it (26/28). Say if the count needs a journey-test /10 for a row with no screen of its own.

**Review:** the first head, 351cdc6dbc, had `Reviewer: Approve` with two Minors, and both are fixed in this head. The BUGS-CLOSED rows had a 7th cell that GitHub hides; it is now merged into the 6th. The past-date refusal is now tied to the field. This head needs its own Approve.

**Done when:** QA-1210 and QA-1211 are proven twice and closed; GJ14 is re-walked headed and passes; PL-22b is scored. All done.

Duplicate check: no other open PR closes QA-1210 or QA-1211 or scores PL-22b (searched the open PRs for "QA-1210", "GJ14" and "PL-22b"). #7245 is PL-22c part 1, a different row; #6912 is the older GJ13 batch-3 records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKLUUrTe2iDkMiBGt1N
