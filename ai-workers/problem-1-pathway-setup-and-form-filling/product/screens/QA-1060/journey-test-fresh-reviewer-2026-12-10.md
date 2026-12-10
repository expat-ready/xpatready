# QA-1060 journey test, fresh reviewer, 10 Dec 2026

Commit `fea64d1d8cb9a5c0424147b8f6797c05d86a2a80`. QA-1060 is R1.5 passkey sign-in, BR-5 ("the same answer for every email").
The change has no UI: it changes only the server's answer to a passkey start. So the journeys ran at the passkey door, in
process, against the recorded Cognito fake and the local stand-in (`studio/tests/check_qa1060_passkey_decoy_shape.ts`), plus
the server's own wiring (`passkeysFrom`). I did not walk it in a browser because no screen changes.

## Journeys
1. **Main path.** Right after a deploy, someone outside the firm types an unknown email and asks for passkey sign-in. Their
   goal: find out whether the email belongs to staff. Expected: the answer has the same keys, in the same order, with the same
   `rpId` and `timeout` as a staff member's answer. **Held** on Cognito and on the local stand-in. On main's source (the test
   kept) it **fails**: the decoy has no `rpId`, its timeout is 300000, and then `bare.decoyOptions is not a function`.
2. **Alternate.** A staff member signs in first, then someone tries an unknown email on the same server task. The answer
   learned from the real start is still used, and that email's made-up credential ids stay the same. **Held.**
3. **Error path.** Cognito with no relying party configured: the decoy has no `rpId` and Cognito is not called. **Held.**
   If the Passkey client is missing, the doors answer 503 as before (`cognito-passkey.ts` notReady, unchanged).
4. **Across the boundary (the deploy to the app).** When `PLATFORM_ADDRESS_SUFFIX` is set, the server's own wiring builds a
   Cognito port whose decoy uses that value as its `rpId`, with timeout 180000. **Held** (the "server wiring" case). The
   stack sets that variable to the pool's relying party in every mode that has passkeys (`deploy/cdk/lib/service.ts:234,238,273,295`).
5. **Break it.** Each call gets a fresh challenge of the same length; the sealed attempts are the same length; an unknown
   email causes no extra Cognito call. **Held.**

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1 passes (11/0) and fails on main's source |
| Next step obvious | ½ | Not walked: no UI change |
| Plain words | 1 | No new text for users |
| Feedback and state | 1 | The shape learned after a real start is unchanged (journey 2) |
| Correct data | 1 | Port and wiring are both tested (journey 4) |
| Error recovery | 1 | No relying party gives no `rpId`; not ready still answers 503 |
| Accessibility and screen sizes | ½ | Does not apply; not checked |
| Speed | 1 | `decoyOptions` makes no network call; the MIN_START_MS floor is unchanged |
| Visual quality | 1 | No visual change |
| Trust and sources | 1 | The 180000 timeout is marked NOT verified live and sent to the QA-1059 device step |

**9 / 10. Pass** (8 or more, and no criterion at 0).

## Not tested
* The live Cognito pool's real options: their keys, the 180000 timeout, and whether `allowCredentials` carries `transports`.
* `check_pf24w_environment.ts` and `check_pf4bp_passkey_page_browser.ts`: this container has no database and no `ajv` for
  isolated copies, so these are left to CI.
* A screen reader, and an intended user walking it on their own (D17 and D20 stay with the founder).
