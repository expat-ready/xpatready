# Review round 2: PR #3650, PF-11 part 1b, export hygiene (R1.22)

**0 Important, 2 Nit, 0 Pre-existing.**

Head reviewed: ffc7bad0aca9f95254092c5cbbdee86548b72c9f (its last commit adds only the PR body file).
Round 1 reviewed c9f84e06801163e4142683abfc8504565eaba441 (`review-part1b-round1.md`, Changes).
Scope, diff only (REVIEW.md §6.2):
- `git diff c9f84e0 b9a14b455`: the round-1 fixes in `service.ts` and `check_pf11_firm_export.ts`.
- `git show --remerge-diff e62a0edb6` for the same two files: the merge-with-main conflict resolution.
- Main's own changes are not reviewed.

I ran everything from a `git archive ffc7bad0a` copy in the scratchpad, with `node_modules` linked. Nothing ran in the shared checkout. The local cluster on 127.0.0.1:54329 was not running, so I started it for the run and stopped it afterwards.

## Suites (head ffc7bad0a)
| Suite | Result |
|---|---|
| `check_pf11_firm_export.ts` | 59 passed, 0 failed, exit 0 |
| `check_pf12b_bypass_audit.ts` | 70 / 0, exit 0 |
| `check_bypass_uses.ts` | 52 / 0, exit 0 |

## Round-1 findings
| # | Round 1 | Now | Evidence |
|---|---|---|---|
| Major 1 | The sweep's cross-firm read wrote no `platform.bypass` line | **Fixed, at the root cause.** | `service.ts:180-189`: `touchEachFirm` runs inside `asBypass`, and a firm whose line failed is dropped and counted as failed. This is the sibling sweeps' pattern. Test: `check_pf11_firm_export.ts:214-215`, a second `sweep()` writes exactly one more line for FIRM_A. |
| Minor 1 | The sweep re-reads every EXPIRED row each day | **Answered:** accepted for Release 1 volume. | PR body: reconsider with a nullable `file_deleted_at` once any firm passes 50 exports, carried to part 2's list. I accept this reason. |
| Minor 2 | A false `file_deleted` line, repeated on retry | **Wording fixed; repeat answered as accepted.** | `service.ts:199`: the line now says the file "is being deleted", which stays true when the delete fails and is retried. "Each line is one attempt" is accepted. |
| Minor 3 | Per-firm failures were swallowed | **Fixed.** | `service.ts:204`: `logPort.error("firm_export_sweep_failed", e, { firmId })`, the same shape as the siblings. |
| Minor 4 | The CHECK's `size_bytes IS NOT NULL` was untested; the `FOR SHARE` test was left out | **Fixed, and the left-out test is answered.** | `check_pf11_firm_export.ts:234-238`: a third insert, READY with no size, is refused. `FOR SHARE` is a question for the tech lead (breaker's list), named under Questions below. |

## Mutations (each applied alone in the scratch copy, run, then reverted; the restore was checked with `diff`)
| # | Mutation | Result |
|---|---|---|
| M12 | Migration CHECK: `"size_bytes" IS NOT NULL` removed | **Caught**: 58/1, DW8 m5 CHECK line |
| M13 | The sweep's `asBypass` wrapper removed (body kept) | **Caught**: 58/1, DW8 P-607 line (0 lines written) |
| M13b | `touchEachFirm` call removed | **Caught**: 58/1, same line |
| M14 | Rows of a firm whose bypass line failed are no longer dropped (`rows: all`) | Survives, 59/0 (Nit 1) |
| M15 | Merge: download name back to the UTC-day `firm-data-<iso>.zip` | **Caught**: 58/1, DW4 LR-138 firm-day name line |

## Merge resolution (e62a0edb6): correct
- `service.ts` `download`: the file read and hash check stay before the transaction (part 1b, Lead B m2).
- Inside the transaction, the order is: `firmOpen`, then the compare-and-set `updateMany` (no match gives 410), then the audit line, then `return exportFileName(readSetting(tx, firmId, TIME_ZONE.key), r.createdAt)`.
- The response uses that name. Both sides' intent holds:
  - part 1b: no 25 MB read inside the transaction, and the compare-and-set comes after the read;
  - main: the firm-day name, read in the same transaction.
- A failed setting read rolls back the DOWNLOADED move, which is correct.
- M15 shows main's name line still guards it.
- Test import: `FirmExports, BUILD_JOB, SWEEP_JOB, exportFileName`, the union of both sides. Correct.

## Findings (new, inside the round-2 diff)

**Nit 1: the fail-closed half of the Major 1 fix is untested.** Bug class: test proves nothing (missing negative case).
- Where: `service.ts:187`, the filter that drops a firm whose `platform.bypass` line failed.
- Why it matters: mutation M14 (act on every listed firm even when its line failed) passes 59/0. The code comment says a firm "whose line fails is skipped and counted failed". P-607 makes that the important half.
- Not Important because:
  - the code is right;
  - it copies the sibling sweeps word for word;
  - the PR's Done-when lines do not claim this case.
- Fix (optional): one DW8 line with an audit recorder that throws for one firm. Assert that its row is untouched and that `failed` counts it.

**Nit 2: the PR body says Major 1 is "tested through the walled pool".** Bug class: inaccurate claim (wording).
- Where: `qa/reviews/claude-runtime-pf11-hygiene.pr-body.md`, the "Review round 1" paragraph.
- What is true: the new line (`check_pf11_firm_export.ts:214-215`) runs as the table owner and counts audit lines. It does not run as `xr_app`.
- It still catches the `asBypass` removal (M13), so the proof holds.
- Fix: reword to "tested by the bypass line count (M13 caught)".

## Questions (left-out work, REVIEW.md §1)
- Firm-row `FOR SHARE` interleave test: left out. The PR asks the tech lead; it is recommended for the breaker's attack list.
- Minor 1's `file_deleted_at` reconsider point: carried to part 2 (#3686).

## Screen-review and journey
- No screen and no visible behaviour changed in this diff. Screen-review items do not apply.
- The reviewer's journey score stands from round 1: 8.1/10, in `journey-test-reviewer-2026-11-25.md` beside this file. Nothing in this diff bears on a journey criterion.

## Could not check
- The real S3 adapter.
- pg-boss's real recurring run.
- A deterministic `FOR SHARE` interleave.

Reviewer: Approve ffc7bad0aca9f95254092c5cbbdee86548b72c9f
