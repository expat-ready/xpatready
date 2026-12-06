# CS-W4 (R1.3 Walls between firms): the answer to #5094's challenge, 6 Dec IST

Branch `claude/kind-gates-hgzgez` (CS-W4 part 1). Briefs: Lead 32 (6 Dec) and Lead 33 (6 Dec): "FORCE RLS plus one policy
per case-side firm table that CS-W3 wraps (tables still on ALLOW stay in the allow file with their row)".

## The challenge (#5094, 5 Dec)
Walls on every case-side table with a firm column (51) would break the files still on CS-W3's ALLOW list
(`tests/check_csw3_firm_scope.ts`): with no firm set, their reads come back empty and their writes are refused. The walls had
been tried on only 7 tables (the CS-W3 spike fixture). Recommendation: finish CS-W3 part 4 first.

## The answer
The challenge holds for the tables an ALLOW file still touches, and this part does not wall them. It walls only the tables
CS-W3 already wraps, so no ALLOW file can break:

1. **Rule.** A case table with `firm_id` is walled here only when every query of it in `api/src` is in a PROVEN or SETS_FIRM
   file (by Prisma model or raw SQL), and its only relation reads (`include`, `select`) from ALLOW files are two named,
   firm-scoped ones: the CS-X1 export job (runs in the asking firm's scope, `check_csx1_export`) and `sample-validated`
   (only under sample-case's `withFirm`). A helper on no CS-W3 list counts only if every file importing it is PROVEN or
   SETS_FIRM (today one: `case-deadlines/milestones`). `tests/check_csw4_walls.ts` re-checks this rule on every run, every
   case-side file in `api/src` included, with planted fails.
2. **Result.** 25 tables qualify; **23 are walled** by `prisma/migrations/20261206094900_shared__csw4_case_walls`
   (PF-12's pattern: ENABLE + FORCE, one `pf12_firm` policy, the `0_pf12_firm_first` gate; the older integrity guards run
   as `xr_wall_reader` with EXECUTE revoked from PUBLIC, CS-W2's firm-fill functions stay SECURITY INVOKER, Lead 34;
   `rollback.sql`). A CS-W3 fix-up (first commit) makes opening a case, adding a person and person-link's Send answer in
   words with the walls on (Lead 34: one PR).
3. **Kept back with evidence:** person_link_session and demo_message qualify by the rule, but with them walled
   `check_csw3_firm_scope` failed DW2, DW9 and W1 ("Send me a code" 404, the link session 401): `person-link.ts` runs those
   paths with no firm set. They stay on the allow file with that reason.
4. **The rest stay on the allow file** (`tests/check_pf12_walls.ts` FIRM_ID_ELSEWHERE), each entry naming the ALLOW files
   that still read it (runtime_case, case_client, case_stage, filing, party and 20 more; case_client_counter has no
   firm_id). The suite fails if a table on that list no longer has an ALLOW reader, so each is walled as soon as CS-W3 moves
   its last file.
5. **Proof the journeys still work with the walls on:** `check_csw3_firm_scope`, `check_csc1_close` (its SQL fixture fixed:
   it wrote rows with no firm, which the app never does), `check_pf12_walls` and ten case-journey suites pass; the
   cross-firm suite passes twice on fresh copies (PR body, "Checks").

## Still open (for the tech lead)
* A small CS-W3 fix-up for `person-link.ts` (set the link's case firm on the code and session paths), then a CS-W4 part
  walls person_link_session and demo_message.
* The rest of the CS-W4 row (the write wall on platform-wide tables, the two named exceptions `ExtensionCodeTry` and
  `PersonLinkTry`) and the remaining case tables come in later parts, as CS-W3 part 4 empties ALLOW.
