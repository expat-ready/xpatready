# Review round 2: claude/ecstatic-mendel-ezylj0 (CS-W3-r1, R1.3 Walls between firms, QA-925)

Head reviewed: 3f473037ee27625684ac77c7c7347e6ee9901c67. Diff only, from b012786ae3, the head round 1 reviewed (REVIEW.md §6.2): `git diff b012786ae3 3f473037ee`.
Risky PR (REVIEW.md §5: a migration). Round 1's one Important is fixed, so Approve is allowed.

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* My own isolated copy: `zsh tools/isolated.sh rv2 4436 start --ttl 60`, AI_LIVE off. `check_csw3r1_party_repair.ts 4436 xr_studio_rv2` gave **18/18**, exit 0. That includes R4, the new name-answer check (breaker M1), and both R5 checks (Important 1). The copy is stopped and its database removed. Cost US$0.
* Probes, each in `BEGIN … ROLLBACK` on that copy as the owner:
  * Probe 1: relationship shapes, with 11 parties seeded the way legacy rows look.
  * Probe 2: the case party index, rebuilt and compared with what was stored.
  * Probe 3: the index rows that differ, one by one.
  * Probe 4: a deferred index event already pending when `census(true)` is called.

## Round 1 findings
* **Important 1 (cross-firm person called "one firm", then the migration aborts): fixed. Root cause fixed.**
  * `case_party_firm_counts()` (`migration.sql:69-90`) adds to the count the party's own firm (`:75`) and its person records' firms (`:76`).
  * Both the repair (`:120`) and the census (`:151`) now read that count.
  * R5 seeds a party of firm B with a no-firm person on a firm A case. The census says `cases of 2 firms: left`, `census(true)` finishes without error, and the person keeps no firm. My run gave PASS on both checks.
* **Nit 2 (SET CONSTRAINTS left on): answered.** The comment at `migration.sql:31-32` says what stays set for the rest of the caller's transaction.

Also checked (the breaker's points that this diff answers):
* **M1 (a non-superuser owner fails on the first person with a name answer): fixed.**
  * `migration.sql:103-119` sets aside the three `case_party_index_*` triggers. `migration.sql:140-145` puts each back to the state it had: `O` back to ENABLE, `A` back to ENABLE ALWAYS, `R` back to ENABLE REPLICA, `D` back to DISABLE. A trigger that does not exist is skipped (`-`).
  * The new part of R4 runs as a `nosuperuser nobypassrls` member of the owner role. It passes, and the triggers read `O` before and after.
* **No index update is lost.** Probe 2 rebuilt every participant's `case_party_index` row as superuser and compared it with the stored row. The only two rows that differ belong to people the test seeds in replica mode and leaves with no firm (Probe 3), so the repair did not cause them. The repaired solo principal's row already holds the name "Sample Given R4". The index reads its firm from `runtime_case`, not from the answer, so a firm fill changes nothing it stores. The comment at `:27-29` is right.
* **No deferred event is lost.** Probe 4 queued an index event, then called `census(true)`. It got `ERROR: cannot ALTER TABLE "client_canonical_answer" because it has pending trigger events`, a clean refusal. Nothing is dropped silently.
  * In the migration, nothing is pending: the only statements before it are `CREATE FUNCTION`.
  * Disabling a constraint trigger (not internal) needs only ownership, which the owner role has through membership. R4 proves this.
* **m1 (a relationship between two firms): fixed.** Probe 1 results:

  | Shape | Result |
  |---|---|
  | Symmetric: C on an A case, D on a B case, both with no firm, C↔D related | Both `cases of 2 firms: left` |
  | Party with no firm on an A case, related (as the `to` end) to a party of firm B | Left |
  | C and D both on A cases, related | Both get A, and the relationship gets A |

* **n2, n3:** the DO block now calls `public.case_party_firm_census`, and the header says "seven tables".
* **m3 (locks):** documented at `:33-35`.

## Findings

### 1. Nit: the repair can still leave a relationship from a repaired party to a party with no firm
**Where:** `migration.sql:83-85` (and the claim at `:15-16`).
**Bug class:** missed case in a grouping rule.

`rel` counts the other end's firm only when it has one, or would get one. Probe 1 found two shapes where it has neither:
* C is on an A case, and its related party D is on no case. C gets A, D stays with no firm, and the relationship C→D stays with no firm.
* C and D are both on A cases, and D is also related to a party of firm B. C gets A (it counts D's likely firm A), D is left, and C→D joins A to no firm.

The effects:
* That row now joins a party of firm A to a party with no firm. `case_cases_party_firm_fill` refuses exactly this on any new write ("joins two parties of one firm only").
* The census names D in the second shape, but not in the first.
* Nothing leaks: no firm can see the row.
* The first shape cannot be reached through the app today. `runtime.ts:563` creates a relationship only together with a participant on the same case, and participants are never deleted.

The comment's words "never … join two firms" are true as written. This is breaker m1's second sentence ("a relationship between a repaired party and one that is still empty"), which the diff does not cover.

**Fix (either):**
* Add one comment line saying a relationship to a party that stays with no firm is left with no firm.
* Or have the census list such a relationship's other end.

## Judgement rules (REVIEW.md §9)
* Rule 12: the five files in the diff are all this row's (the migration, its rollback, the test, and the two round-1 reports).
* Rule 80: nothing is bought, and no new account or key.
* Rule 105a: the test output is filtered.

No breach.

## Journey test
**Not scored (n/a).** As in round 1, the diff changes no screen. It changes only a migration's functions and their test. The officer-level effect (a case that was refused with 409 reads with 200 and takes a new person with 201) is covered by R2 at the API level, and R2 passed on my copy.

## Questions (left-out work, for the tech lead; not findings)
1. Finding 1's two shapes: should a no-firm related party with no case of its own get a row? Today the census never names it, because it is linked to no case.

Reviewer: Approve 3f473037ee27625684ac77c7c7347e6ee9901c67
