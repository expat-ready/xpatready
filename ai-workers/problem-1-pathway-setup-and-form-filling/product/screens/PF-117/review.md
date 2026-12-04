# PF-117 part 1 (R1.117, our own staff administration: invites): review round 1

Branch `claude/screens-pf117-invites` at `8889dbdf40f1854e57c6b69495e82293e737d6f2` (base `8bfbfcf94d`). Reviewer: a fresh
context that did not build it. Root `REVIEW.md` governs. **Risky PR** (schema and migration, staff permissions, a no-session door).

**4 Important, 3 Nit, 1 Pre-existing**

**Verdict: Changes** (in screen-review words, Ship after fixes). The schema, the walls, the rollback and the link's door are sound.
The main path does not work in the running app (I1), and three more Important findings need fixing first (LR-133: risky PR).

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf117_invites.ts`: 27 passed, 0 failed.
* `tests/check_pf4s_system_signin.ts`: 104/104 passed. `tests/check_aud3_access.ts`: 67 passed, 0 failed.
* `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).
* An isolated copy `zsh tools/isolated.sh rev_pf117 4491 start --ttl 60`, restarted with `PLATFORM_SYSTEM_IDENTITY=local` as `start.sh`
  sets it, and stopped afterwards. I walked it through the API (part 1 has no screen). Journey report: `journey-test-reviewer-2026-12-04.md`.

## Findings

**I1. Important: every invite, Resend and reactivation is a 500 in the running app. Bug class: the fake hides the real adapter (a test that proves nothing).**
`api/src/platform/system-identity/invites.ts:130` calls `MessagesMail.send`. For a platform account email that runs
`asBypass("platform.account.mail")` (`messages/send/mail.ts:40`), and that use allows only the sign-up routes
(`api/src/platform/firm-scope.ts:148`). Evidence on :4491, signed in as the Sample Platform Owner:
`POST /api/system/staff {"email":"someone@expatready.com",…}` returned 500. The log shows `BypassRefused at asBypass (firm-scope.ts:286) … StaffInvites.issue (invites.ts:130)`.
Nothing was saved and one REFUSED `ERROR` line was written, so it fails closed. But Done-when line 1 ("sends one link") is not
true in the app, and the PR's "On the demo" paragraph is wrong. The check binds `fakeMail` (`tests/check_pf117_invites.ts:83`;
`check_pf4s_system_signin.ts:118` does the same), so no test reaches the real `MESSAGES_MAIL`.
**Fix:** give these three routes a bypass use for the platform account email: a declared use, or the use's route list.
`firm-scope.ts` is a wall file, so name that in the PR. Add one check that builds the real `MessagesMail` over `Messages` with the
local channel, invites through `POST /api/system/staff`, and reads the `msg_outbox` row (pass). The same check should show a refused
route writes no outbox row (fail).

**I2. Important: the email is committed and dispatched before the change commits. Bug class: a side effect before commit.**
`invites.ts:118-130` with `staff.ts:62-63`. `MailPort.send` (MessagesMail) opens its own transaction: it commits the outbox row,
then awaits `dispatch()`, while the change's transaction is still open and still holds the `plat_system_staff_access` advisory lock.
After that, the ALLOWED audit write (`staff.ts:63`) or the commit can still fail. Prisma's 5 s interactive-transaction limit can
also run out while an SES dispatch is awaited. Then the change rolls back, but the person already has a link whose hash no longer
exists ("not one we know"). After a failed Resend, the person holds a fresh dead link while the old one still works.
The PR body's "queued as the last step of the change's transaction" describes `sendIn`, not what this code calls.
**Fix:** write the outbox row inside the change's transaction (`mailIn` / `MessagesMail.sendIn`, PF-19r) and run `dispatch` after the
commit, as PF-19r's callers do. Add a test where the step after `issue()` throws: no outbox row and no mail.

**I3. Important: the link's door works where the local stand-in is off. Bug class: a stand-in door not gated (a no-session door).**
`routes.ts:70-74` and `invites.ts:135-167`. `@SystemSignIn` is declared as "the sign-in door itself (the local stand-in only)"
(`keys.ts:5`). The guard lets every sign-in route through with no session (`guard.ts:107`), and the existing door refuses off the
stand-in with 404 `STAND_IN_OFF` (`service.ts:93`). `look` and `accept` have no such gate. On a Cognito server, or one with no staff
identity, anyone holding a link writes a stand-in password, sets `usedAt`, and the list then reads **Active** for a person with no
pool account. The header (`invites.ts:14-15`) says those people "set up through the pool", but the email still sends the stand-in link.
**Fix:** refuse `look` and `accept` with the same 404 `STAND_IN_OFF` unless the port is `SystemLocalIdentity`, and add a fail case
with the Cognito port, as `check_pf4s_system_signin.ts` already builds one. Recording the invite on Cognito can stay named, not built (R1.5).

**I4. Important: on the demo, a deactivated Sample staff member can no longer be reactivated. Bug class: Sample data mismatch (a regression).**
The domain check this PR adds at reactivation (`staff.ts:186`) meets Sample staff on `expatready.example.com`
(`system-identity/sample-staff.ts:14-15`), while the Sample approved domain is `expatready.com`.
On :4491: deactivating Support (Sample) gave 200; reactivating gave 422 `EMAIL_DOMAIN_NOT_APPROVED`. On main this worked.
Part 2's sign-in domain check would lock both Sample staff out completely.
**Fix:** align the Sample data in this PR. Either put the Sample staff on the approved Sample domain, or add `expatready.example.com`
to the local Sample default. Add a demo-shaped pass case: reactivate a seeded Sample staff member.

**N1. Nit: `accept` locks the invite row but not the person. Bug class: a race (check, then act).**
`invites.ts:173-178`. A deactivation that commits between `open()` reading `status` and `accept` committing leaves a credential and
a used invite on a deactivated person. Harmless while sign-in reads no password, but part 2's "destroy the methods at deactivation"
depends on it. Fix: `select … from plat_system_staff where id = … for share` inside `open()` when given `tx`.

**N2. Nit: the PR body's Checks line still has the placeholders `SUITES_LINE` and `TYPECHECK_LINE`.**
That is a claim with no evidence (`qa/reviews/claude-screens-pf117-invites.pr-body.md`, "Checks"). Fill them in, or say they were not run.

**N3. Nit: Last sign-in reads only the local stand-in's route (`invites.ts:198`), so on Cognito it is always empty.**
Name that in the header next to R1.5.

**P1. Pre-existing: the Owner floor counts a Platform Owner who was invited but never set up.**
`staff.ts:93` (`lastOwner`) counts anyone with status ACTIVE. Invites now make "invited, link expired" a reachable state, so the
last real Owner can be deactivated while the only "Owner" left has never set up. This is for a later row (part 2 or PF-4s), not here.

## Held (checked and sound)
* **Transaction and audit line:** resend, cancel and reactivate go through PF-4s's `change()`: the lock, the actor checked again,
  one ALLOWED line with `{staffId, before, after}` in the transaction, or one REFUSED line after rollback. The door's refusals write
  one REFUSED line for a known person. An unknown token is a 404 that names nobody.
* **Accept door:** `FOR UPDATE` on the invite row. On :4491 a parallel double submit was serialised (both 200 `second-step`), the
  second use was 410 `INVITE_USED`, password-first was a 422 naming `password`, the scrypt hash used N=2^17, and the call took about 0.5 s.
  The token travels in the URL fragment and the body, never a path.
* **Migration:** additive. FORCE row-level security with the no-firm policy on all three tables, one open invite per person
  (partial unique index), a 64-hex hash check, the named-staff trigger, and `REVOKE DELETE` for `xr_data`. The rollback drops all of
  it and the test applies it again. `prisma migrate diff` is clean. The system guard and the plane wall are unchanged.
* **Statuses:** the Sample reading is coherent. On PR Question 1 I agree to keep it until part 3 shows the founder.
  Question 2 (the stand-in signs in by email until part 2) is acceptable as stated.

## Questions for the tech lead (left out, to name)
* The rendered invite email, with the raw token, sits in the platform file store (as sign-up's verification link does). Is its
  retention on the X-row list?
* Recording the invite on Cognito, and the pool's own invite (R1.5, held: AWS), are named in `invites.ts:14-15`. Is there an X-row for them?

## Screen-review items not applicable to part 1
No screen and no concept file: D1–D20, the BIC table (case-side screens only), keyboard, 1024 px and 200 % zoom, and axe all belong
to part 3. Not checked: a real SES dispatch (US$0), and a real Cognito pool.

Reviewer: Changes 8889dbdf40f1854e57c6b69495e82293e737d6f2
