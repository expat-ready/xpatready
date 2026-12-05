# QA-844 review, round 4 (R1.97 tamper-evident audit chain; SA-11-5 chain head anchored to the write-once archive)

Reviewed commit: `d03b7089fae1e01f4450c5b7f2131d031fc0922a` on `claude/cool-gauss-qgj4ve`. The tech lead allowed this round
(Lead 26 on #5054): "Lead allows round 4: diff-only review and break of the fixes since 76247d6bde, same reviewer and
breaker". This round reads only `git diff 76247d6bde d03b7089fa -- …/prototype/studio` (5 files, +83 −78). The PR is
**risky** (REVIEW.md §5: database schema and a migration; this round changes only the migration's comment, not its SQL).
It is a backend job with no screen, so there is no journey walk and no journey score.

**0 Important, 1 Nit, 0 Pre-existing**

## Test run
`COPY_PREFIX=rev844d bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/run-suites.sh --only "check_qa844_chain_anchor.ts check_aud2_s3_archive.ts"`

| Suite | Result | Last line |
|---|---|---|
| check_aud2_s3_archive.ts | PASS | 36 passed, 0 failed |
| check_qa844_chain_anchor.ts | PASS | 59 passed, 0 failed (60 at 76247d6bde: the de-duplication lines went, the review-7 and ruling (a) lines came in) |

**Mutation check.** I ran each mutation on an exported copy of the head (`git archive d03b7089fa`, under the scratchpad),
not in the shared tree, so the breaker's run was never touched. The repository tree is unchanged by me. Every mutation
turns check_qa844_chain_anchor.ts red:

| Mutation (anchor.ts) | Result | Lines that go red |
|---|---|---|
| `indexed !== true` back to `=== false` (round-2 Important 6) | 57/2 | A13 review 6 heal, A13 ruling (a) |
| early `anchored_seq` UPDATE removed (breaker N2) | 57/2 | A13 N2, A13 review 6 |
| `audit_chain_anchor_mismatch` error line removed | 57/2 | A7 fail, A13 ruling (a) |
| 6 h rule never fires (breaker N5) | 57/2 | A2 N5, A3 |
| `keepSpell` forced `false` (round-3 Important 7, first half) | 58/1 | A13 review 6 and 7, N4 |
| `alertFailed` guard cut to `if (won !== 1) return false;` (round-3 Important 7, second half) | 58/1 | A13 review 7 swallow |
| the old database de-duplication put back in `alertMismatch` | 55/4 | A4 pass, A4 M1/N1, A7 pass, A13 ruling (a) |
| a softer de-duplication: skip when the row already shows the same `mismatch_seq` | 55/4 | same four |
| the clear-on-match UPDATE (`:166`) removed | 57/2 | A5 restored, A13 review 7 |
| `alertMismatch` swallows an adapter throw | 58/1 | A7 fail |

This repeats my round-3 mutations (the round-3 `claimed()`-in-`alertMismatch` mutation no longer applies, since that
guard is gone by the ruling). It matches the lane's three mutations: 1, 1 and 4 FAIL.

## Round-3 finding: is it fixed?
| Round 3 | Status at d03b7089fa | Root cause or symptom |
|---|---|---|
| 7 Important: no test failed without `keepSpell` or without `claimed()` in `alertFailed`; `pa0 >= 0` was always true | **Fixed.** `tests/check_qa844_chain_anchor.ts:177` keeps A5's removed 'platform' line in `qa844_kept`, and `:269-272` puts it back and proves 'platform' matches again (`mismatchSeq === null`). The N4 line (`:277-279`) now also asserts that 'platform' is not mismatched in the second unreadable-index run, so the chain reaches the final UPDATE at `anchor.ts:195-197`. It goes red with `keepSpell = false` (2 alerts, not 1). The swallow line (`:284-295`) swallows T's `write_failed_at` claim while T's index put fails, and goes red without `claimed()` at `anchor.ts:286`. `pa0` is gone. | Root cause (the test now reaches the code it claims to prove) |

## Lead 26's ruling (a): checked against the diff
* `alertMismatch` (`anchor.ts:273-278`) now raises on every mismatched run, with no read of the row first. The UPDATE
  only records `mismatch_seq` and `mismatch_at`, and a missing row (chain K) does not stop the alert. An adapter throw
  passes up through `chain()` into `alertError`, so the other chains are still checked and the run throws at the end
  (A7). That is the same as before, now with no claim left to undo.
* `claimed()` (`:293-296`) reads `write_failed_at` only. It is the exact complement of `alertFailed`'s WHERE (`> stale AND
  <= at`), so a normal row behaves as it did in round 3.
* The breaker's round-3 forging trigger is planted (`tests/…:303-311`): a BEFORE INSERT trigger stamps a fresh "already
  alerted" claim before each run. Three runs give three `audit_chain_break` alerts and three error lines. Both
  de-duplication mutations above turn this line red with 0 alerts, so it proves the ruling.
* The migration comment, the Prisma comment and the module row match the code. The migration's SQL is unchanged.
* **Regressions looked for, none found.** Clear-on-match (`:166`) still runs, and its mutation goes red. The
  `LogAlerts` key (`observability/alerts.ts:33`) holds kind, firm and entityKey, so one chain's repeat window never
  silences another chain's mismatch.

## Findings (new, inside this diff)

### 8. Nit: two comments still say a mismatch is raised once or has a claim to undo
* **Where:** `api/src/platform/audit/chain/anchor.ts:123` ("throws at the end, after its claim is undone"; a mismatch has
  no claim any more) and `tests/check_qa844_chain_anchor.ts:2` ("a chain that no longer matches its anchored head raised
  once"). The diff left both untouched but made them wrong.
* **Bug class:** stale comment.
* **Fix:** `:123`: "…throws at the end (a failing spell's claim undone first), so the job's retry raises it". Test header:
  "…raised on every run it lasts".

## Questions (left-out work, P-582, for the Lead's X-rows)
* Paging cadence under ruling (a): `ALERT_REPEAT_MS` is 5 minutes (Sample) and in-process, and the job runs every 30
  minutes (:15 and :45). In practice, each mismatched chain therefore pages on every run until it is restored.
  That is what the ruling asks for. The header's "the alert adapter's repeat window spaces the pages" is true only within
  a run's retries. A runbook line for on-call (`audit_chain_break`, `entity: audit_anchor`, `rule: SA-11-5`: expect a page
  each half hour, here is how to restore or reanchor) would cover it. This is the runbook item already listed in round 2.
* Unchanged from round 3: m4 (`audit_chain_anchor_off` only logs when no archive is bound in production), and the real
  S3 Object Lock proof of `StartAfter` and the two prefixes in the founder's AWS window.

Finding 8 continues the numbering from round 3. Round 3's Important 7 is fixed, and each fix it names now has a test
that fails without it. Ruling (a) is implemented and proved against the breaker's forging trigger. No Important is open,
so the risky-PR rule (§5) is met.

Verdict: Approve
Reviewer: Approve d03b7089fae1e01f4450c5b7f2131d031fc0922a
