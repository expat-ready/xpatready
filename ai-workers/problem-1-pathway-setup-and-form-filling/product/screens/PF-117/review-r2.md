# PF-117 part 1 (R1.117, our own staff administration: invites): review round 2

Branch `claude/screens-pf117-invites` at `03124c74f65a1ed9808284525bfb8548af22e394`. Round 1 reviewed `8889dbdf40`. Root
`REVIEW.md` governs: this is round 2, so I read only `git diff 8889dbdf40..03124c74f6` and the code it calls. **Risky PR**
(a migration, staff permissions, a no-session door, and a new declared bypass use).

**1 Important, 1 Nit, 0 Pre-existing**

**Verdict: Block** (round 2 with one open Important; the tech lead decides, REVIEW.md §6.3). The round-1 fixes are sound.
The one new Important comes from the m5 fix (the invite facts trigger) and has a one-line fix.

## What I ran
* `tsx --tsconfig api/tsconfig.json tests/check_pf117_invites.ts`: **36 passed, 0 failed**.
* An isolated copy, `zsh tools/isolated.sh rev2_pf117 4495 start --ttl 60 PLATFORM_SYSTEM_IDENTITY=local`, walked through the
  API as the Sample Platform Owner. I stopped it afterwards (database and files removed). Port 4400 was not used. Cost: US$0.
  * **Invite:** `POST /api/system/staff` (someone@expatready.com) returned 201. The email reached the demo inbox
    (`/api/demo/platform-inbox?address=…`): a PLATFORM_ACCOUNT outbox row with no firm, SENT, carrying the
    `/system/accept-invite#token=…` link.
  * **Link:** `look` returned 200 (`next: password`). `accept {password}` returned 200 (`second-step`), then
    `accept {secondStep:true}` returned 200 (`done`).
  * **Resend, Cancel and reactivation:** Resend returned 200 and added a second email. Cancel returned 200, and the
    cancelled link then gave 410 INVITE_CANCELLED. A Resend after Cancel returned 200. Deactivate returned 200.
    Reactivate returned 200 and sent the "has been reactivated" email. The newest link then returned `done`. The
    status list reads correctly.
  * **Bypass audit lines:** 5 firm-less `platform.bypass` lines for `platform.system.staff-invite-mail`, one for each of
    2 invites, 2 Resends and 1 reactivation.
  * **Refused invite:** an invite to x@gmail.com returned 422 EMAIL_DOMAIN_NOT_APPROVED. It wrote one REFUSED line,
    written outside the bypass (the `catch` in `change()`), and no outbox row.

## Round-1 findings: what was asked and what I found
| Round 1 | Fixed? | Evidence |
|---|---|---|
| **I1 / B1** (every invite, Resend and reactivation was a 500) | **Fixed, root cause** | A declared use, `staff-invite-mail.bypass.ts` (audit `platform`), is limited to `POST /api/system/staff` and `POST /api/system/staff/<id>/(resend-invite\|reactivate)`. `routeOf` (`firm-scope.ts:422`) drops the query string and the trailing slash, so the anchored patterns match the three controller routes (`routes.ts:37,46,53`) and nothing else. Deactivate, cancel, reset-mfa and end-sessions stay off the bypass. Test: `check_pf117_invites.ts` "review I1" runs the app's real `MessagesMail` through the HTTP route and reads the outbox row and the bypass line. In the running app, the email arrives (above). |
| **I2 / M2** (the email was sent before the change committed) | **Fixed, root cause** | `invites.ts` `issue()` writes the outbox row with `sendIn(tx, …)`. `change()` returns `after` and runs it only after the commit (`staff.ts` `await done.after?.()`), outside the bypass scope, as sign-up's `send()` does. The fail test: a trigger fails the ALLOWED line after the email is written; the Resend is 500, and no new email row and no new invite stay. A check's fake mail has no `sendIn`, so it still sends at once. That path is used by tests only. |
| **I3** (the link's door worked where the local stand-in is off) | **Fixed** | `standInOn()` checks `port instanceof SystemLocalIdentity` before any lookup in `look` and `accept`, and returns 404 STAND_IN_OFF. The fail test builds the service with a non-local port. |
| **I4 / m4** (a deactivated Sample staff member could not be reactivated on the demo) | **Reason accepted** | The builder kept the code and raised it as PR Question 3 for the tech lead. On :4495 the refusal is a 422 that names the domain. One `PUT /api/system/platform-settings/staff.approved_email_domains` (adding `expatready.example.com`, version 2) let the reactivation through (200, email in the inbox). The behaviour is the one SA-7-23 asks for. The workaround is one documented step. Part 2 settles it. |
| **M1** (scrypt ran before the token was checked) | **Fixed** | `accept` calls `open()` before `prepare()`. The fail test counts hash calls: 0 for an unknown token. |
| **M3 / N1** (an accept racing a Resend, Cancel or deactivation) | **Fixed** | `accept` takes `plat_system_staff_access` (the lock `change()` takes), then `open(…, tx)` reads the link again under `FOR UPDATE`. The lock order (advisory lock, then the row) is the same as `change()`'s. The fail test holds the lock, and the accept then ends with 410 INVITE_REPLACED. |
| N2 (placeholders in the Checks line) | Fixed | The Checks line is filled in. |
| N3 (Last sign-in empty on Cognito) | Fixed | The file header now names it. |

**Does anything in the three transactions rely on the firm walls, now that they run on the bypass role?**
No. `change()` reads and writes `plat_system_staff*`, `plat_system_staff_invite/credential/country`, the platform
setting and `plat_system_audit`, plus the one `msg_outbox` row with no firm. None of these holds a firm's data, and no
code path reaches a firm table. `touchPlatform` writes its line in the same transaction (fail-closed). No firm is in scope
on `/api/system` routes, so its firm check holds. The REFUSED line in the `catch` runs outside the scope. Nesting: no
code inside the transaction opens another bypass use. `PlatformSettingService.get` is a plain read, and the Resend and
reactivation passed live.

## New findings (all in the diff)

**I1. Important: a second password on an open link is a 500. Bug class: a constraint that contradicts the code path (a regression from the m5 fix).**
`prisma/migrations/20261204123000_shared__pf117_staff_invites/migration.sql:84` refuses any change to `password_set_at`
once it is set. `api/src/platform/system-identity/invites.ts:183` writes `passwordSetAt: now` on every accept that carries a
password, including one where the password is already set. The builder's own n2 answer keeps "the password can be replaced
before the second step", and the PR body says "both in one call also works".
* Repro on :4495, sequential: `accept {password}` returned 200. A second `accept {password}` returned **500**.
  `accept {password, secondStep:true}` also returned **500** (Prisma P2039 from the trigger).
* Repro on :4495, two parallel submits of the password step: one returned 200, the other **500**. In round 1 both
  returned 200 `second-step`. A double click or the back button on part 3's page will hit this.
* Effect: the 500 has no words and writes no REFUSED line. Nothing is saved, so it fails closed. The check misses it
  because no case sends a password twice.

**Fix (root cause), pick one:**
* (a) The trigger lets `password_set_at` move forward while `used_at`, `voided_at` and `cancelled_at` are all null. This
  keeps n2.
* (b) `accept` refuses a password once `passwordSetAt` is set with a 409 in words (for example
  `PASSWORD_ALREADY_SET`, "Your password is set; set your second step"), changes nothing, and the PR answers n2 that way.

Add a pass or fail case either way: a password sent twice, one after the other, is never a 500.

**N1. Nit: the M3 race check does not show that the accept waited on the lock. Bug class: a test that proves less than it says.**
`tests/check_pf117_invites.ts:320`. After 500 ms, `waited` reads "no credential yet". That reading is also true while
scrypt is still running: the accept took 529 ms in total. On a slower machine the held transaction's row update can take
the row lock first, and the test then passes without the advisory lock, so the mutation would not be caught. The 410 at
the end is the real proof today. Fix: read `pg_locks` for a waiting advisory lock before you commit the held transaction.

## Journey test (reviewer role, API only, part 1 has no screen)
Journeys:
1. An Owner invites a person, who opens the link and sets up.
2. An Owner sends the invite again, cancels it, and sends it again.
3. An Owner deactivates someone, reactivates them, and that person sets up again.
4. An Owner tries a domain that is not approved.
5. The invited person submits the password twice.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3 end in `done`, and the emails are in the demo inbox |
| Next step obvious | ½ | `look` and `accept` give `next`; there is no page until part 3 |
| Plain words | 1 | The 422 and 410 refusals are in words and name the field |
| Feedback and state | ½ | Journey 5 is a generic 500 (I1 above) |
| Correct data | 1 | Hash only; outbox row in the transaction; one ALLOWED or REFUSED line plus one bypass line per change |
| Error recovery | ½ | Journey 5 is a 500. A Sample staff reactivation needs one settings change first (I4, accepted) |
| Accessibility and screen sizes | N/A | No screen in part 1 |
| Speed | 1 | Changes answer in about 25 to 35 ms. Accept takes about 0.5 s with scrypt. The email shows as SENT about 2 s after the commit |
| Visual quality | N/A | No screen in part 1 |
| Trust and sources | 1 | Sample labels are kept; SA- ids are cited |

**6.5 of 8 scorable, about 8/10, no 0: pass at the bar.** This is the one journey score for this check. The most useful
fix is I1 above: it raises both "Feedback and state" and "Error recovery". Not tested: a real screen, SES, Cognito, or a
screen reader.

## Questions for the tech lead (carried, not new scope)
* PR Question 3 (I4): add `expatready.example.com` to the demo's approved domains, or wait for part 2.
* Round 1's two open questions still stand: how long the rendered invite email is kept, and the Cognito invite X-row.

Reviewer: Block 03124c74f65a1ed9808284525bfb8548af22e394
