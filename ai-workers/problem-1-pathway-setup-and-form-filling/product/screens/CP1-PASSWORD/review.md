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

---

# Round 2: diff only (c99d7decc0..92244d3e73195eded476c6abd9ac4ecae59caa23)

**0 Important, 1 Nit, 0 Pre-existing.** Diffs read: c99d7decc0..799134ceff (code), 799134ceff..44da866345 (records; body
glanced), 44da866345..92244d3e73 (breaker R2-1 and R2-N1, body). Builder's answers: PR comment 7645691641.

| Round 1 | Status | Evidence |
|---|---|---|
| 1 Important, race | **Fixed (root cause)** | `sign-in.ts:79` reads `set_at` before scrypt; `:94-95` re-reads it after the account row lock (`for update`) and refuses on a change (the same 401 as a wrong password). Reset and change both lock that row before `setPassword`, so the order holds both ways. Test: `check_cp1_password.ts` (gated credential check, reset lands inside it → 401, no session). My HTTP probe on a fresh copy (:4466, branch code): the old-password sign-in raced against a reset → **401** (the round-1 code gave a live session in 10 of 11 tries) |
| 2 Important, link lifetime | **Fixed** | `password.ts` `liveLink`: dead if `sessions_ended_at` or the credential's `set_at` is at or after `created_at`; `created_at` is bumped past both, so a new link is live. Revoke, suspend, sign-out of all devices and change all write `sessions_ended_at`; activation writes `set_at`. Tests for B1, B2 (change and sign-out) and B3; the mutation (rule removed) fails 3. R2-N1 (`service.ts` signOut never moves the ending time back) closes the last gap |
| 3 Important, per-email limit | **Fixed** | `FORGOT_EMAIL_LIMIT` 5 per firm+email, taken only after the firm resolves (R2-1), so another firm's key cannot use up a client's tries. Test: 7 addresses → 5 emails. Earlier links stay live until one is used (B5), so a flood still delivers usable links instead of killing them. The same 202 and the pad are kept |
| 4 Important, audit actor | **Fixed** | `FORGOT_ACTOR = system:portal-forgot-password` on the requested and not-sent lines, with neutral wording; test asserts `SYSTEM system:portal-forgot-password` |
| 5 Nit, notice on reload | Fixed | one-time module flag in `account-page.tsx`; the browser check asserts no notice after a reload |
| 6 Nit, PR body | Fixed | body lists browser 27/27, pf4pa 82/82, j_62 21/21 and the other suites |

New in the diff, checked: `for update of a` with the credential `left join` (legal: only the account row is locked; the
credential is read, and writers take the account lock first); `created_at` up to 1 ms ahead of the clock (expiry counts
from it; the `expires_at > created_at` check holds); change refuses the same password (N1).

7. **Nit: missing audit line.** `sign-in.ts:107`: a sign-in refused because the password changed during the check writes
   no `platform.client.sign_in_refused` line, unlike a wrong password (`:82`). Fix: write it inside the transaction with
   `{ why: "password changed during the check" }`.

Re-run here: `check_cp1_password.ts` 50/50 at 799134ceff (51/51 claimed at 92244d3; that diff adds one test, read, not run);
`check_cp1_password_browser.ts` 27/27 on my own copy (rv2 :4466, stopped afterwards). The journey score stays 9/10. The
correct-data half point is now met, so it would read 9.5; the score is not re-scored in round 2.

**Verdict: Approve** (risky path: every round-1 Important is fixed, REVIEW.md §5).

Reviewer: Approve 92244d3e73195eded476c6abd9ac4ecae59caa23

# Re-review 93c2d8f986 (diff only)

**0 Important, 0 Nit, 0 Pre-existing.** Read only `git diff 91d3d6142a..93c2d8f986` (91d3d61 is the records commit on
top of the approved 92244d3e73; no app code between them): `tools/safety/route-sweep.ts:75-78` (three ALLOW lines and a
comment) and one line in `product/qa/reviews/claude-runtime-cp1-password.pr-body.md:34`.

Rounds (REVIEW.md §6): this is a push after Approve with two rounds used, so it counts as round 3; the tech lead's
`Lead allows round 3:` line (or a `Fresh reviewer:` line) belongs on the PR. I did not see one; the caller asked for
this round, and the tech lead records the line.

Each reason checked against `api/src/platform/client-identity/password.ts`:

| ALLOW line | True? | Evidence |
|---|---|---|
| `POST /api/portal/password/forgot` | Yes | `:255` `@PortalSignIn` (no session); `:89-108` the same 202 and `FORGOT_SENT` for every input that parses, padded to `FORGOT_MIN_MS`; rate-limited per email+address (`forgotTries`, `:97`) and per firm+email (`forgotEmailTries`, `:103`), 5 each (`:52`); the account is looked up with `status: "ACTIVE"` (`:115`) and re-checked under the lock, also a live person (`:122`) |
| `POST /api/portal/password/reset/:firmKey/:token` | Yes | `:261` `@PortalSignIn`; looked up by `tokenHash` (`:229`); `RESET_MINUTES = 30`, marked Sample (`:48-49`); `usedAt` set on use, other open links voided (`:170-171`); dead if `sessionsEndedAt` or the credential's `setAt` is at or after the link's birth (`:236`) |
| `POST /api/portal/password/change` | Yes | `:264` `@PortalClient` on the handler; `changeTries` 5 per account (`:52`, `:185`) in the 15-minute window (`TOO_MANY`); current password verified before any write (`:187-190`) |

Sweep run here (studio folder, head 93c2d8f986): `tsx tools/safety/route-sweep.ts --self-test` all 8 pass, exit 0;
`tsx tools/safety/route-sweep.ts` exit 0 ("605 writes; 550 guarded ... 55 open (31 on the reviewed list, 24 held
unreviewed by the P7 baseline)"). The P7 BASELINE was not touched (RS8 holds), which is right: a new open write goes to
ALLOW with a reason, not to the baseline.

Scope note (question 3, not a finding): ALLOW-listing a `@PortalClient` route is acceptable for this PR, the same
treatment the portal's `session/end` gets today. Its cost: because the sweep cannot see portal marks, the `change` line
can never go stale (RS6), so removing `@PortalClient` later would pass this sweep silently. Backstops exist: the
dynamic route walk (`.github/workflows/safety.yml`, `route-walk.ts`, calls every route signed out) and the CP1-PASSWORD
tests. Teaching the sweep `@PortalSignIn`/`@PortalClient` from `client-identity/keys.ts` (as it already reads the staff
marks) would retire these lines and four P7 baseline lines; that is a pipeline row for the tech lead, not this PR.
Note also that `tools/safety/**` is a pipeline path; if the merge rules treat it as founder-merged, that applies here.

Earlier findings 1-7: unchanged by this diff (1-6 fixed in round 2; 7 a Nit left open). Journey score not re-scored
(9/10 stands).

**Verdict: Approve** (risky path; no Important open).

Reviewer: Approve 93c2d8f98639cfa7416f4860e771e447b250c086

# Fresh reviewer, whole head 8fdc2aa9ab

**0 Important, 2 Nit, 0 Pre-existing.** REVIEW.md §6 fresh reviewer: no earlier round on this PR; I read the whole
`git diff origin/main...8fdc2aa9ab` (27 files) and formed this view before reading the rounds above and `break-report.md`.

Run here at 8fdc2aa9ab: `check_cp1_password.ts` **54/54**, exit 0; `check_pf4pa_activation.ts` **82/82** (unchanged);
`check_cp1_password_browser.ts` **27/27** with `JOURNEY_STRICT=1` on my own isolated copy (cp1fr, :4467, never :4400;
stopped afterwards). Walk j_62 not re-run by me (the PR body lists 21/21).

What I checked and found holding (identity and permissions):
* **Enumeration** (`password.ts:90-109`): every parsed input gets the same 202 and words, padded to `FORGOT_MIN_MS`; the
  per-firm+email limit (`:103`) counts whether or not an account exists, so the limit is not an oracle either; dispatch
  runs after the pad. The empty-email 422 is input-only.
* **Token**: 32 random bytes, only SHA-256 stored (unique index, hex CHECK); format checked before any query (`:218`);
  firm-first lookup under `withFirm`/`enterFirm` plus forced row security, so another firm's key finds nothing (PF-12,
  firm wall). The web page sets no-referrer, masks the token in the error reference (`front-door/root.ts:22`) and replaces
  the address on success.
* **Races**: reset, change and forgot take the same per-person advisory lock, then the account row `for update`; reset
  re-runs `liveLink` inside the transaction (`:162-167`), so two uses give one 200 (tested), and change-vs-reset in either
  order gives 401 or 404, never both. Sign-in re-reads `set_at` under the account lock (`sign-in.ts:94-98`), so a session
  never outlives a reset that landed during scrypt. Sign-out of all devices never moves the ending time back
  (`service.ts:123`). No lock-order cycle (only reset and change lock reset rows, both after the advisory lock).
* **Every other session ends**: reset sets `sessions_ended_at` at or after the newest sign-in (`:170`); change ends all
  and issues this device a token 1 ms after the ending (`:204-214`), which the guard's `auth_time*1000 <= ended` rule
  lets through (auth_time is a float, `local.ts:25`). A link dies with any later ending or password set (`:239`).
* **Audit**: one line per outcome, no password, token or email (detail carries ids only; the email body sits in the
  sealed outbox file, PF-19e, as invitations do). The forgot line's actor is `system:portal-forgot-password`.
* Migration additive, walled, with a tested one-transaction rollback; route-sweep ALLOW reasons match the code.

Findings:

1. **Nit, record accuracy (migration and schema comment contradict the code).**
   `prisma/migrations/20261212150000_platform-client-identity__cp1_password_reset/migration.sql:5` ("voided by a newer
   request or a use") and `prisma/schema/platform-client-identity.prisma:80-81` ("a newer request and a used link void
   the account's other live ones"). Since breaker B5 a newer request leaves earlier links live (`password.ts:135-137`).
   Fix: "voided when another link of the account is used, or by a change of password".
2. **Nit, enumeration on error (the same-answer rule holds only when nothing throws).** `password.ts:103`: a throw from
   `sendLink` (MessagePort's `normaliseAddress`/`MessageRefused`, the outbox file store, a DB error) reaches the client as
   a 500 without the pad, only for an existing account; an unknown one still gets the 202. Not attacker-controllable
   today, so a Nit. Fix: catch around `withFirm(... sendLink)`, log the error class (no email), and fall through to the
   padded 202; a test with a throwing MessagePort double.

Earlier findings 1-7 above: not repeated; 7 (missing sign-in refusal line) is fixed at this head (`sign-in.ts:94-97`,
tested).

**Journey score (reviewer, the one score for this check): 9/10.** Evidence: the browser walk above (forgot with unknown
and known email showing the same sentence, reset, dead link for used / expired / other firm, change with wrong and right
current password, sign out of all devices; axe WCAG 2.2 A/AA at 375 and 1440 px, no sideways scroll, no page error) plus
the API suite's data checks. Task completed 1, next step obvious 1, plain words 1, feedback and state 1, correct data 1,
error recovery 1, accessibility and screen sizes 1, speed 1, visual quality ½ (screens seen through the scripted walk and
its screenshots, not a headed walk by me), trust and sources ½ (the 30-minute life is a Sample value shown to the client
as fact; acceptable while R1.3 marks it Sample). Pass (8 or more, no 0). Not tested: a real screen reader; an intended
user's unaided walk (D17/D20 stay with the founder). No separate journey report written: the caller asked for this
section only; `journey-test-reviewer-2026-12-12.md` already holds the walked journeys.

**Verdict: Approve** (risky path: schema migration and identity; no Important open).

Fresh reviewer: Approve 8fdc2aa9ab485daf4b48e5ef9a075328c8cf8564
