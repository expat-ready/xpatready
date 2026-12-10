# QA-1060 journey test, reviewer role, 9 Dec 2026

Commit `28224283a1831f52d424fc1b00599561b830b762`. There is no UI change (the server's passkey start answer only), so
the journeys ran at the passkey door, in process, against the recorded Cognito fake and the local stand-in
(`studio/tests/check_qa1060_passkey_decoy_shape.ts`). No browser walk was done (the caller agreed one was not needed).

## Journeys
1. **Main path.** Someone outside the firm, right after a deploy, types an unknown email and asks for passkey sign-in. Goal
   ("I can't tell whether this email is staff"): the answer has the same keys, order, `rpId` and `timeout` as a staff
   member's. **Held** (Cognito and local). The same check on main's code: **fails** (no `rpId`, 300000).
2. **Alternate.** A staff member signs in first, then an unknown email is tried on the same server task. The learned shape is
   still used, and the email's decoy credential ids are unchanged. **Held.**
3. **Error path.** Cognito has no relying party configured: the decoy has no `rpId` and asks Cognito nothing. **Held** in
   the port. In the running app the setting always has a default (review N1).
4. **Across the boundary.** The deploy gives the app the pool's relying party. **Held by reading the code**
   (`service.ts:234,238,295`; `service-checks.ts:395`). **No test** covers the app wiring (review I1).
5. **Break it.** A fresh challenge each call, of the same length; sealed attempts of the same length; no extra provider call
   for an unknown email. **Held.**

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1 passes and fails on main |
| Next step obvious | ½ | Not walked: no UI change |
| Plain words | 1 | No new user-facing text |
| Feedback and state | 1 | The learned shape after a real start is unchanged (journey 2) |
| Correct data | ½ | The port is right; the app's wiring line is untested (I1) |
| Error recovery | 1 | No relying party → no `rpId`; not ready → 503, unchanged |
| Accessibility and screen sizes | ½ | Not applicable to this change; not checked |
| Speed | 1 | `decoyOptions` is local; the MIN_START_MS floor is unchanged |
| Visual quality | 1 | No visual change |
| Trust and sources | 1 | The 180000 timeout is marked NOT verified live, and the check is routed to QA-1059 |

**8.5 / 10. Pass** (8 or more, no 0). To raise it: test the wiring (I1).

Not tested: the live Cognito pool's real options; a screen reader; an intended user's own walk (D17 and D20 stay with the founder).
