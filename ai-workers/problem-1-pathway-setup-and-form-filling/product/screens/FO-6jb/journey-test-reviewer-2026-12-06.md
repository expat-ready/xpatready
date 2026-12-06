# Journey test, reviewer role: FO-6jb (R1.54, j_54's BoldSign mode), 6 Dec, commit 27909beb

**Scope.** The diff has no screen. The deliverable is the journey j_54 on two rails, its relay, and the workflow walks-boldsign.yml. I walked the stand-in rail on two fresh copies, broke the workflow and the key check, and read the BoldSign rail (no key here, and no BoldSign calls allowed). Live AI off, US$0, never :4400.

## Journeys
1. **Main path (the stand-in, the representative and clients A, B, C):** the retainer is sent, A signs by the emailed link, the representative signs last, the signed file and its evidence are downloaded and filed on the person, and an uploaded PDF is sent to B and C. **Held:** 21/21 PASS, 1 HELD (W6, the card's signed-copy button, R1.54-later under P-916), on copy rev_j54 :4473 and again on rev_j54b :4474.
2. **The rail is named:** the first line says `J-54 rail: stand-in page (no PLATFORM_BOLDSIGN_API_KEY …)`, each step says `[rail: stand-in page]`, and the last line says `J-54 ran on the stand-in page (rail)`. **Held**, except one line (review N1).
3. **Half-set settings (key without webhook secret):** the walk stops in words before anything runs (`j_54.ts`, the STOP line). Read only.
4. **Workflow error paths:** no key, or a malformed key (15 or 513 characters, a space, a second line, `$(id)`), fails in words and calls nothing. **Held:** check-walks-boldsign.sh, 8 cases.
5. **Workflow shape broken on purpose:** a push trigger, a GITHUB_ENV write, `if: true`, `if: success()` on the later steps. **Held:** each was caught.
6. **Relay error paths:** a wrong secret, a 503 then a resend, a 401, revoking an envelope that has ended. **Held:** check_boldsign_relay.ts 11/11.
7. **BoldSign rail main path (the founder's dispatch):** read only. The relay's events match the adapter's check. The vendor-page clicks are unproven until the first dispatch. Calls are unbounded (review I1).
8. **Recovery: a cancelled run or the 40-minute stop:** read only. Open envelopes are not withdrawn (review I2).

## Data underneath
On the stand-in, j_54 itself reads the database for each step: one RETAINER request (FAKE, 1 client signer, 1 firm signer), the signer rows signed, the request SIGNED, the sealed and audit sha256 equal to the downloads, the OTHER request leaving the stage unchanged, and refusals sending nothing (2 requests before and after). I did not repeat these reads by hand.

## Break-it pass
* Every key and shape mutation above was refused.
* No secret reaches a log, requests.jsonl (record.ts stores method, address and status only), the summary or the upload.
* The relay's posts go to 127.0.0.1, which is where the copy listens (`main.ts:260`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | stand-in rail passed twice on fresh copies |
| Next step obvious | 1 | the STOP and `::error` lines say what to set and where |
| Plain words | 1 | step and error lines are plain |
| Feedback and state | 1 | the rail is on every step line (one miss, N1); HELD gives its reason |
| Correct data | ½ | stand-in data checked by the walk; BoldSign rail unrun |
| Error recovery | ½ | `finally` clean-up only; none on SIGTERM/SIGINT (I2) |
| Accessibility and screen sizes | ½ | not in this diff; j_54 runs at 1024 and 1440 with no axe |
| Speed | ½ | stand-in walk fast; BoldSign rail has no call budget against the sandbox's hourly limit (I1) |
| Visual quality | 1 | no visual change |
| Trust and sources | 1 | rail named, Sample values labelled, secrets masked, never printed |
| **Total** | **8/10** | **Pass (8 or more, no 0)** |

Fixes that raise the score, most valuable first: I1 (a call budget and slower polling), I2 (clean-up on a signal), then one green dispatch on main.

## Not tested
* The BoldSign sandbox itself.
* A visible-browser walk of the door page (j_54 opens the door by API, review P1).
* A real screen reader.
* An intended user's unaided walk (D17/D20, the two scores left to the founder).
