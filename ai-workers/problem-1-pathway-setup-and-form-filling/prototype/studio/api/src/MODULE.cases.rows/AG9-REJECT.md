Entry points: AG9-REJECT (R1.63; AG-9-7, AG-9-10): `POST /api/runtime/checklist-lines/:id/accept` (Received or Being checked to Approved) and `POST /api/runtime/checklist-lines/:id/reject` (a reason in words required; Received, Being checked or Approved to Rejected), `CaseChecklists.accept`/`reject`, each one audit line; `forLink` reads a rejected line as "Still needed" with the reason (`ask`).
Tables: AG9-REJECT: checklistLine (state, stateReason), auditEvent (one line per change).
Tests: AG9-REJECT: `tests/check_ag9_reject.ts`, `tests/journeys/j_67.ts` (W8).
