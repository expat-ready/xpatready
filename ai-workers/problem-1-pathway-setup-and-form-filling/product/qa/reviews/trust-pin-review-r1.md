# IR8-PIN-CHECK review, round 1 (branch claude/runtime-trust-pin at 76930636be60e2c4029b8a6d90e02f56765a6bfa)

**1 Important, 2 Nit, 1 Pre-existing**

This is a tooling row with no UI, so there were no browser walks and no journey score, as the brief says. I followed root `REVIEW.md` and checked the §9 judgement rules (none was broken). The diff is `git diff origin/main...76930636be`, 5 files.

## Runs (at 76930636be)
| Command | Result |
|---|---|
| `python3 -I product/tools/test_trust_pin_check.py` | 5 tests OK |
| `python3 -I product/tools/trust-pin-check.py` | exit 0, "15 pinned rows agree with qa's list" |
| `bash product/tools/check-docs.sh` | exit 0, "docs OK", no trust pin line |
| `npx tsx --tsconfig api/tsconfig.json tests/check_ir8_trust_claims.ts` | 10 passed, 0 failed |

## What I checked independently
* **The parser on the real `qa/CAPABILITIES.md`.** For all 15 pinned rows I compared `qa_statuses()` with the 4th cell of the row's own line. All 15 read the right cell: R1 table, header at line 139, rows at lines 141-247, 8 cells each, R1.5 Partial and the rest Works. No pinned id appears twice; the only repeated first cells are `#` and `---`. The file has no escaped pipes (`\|`): 0 hits. The Bake table (line 123, Status in column 3) is parsed but holds no pinned rows. Tables without a Status column reset `col` at the first non-table line and are skipped. See Nit 1 for the C table.
* **The check-docs block** (`check-docs.sh:279-285`). The script is `#!/bin/bash` without `set -e`, so `tpc=$?` is safe. Exit 1 with `TRUST PIN:` lines prints WARN to stdout only, and the script exit is unchanged. Exit 1 without those lines (for example a Python traceback) or exit 2 goes to `$out` and fails the script. That is correct.
* **The PINNED change.** qa's list on main says Works for R1.1 (line 141) and R1.3 (line 143), so the tool would exit 1 on main without the change. Done-when line 1 therefore needs it, even though the row's touch list does not name the file. The claims file is unchanged, and lowering a pin to match qa never lets the page say more than qa. The change is justified. But see Important 1.
* **Done-when lines → tests.** "Exits 0 on main": `test_main_agrees`. "R1.4 → Partial names R1.4": `test_mutation_r14_partial_names_r14`, which asserts R1.4 is the only line. "Missing pinned row → 1": `test_pinned_row_missing_from_qa`. "check-docs WARN, 0 on main": `test_check_docs_warns_and_keeps_its_exit`. Each test would fail without the tool. See Nit 2 for one gap.

## Findings

### 1. Important: the PINNED change turns off the suite's two BR-1 refusal tests
**Bug class:** weakened check (test proves nothing).
**Where:** `prototype/studio/tests/check_ir8_trust_claims.ts:14`, the R1.3 pin moving to Works. It disarms lines 47, 52 and 55, which short-circuit on `caps.get("R1.3") === "Works" || …`.

The refusal tests are:
* "a planted Proven on a Partial row (R1.3) is refused"
* "a Proven card whose sentence rests on a Partial row is refused"

Both plant R1.3 as the non-Works row. With R1.3 now pinned Works, both pass without calling the refusal. Nothing else in the suite tests that `problems()` refuses a Proven line or sentence on a non-Works row, and that refusal is the heart of BR-1 ("the Trust page never says more than qa says").

**Proof (scratch edit, reverted):**

| Pins | `problems()` | Suite result |
|---|---|---|
| This PR's | both "Proven but not Works" checks replaced with `if (false)` | **10 passed, 0 failed** |
| Main's (R1.1 and R1.3 Partial) | same change | 8 passed, **2 failed** (the two refusal tests) |

The PR body says "its R1.3 checks already allow either status", but that allowance is exactly what now hides the gap.

**Fix:** plant the failure on a row that is still Partial, in the same PR.
* Plant on R1.5: the `signin` card's line at `web/src/modules/platform/trust/claims.ts:49`. Use `sentenceRows = ["R1.34", "R1.5"]` for the "wide" case.
* Or pick the first pinned non-Works row at run time, and fail the setup when none exists.
* Drop the `caps.get("R1.3") === "Works" ||` short-circuits on lines 52 and 55.

Line 47's walls-card clause may keep its guard; it is a claims-state check, not a refusal test.

### 2. Nit: the parser reads the wrong cell for C rows
**Bug class:** header/row column drift.
**Where:** `product/tools/trust-pin-check.py:37-44`.

The C table's header (line 7, 8 cells) has one column fewer before Status than its data rows. Example: `| C1.1 | 1 Setup | <text> | M2 | Works |`. So `qa_statuses()` returns "M2", "M3" or "T" as the status for 111 C rows. No C row is pinned today, so nothing is wrong now. But pinning one would give a false mismatch or a false agreement.

**Fix:** skip data rows whose cell count differs from their header's, or accept only known statuses (Works, Partial, Broken, Parked …) and report anything else as unreadable.

### 3. Nit: the check-docs crash path is untested
**Bug class:** untested branch.
**Where:** `product/tools/test_trust_pin_check.py:69-75`.

The check-docs test covers only the WARN path, which is what Done-when asks for. The branch that adds `TRUST PIN: trust-pin-check.py failed (exit 2)` to the failure list (`check-docs.sh:284`) has no test.

**Fix:** add one case that runs `TRUST_PIN_TEST=<file without PINNED> bash check-docs.sh` and expects exit 1 plus that line.

### 4. Pre-existing: the C table's header does not match its rows
**Bug class:** table header drift.
**Where:** `product/qa/CAPABILITIES.md:7`. The header has 8 cells; the C data rows (for example line 9) are laid out id | map row | capability | module | status | ….

This is not caused by this diff. Log it for qa's records row.

## Questions (left-out work, P-582)
1. Whether the Trust page's walls card should now read Proven, since R1.3 is Works. This is a claims change, left out as the PR body says (its Q1). A follow-up row is needed.
2. `test_trust_pin_check.py` is not in `.github/workflows/ci.yml`, so it runs only by hand (PR body Q2). The tool itself runs in CI through `check-docs.sh`. Adding the test to CI needs a pipeline PR by the founder.

## Verdict
Changes: Important 1 has a clear fix (re-plant the two refusal tests on R1.5). The PR touches `check-docs.sh`, a guard script, so the founder merges it.

Reviewer: Changes 76930636be60e2c4029b8a6d90e02f56765a6bfa
