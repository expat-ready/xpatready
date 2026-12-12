# CP1-PASSWORD review, round 1 (PR #6567, head c99d7decc03dffb53d366a6b7d43a0be1c787b73)

**4 Important, 2 Nit, 0 Pre-existing.** Risky path (client sign-in, a migration, REVIEW.md §5): each Important must be fixed, or
resolved with a one-line reason, before Approve. Reviewed the commit only. The shared checkout had uncommitted edits to
`password.ts` and the tests at 05:39 UTC from another session (breaker notes B1 to B6). They are not part of this review.

Verdict in short (Ship / Ship after fixes / Rework): **Ship after fixes**. The design is sound: the same 202 for every email
(about 401 ms each, measured), only the SHA-256 kept, single use under an advisory lock plus `for update` (the two-at-once test
passes), PF-12 walls (the rules that keep each firm's data apart) on the new table, no secret on any line. What is left is four
gaps in "a reset ends every other session" and in how the link and its limits behave.

## Findings
1. **Important: race, an old-password sign-in outlives the reset or change.** `api/src/platform/client-identity/password.ts:144-157`
   (the reset) and `:180-189` (the change), together with `client-identity/sign-in.ts:76-97`. Sign-in checks the password with scrypt
   (a deliberately slow password check, about 300 ms) before its transaction. Then it issues `at = max(now, last+1, ended+1)`, so
   it lands after the reset's `sessions_ended_at`. A sign-in with the OLD password that starts while a reset is in flight
   therefore gets a live session after the reset. Measured on :4463 (`scratchpad/walk/race.mts`): reset POST, then an old-password
   sign-in 0 to 360 ms later. Result: **10 of 11 tries returned a token that still read `/api/portal/me` 200 after the reset**.
   This breaks the row's rule "a reset or change ends every other session". The tests run the steps one after another, so they
   cannot see it. Fix (root cause): read `platform_client_credential.set_at` (or the hash) in `verify` and check it again inside
   sign-in's transaction, after the account `for update`. If it changed, refuse the sign-in as a wrong password. Add a check that
   runs a reset and an old-password sign-in together and expects no live session.
2. **Important: link lifetime not bound to the account.** `password.ts:212-216` (`liveLink`) checks only `status === "ACTIVE"`
   when the link is used. `staff/service.ts:194` re-invites onto the SAME account row with a new email. So within 30 minutes:
   revoke, re-invite at a new address, the new holder activates. The link mailed to the OLD address then still resets the
   password of the account the new address now owns. A suspend then unsuspend also revives a link, and so do sign-out of all
   devices and a change of password. Fix: a link is dead when `sessions_ended_at` or the credential's `set_at` is at or after its
   `created_at`. Or void the account's live links in suspend, revoke, re-invite, activation and change. Add a test for each,
   with a pass and a fail.
3. **Important: no per-email limit (mail bombing, and a client locked out of reset).** `password.ts:89` limits only email plus
   address, 5 per 15 minutes. `signInAddressOf` changes with the address, so 12 requests from 12 addresses made **12 links and
   12 sends** in a few seconds (measured). Each one voided the one before (`:121`), so anyone can keep a client from ever using
   a link. The comment says "as the sign-in door's", but that door also has `email: 25` and `address: 25` (`identity/session/sign-in.ts:143`).
   Fix: add a per-email limit, and a per-address limit if you want one, with the same 202 when over. Test: N+1 requests from N+1
   addresses send N.
4. **Important: wrong data, the audit line names the client as actor for an anonymous request.** `password.ts:118` and `:123`
   write `password_reset_requested` and `password_reset_not_sent` as `clientActorWord(personId)` with the summary "a client
   asked…". Anyone who knows the email can trigger it. The audit trail cannot be changed afterwards (AUD-1a), so the false
   attribution stays for good. Fix: use a system actor (for example `system:portal-forgot-password`) and wording that does not
   claim the client asked. Update the test at `tests/check_cp1_password.ts:144`.
5. **Nit: stale state.** `web/src/modules/portal/account-page.tsx:51`: `?changed=1` stays in the address, so a reload or
   bookmark shows "Your password was changed…" again (seen on reload). Fix: drop the parameter after the first render, or
   keep the notice in `history.state`.
6. **Nit: claim not evidenced.** The PR body's "Checks and results" (`product/qa/reviews/claude-runtime-cp1-password.pr-body.md`)
   lists only the API check and tsc. The row's Done-when also names the browser check, `check_pf4pa_activation.ts` and walk
   j_62. Add their counts. I measured: browser check 26/26 on 4 of 5 runs, pf4pa 82/82. j_62 could not run here.

## Done-when lines (each with a pass and a fail)
| Line | Result |
|---|---|
| `check_cp1_password.ts` exit 0 | 42/42 (run here, 19 s) |
| `check_cp1_password_browser.ts` exit 0 | 26/26 on 4 of 5 runs. **1 run timed out at line 118** (waiting for `[data-portal-ended]` after the reset), root cause not found. Raised under Questions, not as a finding |
| `check_pf4pa_activation.ts` unchanged | 82/82 |
| walk j_62 unchanged | not run: the walk's psql path is the Mac's (`/opt/homebrew/...`) and fails in this cloud session |
| Mutation | PR body: removing the reset's `sessionsEndedAt` fails the check. Accepted |

## D1-D20 and BIC
D1-D16 and D18-D19: met for the three pages walked (forgot, reset, Password and sign-in): plain words, one main action each,
field errors on their field, axe WCAG 2.2 A/AA clean at 375 and 1440 px (builder's check), no sideways scroll at 1024 px or at
200 % zoom (512 CSS px, my walk), keyboard-only forgot path works, focus goes to the field in error. D17 and D20: simulated only.
BIC-01 to BIC-20 (EXPERIENCE.md §6 is for case-side screens): **N/A**, because this is the client portal.
Concept fit: there is no `screens/CP1-PASSWORD/concept.md` (PR Question 1). Checked against the row and the R1.62 portal frame.
Graph (P-86): `graph.mjs` ran and exited 0. GRAPH.md names none of the new routes yet: listed under Questions, not a finding.

## Journey score (reviewer role): 9 / 10, pass
See `journey-test-reviewer-2026-12-12.md`. Half points on correct data (findings 1 and 2) and on feedback and state (finding 5).

## Questions for the tech lead (left-out work, P-582)
* There is no concept for the two new pages (the builder's Question 1). Is the row enough, or does it need a concept row?
* The browser check flaked once in 5 runs at line 118. If it repeats in the merge queue it needs a QA row with a root cause (LR-151).
* The forgot door pads to 400 ms on the real clock. Under load, a known email's send could pass 400 ms and show up in timing.
  Not seen at idle (401 ms either way). Worth a load measurement later.
* No "your password was changed" notice email (PR "Not built"). That is new scope, not a finding.

**Verdict: Block** until findings 1 to 4 are fixed (in REVIEW.md §4 words: Changes, open Important with clear fixes).

Reviewer: Changes c99d7decc03dffb53d366a6b7d43a0be1c787b73
