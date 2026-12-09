# Review round 4 (diff only): PR #6062, CS-W3-r1 (R1.3 Walls between firms)

Reviewed: `git diff 8a78112a0d 1986e35ebc` (the last approved code head was 8a78112a0d, round 3 Approve). This is a risky PR because it adds a migration, so root REVIEW.md applies: Approve only when no Important is open.

**0 Important, 1 Nit, 0 Pre-existing**

What the diff holds:
* 87225db170 is records only. It changes the `.approve` line to `Reviewer: Approve 8a78112a0d…` and adds `.pr-comments.md`, which is the round-3 prose. Both are correct.
* 1986e35ebc is test only: `prototype/studio/tests/check_csw2_evidence.ts:121-127`. No migration, app code or rollback changed.

## 1. Is that the true cause? Yes, and this is a root-cause fix.
* `seedBase` (`check_csw2_evidence.ts:72-74`) seeds three things: party P0 with no firm, its person record S0 with no firm, and D0, a firm F1 `case_document` of S0.
* `rest()` (`:43`) replays every migration after CS-W2 evidence. That now includes `20261209120000_shared__csw3r1_party_firm_repair`.
* In that migration, `case_party_firm_links()` lists `case_document` as a link. For S0 it finds one link, F1. `case_party_firm_counts()` finds no relationships for P0, so P0 counts one firm. The repair then gives P0, and S0 with it, firm F1.
* The old DW7.2 line then inserted a firm F2 document for S0. `case_evidence_document_firm_fill` refused it because S0 now has F1. That is exactly the CI error.
* So the test was failing because of the migration's intended behaviour, not because of a product bug. The repair is correct here: S0's only case-side link is a firm F1 document.

## 2. Is the fix a correct re-expression of the line's intent? Yes. The test is not weakened.
* DW7.2 says: "a document of a person whose party has no firm keeps the firm the code gives". This needs a person with no firm at the moment of the insert.
* Before the repair, S0 was that person. Now the line seeds its own: party u(328) and person u(329), both with no firm. It does this inside the same rolled-back transaction, under `pre` (replica mode). The fill trigger still runs, because it fires ALWAYS.
* The case under test is the same as before: no firm on the party or the person, a document naming F2, and the fill must return F2.
* The rollback means nothing leaks into later counts. u(328) and u(329) are used nowhere else in the suite.

## 3. Is the new assertion right? Yes.
* `:123-124` checks that S0's party and S0 both have F1 after the replay. This matches what the repair does: it fills the party, then its people.
* It also records the cross-suite effect, so a later change to the repair shows up here as well as in `check_csw3r1_party_repair.ts`.

## 4. Does any other line depend on S0 having no firm after `rest()`? No. I read the whole suite.
* **DW7.1 counts (`:88-91`):** these count `case_document` rows by firm. D0 was F1 before the repair and still is, so the expected `3/1/0` is unchanged. `answer_subject` and `party` are not counted.
* **DW7.1 wrong-firm check (`:92-93`):** it joins `case_document` to `answer_subject` where the person's firm is not null. S0 is now F1 and D0 is F1, so the result is still 0.
* **DW7.3 `onlyFixed` on D0 (`:171`):** every user trigger is set aside except `case_cases_firm_fixed`. That guard refuses the move to F2 because D0's own firm changes. S0's firm plays no part.
* **Other lines:** no other line names S0, P0 or D0.
* **Scratch database B (`:244-`):** it seeds `seedBase` but stops at the CS-W2 migration and never calls `rest()`, so the repair never runs there.
* **Part 2 (W7 on the isolated copy):** it is not affected. The repair only gives people the firm their documents already have.

## Run
`run-suites.sh --only "check_csw2_evidence.ts"` at 1986e35ebc gave PASS, 33/33, in 45 s. It used its own scratch databases. No paid call.

## Findings
1. **Nit (diagnostics):** `check_csw2_evidence.ts:123-124`. The new `ok(...)` passes no third argument. If it fails, CI shows no value, which is the gap that made this CI failure slow to read. Fix: pass the queried string as the detail. For example, put the result in a `const s0 = A.sql(...)` and call `ok(..., s0 === \`${F1},${F1}\`, s0)`. This is optional and does not block.

No journey score this round: the diff is test-only on a database suite and has no screen.

Verdict: Approve 1986e35ebcb425f4f425ecb0e171f27b8db7c2f4
