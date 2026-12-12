Entry points: `case-firm-door.ts` `sessionPerson` (IJ-3, QA-622): on every copy, local included, a `x-staff-session` that is not valid (deactivated, removed, signed out everywhere, revoked, made up) on a case path (core.ts `CASE_SIDE`) → 401 SESSION_ENDED, never read as none; `staffSessionRequired` covers `CASE_SIDE` too.
Tests: `tests/check_ij3_no_actor_header.ts`
