Entry points: `case-firm-door.ts` `sessionPerson` (IJ-1, P-841): a valid `x-staff-session` on `/api/runtime/*` is the person; the request runs in the session's firm, `x-actor` becomes a one-request marker, and a case of another firm in the path is 404.
Tests: `tests/check_ij1_session_actor.ts`, `tests/check_qa896_staff_session_door.ts`
