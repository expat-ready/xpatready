Entry points: `actorOf(header)` gives the case door's signed-in staff member (`StaffActor`, `isStaffActor`, `SignedIn`) when the header is the door's one-request marker; any other id is looked up as before (IJ-1, P-841). `need` and `Audit.log` take a staff member (a bare staff id is written `staff:<id>`).
Tests: `tests/check_ij1_session_actor.ts`
