# QA bugs closed 9 Dec (qa capability R1.5, task QA15W, main 61972a74c)

QA-643 closed into QA-1059 (tech lead, Lead 78, on #6109, 04:5x IST 9 Dec). Its text ("the Cognito pools have no passkey setting") is out of date: the staff pools on a stack with a domain now allow passkeys (`deploy/cdk/lib/service.ts:202-228`, WebAuthn MULTI_FACTOR_WITH_USER_VERIFICATION, RP id = the stack's domain). What is left of the clause, a recorded passkey sign-in on the real pool on staging with its domain, is QA-1059 (Major), open. Report: `qa/reports/2026-12-09-capability-R1.5.md`.

| QA-643 | Gap · Major (ready qa lane, cloud halves, 21 Nov; found by the fresh Opus reader, confirmed by qa; number self-assigned) | R1.5 ("a passkey signs in on the real pool") · PF-8b, PF-4b | main b04f84f1e | **The Cognito pools have no passkey setting**; the app client allows only `userSrp` (`deploy/cdk/lib/service.ts:91`). The clause cannot pass as built. Expected: WebAuthn enabled on the staff pools with the user-auth flow, or a ruling that it belongs to PF-4b with a row. Evidence: `reports/2026-11-21-cloud-halves.md`. | deploy with PF-4b | Open |

Closed 9 Dec (qa capability R1.5, main 61972a74c).
