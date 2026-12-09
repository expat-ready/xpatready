# Review round 1: CS-W4 part party (R1.3 Walls between firms; QA-925 Major)

Branch `claude/ecstatic-mendel-ezylj0-party`, head `7bb803642202b8d8b01e1d2697d1b225fc5c9722`. Stacked on #6062 (CS-W3-r1, `06d2cf6e9e`, approved). This review covers only this PR's own files (`git diff 06d2cf6e9e 7bb8036422 -- <the five paths>`). The PR is risky because it adds a migration and a forced wall (row-level security).

**2 Important, 2 Nit, 0 Pre-existing**

## What I checked and ran
Everything ran on my own isolated copy `rvp`, port 4441, database `xr_studio_rvp`, with live AI off. The copy is stopped.
* The migration applies on a fresh copy. `party` ends with `relrowsecurity`=t, `relforcerowsecurity`=t, the `pf12_firm` policy and the triggers `0_pf12_firm_first` and `case_cases_firm_fixed`.
* QA-925's check (qa's, copied from the scratchpad) passed 4/4 on this head.
* `check_csw3_firm_scope` passed 164/164 with `PLATFORM_IDENTITY=local`. That includes DW7, where the demo reset runs per Sample firm with `party` walled. The foreign-key cascades from `party` to its profile, person records and relationships still work behind the walls, because referential actions bypass row-level security.
* `tests/journeys/j_3.ts` (the two-firm journey) passed 34/34.
* `rollback.sql` was run in one transaction and then rolled back. After it, `party` has row-level security off and unforced, the `pf12_firm` policy and the `0_pf12_firm_first` gate are gone, `case_cases_firm_fixed` is kept, and the `_prisma_migrations` row is deleted. Re-applying `migration.sql` puts FORCE back. The rollback is correct.
* Every code path that reads `party`:
  * The database holds four functions that read `party`: `case_cases_party_firm_fill` (SECURITY INVOKER) and the census trio, which are owner only and lift FORCE on `party` because it is in their `walls` list. No SECURITY DEFINER function, `xr_case_lookup` function or wall-reader function reads `party`. No view reads it, and no table has a foreign key to `party` other than its three children (`pack_work_pin` has none).
  * The fill triggers on `party_profile` and `party_relationship` read another firm's party as missing. The fill then sets the firm to null, and the profile's or relationship's own wall refuses the row (WITH CHECK). The bad row is refused and never written.
  * `runtime.ts:396` and `runtime.ts:561-562` run in the case's firm.
  * `REACHED` (`runtime.ts:96`) includes `subject.party`, which is a required relation. A person record of firm A always has a party of firm A, because of the composite key `answer_subject_party_id_firm_id_fkey` (`20261205014100…/migration.sql:215`). So a readable person record never meets a party hidden by the wall, and Prisma never sees a null party.
* **The narrowed guard is sound.** The census reports a person on cases of two firms only when the party has no firm. Under that same composite key, that person's records can have no firm either, so they are already hidden behind the person-records wall, and `whole()` (`runtime.ts:194-198`) already answers 409 for their cases. Walling `party` changes nothing for them. A "one firm" link is still refused, and the test proves it (`linked`). On a normal deploy the refusal cannot be reached, because CS-W3-r1's repair runs one migration earlier. It is kept as a safety check.

## Findings

**1. Important: the demo reset no longer deletes people with no firm (bug class: a delete silently filtered by the wall).** `api/src/demo.ts:580-582` runs `tx.party.deleteMany({ where: { workspaceId, firmId: null } })` inside the reset's transaction. That transaction runs as `xr_app` with no firm set. Behind the new wall a row with no firm matches no firm, so the delete now removes nothing.
* Proof: on the `rvp` copy as `xr_app`, the delete returned `DELETE 0`. In the same setup with the wall lifted in a transaction that was rolled back, it returned `DELETE 1`.
* `party` has no foreign key to `workspace`, so the workspace delete does not cascade to these rows. `sweepOrphans` (`demo.ts:656-666`) also runs as `xr_app`, so it cannot see them either.
* Each such party, with its profile and person records, is left as an orphan that no firm can see and nothing ever deletes. The migration's own NOTICE (`migration.sql:39-42`) counts these parties, so they exist on replayed and older databases.
* Fix: delete them through an owner path, as the reset's other cross-firm step does. For example, add a definer in `case_lookup`, next to `case_other_firms_in_workspace`, that deletes the workspace's parties with no firm. Add a DW7 line with a party that has no firm, and show it is gone after the reset. Or give a one-line reason I can accept (for example, evidence that no database can hold such a row), and then remove the dead line and its comment.

**2. Important: the PR body states a stricter guard than the code (bug class: claim not matching the code).** The draft `qa/reviews/claude-ecstatic-mendel-ezylj0-party.pr-body.next.md` says three things the code does not do:
* "It refuses the migration while CS-W3-r1's census lists any case linked to a person with no firm."
* The Explainer says "no case still points at a person with no firm, so no case is locked out."
* The test bullet lists only the clean pass, the lone-party pass and the refusal.

Since the latest commit, the guard (`migration.sql:29-38`) passes people on cases of two firms with a NOTICE, and their cases stay locked (409). The Lead's question covers only the lone-party narrowing, so the Lead would decide on a risky migration without being told about the two-firm narrowing.
* Fix: describe both narrowings and the reason for them (the composite key means those people already read as nobody). Name the two-firm pass test. Correct the Explainer. Put the two-firm case in the Questions.
* While editing, fill the placeholders `PREV_PR`, `PF12_RESULT`, `SUITES_RESULT` and `MUTATION_PENDING` (QA-925's check: 2/4 with ENABLE removed).

**3. Nit: the two-firm guard test would pass even if the census missed the person (bug class: a test that proves too little).** `tests/check_csw4_walls.ts:302-306` asserts only `two === ""`. Also assert that `case_party_firm_census()` in that transaction returns outcome `cases of 2 firms: left` for `u(990011)`, so the pass comes from the census rather than from a missing row.

**4. Nit: the migration's comment contradicts itself.** `migration.sql:14-15` says the guard refuses "while any case links to a person with no firm". Lines 20-23 then exempt people on cases of two firms. Say "any link the repair should have fixed" at the top as well.

## Left out (for the Lead)
* None of this PR's own work is left out. Finding 1 needs either a fix or a register row.

## Journey test (reviewer role)
* This PR changes no screen, so there was no screen journey to walk. The journey it affects is the two-firm journey, `j_3`, which passed 34/34 on my copy.
* `check_csw3_firm_scope` W1 also passed: both Sample firms side by side open a case, add a person, answer, have the person answer by link, read readiness and close the case.
* **Score: 9/10.** Every criterion passes except "correct data", which scores ½ because of finding 1 (orphans left after a reset).
* I could not test a person walking it unaided or a screen reader. Neither applies, because no screen changed.

Verdict: Changes 7bb803642202b8d8b01e1d2697d1b225fc5c9722
Reviewer: Changes 7bb803642202b8d8b01e1d2697d1b225fc5c9722
