# PF-4bp part 4, PR 1: break report (runtime, R1.5 passkeys)

Breaker, 7 Dec 2026, commit a512fa6e641890909ffe35a5852aadecfb26868c (base 8b73ef8e38). Scope: concept r2.1 §3 BR-3
(adding or removing needs a sign-in in the last 5 minutes), BR-4 (passkey MFA follows "a passkey exists"; passkeys added
before the last two-step reset are removed, M3), BR-6 (one audit line, no credential id or email), §5 M2 (refresh through
the Passkey client). No screen changes, so only the API and adapters were attacked.
Where it ran: isolated copy `br4` on :4433 (`PLATFORM_IDENTITY=local`, the local stand-in for sign-in and passkeys), driven
over HTTP with the software authenticator (tests/fixtures/pf4bp-passkey/authenticator.ts). Cognito was attacked in process,
with the recorded fake (tests/fixtures/pf4bp-passkey/fake-cognito-passkey.ts) on a scratch database. No network, live AI
off, US$0. The PR's own checks pass here: check_pf4bp_passkey_manage.ts 35/0, check_pf4bp_passkey_port.ts 51/0.
Scripts (not committed): /tmp/claude-0/s/927386228697/scratchpad/br4.mts (modes main, race, mfa, dup, stepup).

## Findings

**M1 (Major): a passkey added while a two-step reset is in progress survives the reset and signs the lost device in
(M3 broken; reproduced on 4 of 5 runs).**
Steps (local, :4433): staff B signs in (a fresh sign-in, so step-up passes). One loop keeps calling `POST me/passkeys/start`
then `POST me/passkeys`, each time with a new software passkey. This is a thief holding B's lost, signed-in device. While
the loop runs, the Owner calls `POST staff/:B/reset-two-step` (200). After the reset, the thief tries `POST
session/passkey/start` and `POST session/passkey` with each passkey it added. Seen: `round 0: passkey added 23 ms after the
reset row's time signs in after the reset: 200 token? true`. Repeat runs gave 62 ms, 16 ms and 49 ms: 200 with a token
each time. The audit trail shows "signed in (passkey, local stand-in)". The older passkeys were refused and removed, as
designed.
Cause: "stale" means only `addedAt < revokedAt` (passkey-door.ts:192). `revokedAt` is the clock reading taken in
`endSessions` (session/service.ts:82), but the row commits only when the whole reset transaction ends. That transaction
also writes the audit line, writes the outbox and calls the provider's `resetTwoStep`. While it runs, the guard still
accepts the old session. `add` then completes after the reset time (passkey-door.ts:249-252), and nothing checks again
that the session that added the passkey is still live. The boundary is strict, so a passkey added in the same ms as the
reset is also kept.
Cognito (in process, fake): `addStart` runs, a two-step-reset row is written, MFA is set off (as the admin reset does),
then `add` finishes 20 ms later. Seen: `passkeys left after the reset 1 mfa true`. The add's own BR-4 step turned passkey
MFA back on for the thief's passkey. The fake cannot prove how long a real reset transaction stays open. It includes
Cognito admin calls of up to 3 s, so the window there is likely wider than on local.
The person can still see the stranger's passkey in the list and remove it. But BR-4/M3 promises "a lost device's passkey
never comes back" without that step.

**m1 (Minor): a provider failure after the add or remove answers an error although the change was made; MFA is left
wrong until the next list.**
In process, Cognito fake, `failOnce("ListWebAuthnCredentials", "InternalErrorException")`:
* Add: answers `502 SIGN_IN_PROVIDER_ERROR` ("The sign-in service answered in a way we cannot use. Try again."), yet
  Cognito holds the passkey, the "added" audit line is written, and passkey MFA stays off. The next list puts it right
  (`1 mfa true`). Retrying the add on the same device hits the browser's exclude list.
* Remove of the last passkey: answers `502`, yet the passkey is gone at Cognito, the "removed" line is written, and passkey
  MFA is left on with no passkey. The retry answers `404 PASSKEY_NOT_FOUND` and MFA is still on, because the 404 path does
  not run BR-4. It stays on until the next GET list. The fake cannot show what a real pool does at the next password
  sign-in for a person whose passkey MFA is on with no passkey.
Where: passkey-door.ts:224-225 (remove: line, then `settle`) and 251-252 (add). m5's catch covers only the MFA call
(passkey-door.ts:198-199), not the list or remove calls before it.

**m2 (Minor): BR-4's MFA switch can be set from an out-of-date read when two requests overlap.**
`settle` reads the list, then sets MFA without a lock (passkey-door.ts:190-199). Two overlapping requests can end with MFA
on and no passkey, or off with one: for example, a list from a second tab racing the removal of the last passkey, or a
remove racing an add. The local run did not hit it (15 tries of remove k1 and add k2 at once: 0 stuck). On the stand-in,
MFA on with no passkey has no effect. Noted from reading the code; the next list, add or remove puts it right.

## What held
* Another person's passkey, in the same firm or the other (`sample-solo` Owner): `DELETE me/passkeys/<B's id>` → 404
  PASSKEY_NOT_FOUND, our words, B's passkey still listed and still signs in. GET lists only the caller's own.
* No session: GET and DELETE → 401. `PUT me/passkeys/:id` → 404.
* Odd ids: `..%2F..%2Fx`, `%00`, `a%20b`, `ü日本`, 1,401 and 5,000 characters, a trailing `%0A` or `%3D` on a real id, `*`,
  `%25`, `' or 1=1 --` → each 404 PASSKEY_NOT_FOUND. Nothing removed, no line, no 500.
* Own remove → 204, and a second time → 404. The removed passkey then fails at sign-in (401). One line "by-the-person".
* Step-up on remove (BR-3): with a real 310 s wait on :4433, removing an own passkey and removing an unknown id both
  answer 401 STEP_UP_REQUIRED, so the step-up check runs before the id is looked at and the 401 tells nothing about
  the id. The passkey stays, and listing (no step-up) still answers 200.
* A passkey added before the reset, used to sign in → 401 PASSKEY_REFUSED (same words as any refused passkey), no token,
  no cookie. It is removed, with one line "passkey added before a two-step reset". The next try is also refused, and the
  person's list is then empty. Its answer took 253 ms against the 250 ms floor, so the extra clean-up work does not show
  in the timing.
* Five lists at once after a reset with two pre-reset passkeys: all 200 with 0 passkeys, exactly 2 removal lines (no
  duplicates).
* Refresh cookie (M2): sealed under its own purpose, so a client cannot turn an App-client cookie into a Passkey-client
  one. `opened` rejects a `c`/`u` on the stand-in, or a `u` with no `c`. The PR's checks cover the right client, the
  SECRET_HASH, a server without passkeys and a global sign-out. The fake cannot prove which username a real pool hashes
  for a refresh (staging proof).
* Logs and audit: the isolated api.log logs the route pattern (`/me/passkeys/:id`), never the id. No credential id, email
  or token was found in api.log or in the passkey audit lines (database query: 0 rows).
* Firm scope: the reset row is read as the person's firm (`firmScope`); the other firm's Owner sees only their own empty list.

Verdict: Block a512fa6e641890909ffe35a5852aadecfb26868c

## Round 2: 5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741 (only what changed since a512fa6e64)
Fresh isolated `br4` on :4433 (local stand-in) and the Cognito fake in process, stopped after; the PR's manage check with my blocks: 42/0.
* **M1 closed.** Race script (an add loop on a live session during an Owner's reset): 45 rounds, 0 passkeys signed in
  after the reset (round 1: 4 of 5 runs). Caught adds → 401 SESSION_REVOKED. Cognito, a 400 ms add: the reset waits,
  then the add's clean-up removes that passkey.
* **Lock: no deadlock, no wrong refusal.** Junk adds from 5, 30 and 100 parallel requests during a reset and a sign-out
  everywhere: all 18 answered 200 (0.1 to 2.0 s). The person's own sign-in mid-flood: 200 (0.8 s), ending the flooding
  session. No 5xx or "deadlock" in api.log. An add right after a sign-in → 201. **m1 closed** (no 5xx after a done
  change; a 404 remove also sets MFA right). **m2** accepted, with the PR body's reason.
* **r2-m1 (Minor):** a slow Cognito add makes the Owner's reset answer 503 FIRM_BUSY. whileLive holds the person's row
  lock across CompleteWebAuthnRegistration (deadline 3 s); the reset waits at most 1.5 s (FIRM_LOCK_WAIT). Fake, an
  1,800 ms call: `reset 503 FIRM_BUSY after 1576 ms; adds 201`. A retry works, nothing half-done.
* **r2-m2 (Minor, not provable with the fake):** on Cognito "before the reset" compares AWS's CreatedAt with our clock. If
  AWS runs ahead by more than the lock hand-off, or CreatedAt rounds up, a passkey added just before a reset survives it.
  For the staging proof.

Verdict: Approve 5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741
