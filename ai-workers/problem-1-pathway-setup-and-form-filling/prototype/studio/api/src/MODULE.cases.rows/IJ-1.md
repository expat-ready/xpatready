Entry points: every `/api/runtime/*` route reads its person through `core.ts` `actorOf`; with a valid `x-staff-session` that person is the signed-in staff member (`StaffActor`, duties from keys), whatever `x-actor` names (IJ-1, P-841; `features/case-firm-door.ts` `sessionPerson`).
Entry points: `case-access.ts` `staffCaseWhere`, `staffMaySee`: a staff member's case scope on `Runtime.reach` (404 outside it) and on the case list.
Tests: `tests/check_ij1_session_actor.ts`
