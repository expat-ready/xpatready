# QA-844 review, round 3 (R1.97 tamper-evident audit chain; SA-11-5 chain head anchored to the write-once archive)

Reviewed commit: `76247d6bde99f75d799d031b47272d0f33bbaea1` on `claude/cool-gauss-qgj4ve`. The tech lead allowed this round:
"Lead allows round 3: diff-only review and break of the fixes since b50e2b2dbc". It reads only
`git diff b50e2b2dbc 76247d6bde -- …/prototype/studio` (3 files, +87 −24). The branch head `75e1f3fd98` differs from
76247d6bde only in the PR-body record (`git diff --stat 76247d6bde HEAD`). The PR is **risky** (REVIEW.md §5: database schema
and a migration). It is a backend job with no screen, so there is no journey walk and no journey score.

**1 Important, 0 Nit, 0 Pre-existing**

## Test run
`COPY_PREFIX=rev844c bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/run-suites.sh --only "check_qa844_chain_anchor.ts check_aud2_s3_archive.ts check_pff1_s3_files.ts"`

| Suite | Result | Last line |
|---|---|---|
| check_aud2_s3_archive.ts | PASS | 36 passed, 0 failed (34/36 at b50e2b2dbc) |
| check_pff1_s3_files.ts | PASS | 74 passed, 0 failed |
| check_qa844_chain_anchor.ts | PASS | 60 passed, 0 failed |

On the first try, check_qa844_chain_anchor.ts stopped with "connection refused" on the demo database at 127.0.0.1:54329,
which was still starting. `pg_isready` then answered, and the rerun above is green. That was the environment, not the code.

**Mutation check.** I switched off each fix in turn in the working tree, ran check_qa844_chain_anchor.ts, then restored the
file with `git checkout` (the tree is clean). Five of the seven mutations turn the suite red:
`indexed !== true` back to `=== false` (A13 review 6), the early `anchored_seq` UPDATE removed (A13 N2), `claimed()`
removed from `alertMismatch` (A13 N1 trigger), the `audit_chain_anchor_mismatch` line removed (A13 N1 refresh), and the 6 h
rule never firing (A2 N5). Two stay green, which is finding 7.

## Round-2 findings: are they fixed?
| Round 2 | Status at 76247d6bde | Root cause or symptom |
|---|---|---|
| 5 Important: fake S3 paged by position, so StartAfter dropped on page 2 duplicated keys | **Fixed.** `fake-s3.ts:84-88`: the token is the page's last key (base64url). A token takes the place of `start-after`, and S3 also reads StartAfter on the first page only. `check_aud2_s3_archive.ts` is 36/36. The PFF-1 adapter (`s3-files.ts:185`, token only) still passes 74/74. | Root cause |
| 6 Important: an anchor whose index entry was never written locked the job in "index failed" | **Fixed in the code.** `anchor.ts:182` writes the entry whenever the index is not known to hold it (`indexed !== true`, and `putOnce` takes a key that already exists). A13 "review 6" proves the heal (it goes red without the change). Second half: `anchor.ts:196-197` keeps 'platform''s `write_failed_at` in a run whose index read failed. That is correct by reading, but no test proves it: see 7. | Root cause |
| Breaker N1 Major: a swallowed claim silenced the mismatch | **Fixed.** `anchor.ts:186` logs `audit_chain_anchor_mismatch` at `error` on every mismatched run. `claimed()` (`:296-301`) is the exact complement of the claim UPDATE's WHERE (`> stale AND <= at`, same seq), so on a normal row the result is the same as before. A row that shows no claim (a trigger, a gone row) alerts. Both A13 N1 lines go red without the change. The same guard in `alertFailed` (`:290`) is untested: see 7. A swallowing trigger now gives one alert per run. That is loud, not silent, which is acceptable. | Root cause |
| Breaker N2 | **Fixed** for the failed-index-write window: `anchored_seq` is recorded at `:179`, before the index put, and the next run heals it (A13). The variant where the database owner also deletes the state row is stated as a limit in the header (`:38-40`). | Root cause, plus a stated limit |
| Breaker N3 | Stated in the header (`:40-41`, loud). With 6, a short index now also re-puts each anchored chain's entry in that spell. That costs puts but is harmless. | n/a (stated) |
| Breaker N4 | **Fixed in the code** (`:196`), same as 6's second half. Not proved: see 7. | Root cause |
| Breaker N5 | **Fixed.** `:169-170`: any line counts once the last anchor is `OWN_LINES_ANCHOR_MS` (6 h, Sample) old, or when there is no anchor or its time does not parse. A2 N5 goes red without the change. The header's limit says "up to 6 hours" (`:36-37`). | Root cause |

**Regressions looked for, none found.** The normal claim path is unchanged (see the N1 row). The early `anchored_seq` uses
`GREATEST`, and the final UPDATE still runs after it. `keepSpell` only applies to 'platform', and "index" is in
`out.failed` before the loop starts. A 'platform' chain with no anchor now gets its first anchor from the job's own lines
(`!latest` counts as old), which is harmless. The A12 change (`linesAfter === linesBefore + 1`) still proves "one line per
run". It does not hide anything.

## Findings (new, all inside this diff)

### 7. Important: two round-2 fixes have no test that fails without them; the N4 assertion passes whatever the code does
* **Where:** `tests/check_qa844_chain_anchor.ts:299-303` (A13 "review 6, breaker N4") against `api/src/platform/audit/chain/anchor.ts:196`.
  Also `anchor.ts:290` (`claimed()` in `alertFailed`), which no A13 line reaches.
* **Bug class:** test proves nothing (vacuous assertion).
* **Evidence:** the test's own comment says 'platform' has been mismatched since A5. A mismatched chain returns from the
  catch at `:188` before the final UPDATE, so nothing would clear `write_failed_at` in those two runs anyway.
  With `keepSpell` forced to `false`, the suite still passes (**60 passed, 0 failed**). With `alertFailed`'s guard
  cut back to `if (won !== 1) return false;`, it also passes (60/60). The PR claims both fixes, the second as part of "N1:
  alertMismatch/alertFailed". `pa0 >= 0` in the same assertion is always true. The code itself is correct by reading
  (the fix is the root cause), so this is a missing proof, not a bug in the job.
* **Fix:** in A13, before the two unreadable-index runs, make 'platform' match again so that its chain reaches the final
  UPDATE. For example, run the N4 lines on a fresh platform state: restore the line removed in A5, or rewrite 'platform''s
  `aud_chain_anchor` row and archive so they match. Then check that two runs with `failIndexList` raise one
  `audit_write_failed` on 'platform'. The line must go red with `keepSpell = false`. Add one line where a trigger swallows
  the `write_failed_at` claim on a chain whose archive put fails: it must still alert, and go red without `claimed()` at
  `:290`. Drop `pa0 >= 0`.

## Questions (left-out work, P-582, for the Lead's X-rows)
Unchanged from round 2: m4 (`audit_chain_anchor_off` only logs when no archive is bound in production), real S3 Object Lock
proof of `StartAfter` and the two prefixes in the founder's AWS window, and a runbook line for `entity: audit_anchor`,
`rule: SA-11-5`.

Finding 7 continues the numbering from round 2. Round 2's Important 5 and 6 and breaker N1, N2, N4 and N5 are fixed in the
code, and N3 and the limits are stated. Only the proof for 6's second half (N4) and for `alertFailed`'s guard is open. It
is a small test-only fix with no change to `anchor.ts`. This is past the two-round limit, so the tech lead decides between
a diff-only check of the test fix and a fresh reviewer.

Verdict: Changes
Reviewer: Changes 76247d6bde99f75d799d031b47272d0f33bbaea1
