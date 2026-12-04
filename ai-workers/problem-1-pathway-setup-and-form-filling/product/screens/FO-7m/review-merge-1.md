# FO-7m (the monthly trust check, R1.58): review of the merge of main, dfed5fa

Scope: diff-only review of merge commit dfed5fa6e24342f7f74746dd80c6b921ec340754 (origin/main into the branch). The code was approved at 0cb83db9 (round 3). REVIEW.md §6: this merge touches the PR's files (area.tsx, routes.tsx), so it gets a diff-only check and does not carry the approval over automatically.

**0 Important, 0 Nit, 0 Pre-existing**

## (1) Conflict resolution: nothing lost
* `web/src/modules/client-money/area.tsx`: both imports kept (`TO_MOVE_*`, `MONTHLY_CHECK_*`). Both ITEMS entries kept, main's "To move" first, and both keep `trust: true`, so the `TrustOnly` gate and the `me.keys` filter (`shownFor`) still apply to each. The rest of the file is unchanged from both parents.
* `web/src/modules/client-money/routes.tsx`: both imports and both routes kept (`/money/to-move`, `/money/monthly-check`). No path clash.
* `git diff 9428ecf22..dfed5fa` on `web/.../monthly-check` and `api/src/client-money/monthly-check` is empty, so the branch's FO-7m code is untouched. Under `prisma/` the only changes come from main: the FO-15a migration and rollback, `front-office-assessment.prisma`, and 3 relation lines in `front-office-sales.prisma`.

## (2) Main does not break FO-7m
* Migration order: `20261204060000_shared__fo15a_assessment_record` sorts before `20261204070000_shared__fo7m_monthly_check`. A grep of the FO-15a SQL for money, trust and to_move finds nothing, so it does not touch any object that FO-7m uses.
* Main's to-move and trust changes are API-only (`trust/list.ts` is new; `reads.ts` exports `seen`; `routes.ts` adds `GET requests`; one provider line in `features/client-money-trust.ts`). Main brought no SQL that touches the `money_to_move` view or the objects `money_monthly_parts` reads (`money_owed_live`, `money_moved_live`, `money_move_batch`/`_line`, `money_trust_entry`, `money_payment`, `money_credit_note`).
* Re-run on dfed5fa: `check_fo7m_monthly_check` 35/0 (DW4 still matches the To move list), `check_prisma_schema` 8/0, `check_pf1_module_routes` 28/28. Browser: `check_fo7m_monthly_check_browser` 16/16 on an isolated copy (fo7mr, :4477, stopped afterwards). I accept the builder's other runs as reported.

Journey score: not re-scored. This is a merge-only diff, and the screen's journey was scored in the approved rounds.

Reviewer: Approve dfed5fa6e24342f7f74746dd80c6b921ec340754
