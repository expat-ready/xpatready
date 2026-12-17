Entry points: SIGNIN-LANDING (R1.80): `GET /api/runtime/cases?mine=1` keeps only the person's own open cases (the client's file owner or an open team row, by `caseScope`'s own rule, whatever else their keys let them see; `staffOwnCaseWhere` in `case-access.ts`), for Home's "My cases".
Tests: tests/check_signin_landing_browser.ts
