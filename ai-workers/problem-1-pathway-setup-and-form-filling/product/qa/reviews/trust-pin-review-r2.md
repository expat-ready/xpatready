# IR8-PIN-CHECK review, round 2 (branch claude/runtime-trust-pin at c21e9853332d001f116281876068a91667c31714)

**0 Important, 0 Nit, 0 Pre-existing** (nothing new; round 1's Pre-existing 4, the C table header in `qa/CAPABILITIES.md:7`, stays open for qa as the builder says)

This is round 2, so I read the diff only (root `REVIEW.md` §6): `git diff 76930636be..c21e985333`. It has 5 files: the tool, its test, the IR-8 suite, the PR body and the round 1 report. This is a tooling row, so there was no browser walk and no journey score. None of the §9 judgement rules is touched by the diff.

## Runs (at c21e985333)
| Command | Result |
|---|---|
| `python3 -I product/tools/test_trust_pin_check.py` | 7 tests OK |
| `python3 -I product/tools/trust-pin-check.py` | exit 0, "15 pinned rows agree with qa's list" |
| `bash product/tools/check-docs.sh` | exit 0, "docs OK" |
| `npx tsx --tsconfig api/tsconfig.json tests/check_ir8_trust_claims.ts` | 10 passed, 0 failed |
| Round 1 mutation: both "Proven on a non-Works row" checks in `problems()` set to `if (false)` / `else if (false)` | **8 passed, 2 failed**. The two that fail are "a planted Proven on a Partial row (R1.3) is refused" and "a Proven card whose sentence rests on a Partial row is refused". After restoring: 10/0, and the working tree is clean. |

## Round 1 findings
1. **Important 1 (R1.3 pin switched off the BR-1 refusal tests): fixed, root cause.** `check_ir8_trust_claims.ts:50` builds `partial`, a copy of the pins with R1.3 set to Partial. Both refusal cases (lines 52-53 and 58) run `problems()` against `partial`, and the `caps.get("R1.3") === "Works" ||` short-circuits are gone. The p1 assertion now matches the exact text "is Proven but R1.3 is Partial". The real-claims pass at line 44 still uses the real pins, so the copy does not hide a real drift. The mutation above shows that both tests would fail without the refusal again. The fix holds whatever qa later says about R1.3, which is sturdier than the R1.5 re-plant I suggested.
2. **Nit 2 (C rows read the wrong cell): fixed.** `trust-pin-check.py:36-45` records the header's width and skips any data row whose cell count differs from it. So a C row (one cell wider than its header) is no longer read, and a pinned row skipped this way is reported as "not a row" (exit 1, a WARN in check-docs). It is not silently agreed. The real list still gives 15 agreeing pins. The new test `test_row_wider_than_its_header_is_not_read` covers this case.
3. **Nit 3 (check-docs crash path untested): fixed.** `test_check_docs_fails_on_a_broken_check` points `TRUST_PIN_TEST` at a file with no PINNED. It expects check-docs to exit 1 and print `TRUST PIN: trust-pin-check.py failed (exit 2)`. It passes.

## Questions (left-out work, P-582)
Both are unchanged from round 1 and still need rows from the Lead:
* the walls card's claim now that R1.3 is Works;
* `test_trust_pin_check.py` in `ci.yml`, which needs a founder pipeline PR.

The PR touches `check-docs.sh`, a guard script, so the founder merges it.

Reviewer: Approve c21e9853332d001f116281876068a91667c31714

Verdict: Approve c21e9853332d001f116281876068a91667c31714
