# Break report: PF-4bs part 4 (R1.5 staff sign-in on Cognito: the set-password callback, a new set-password link, staging's first Owner)

Commit 0e293dc9a3 on claude/laughing-newton-e7iho8 (base origin/main 44ad507fb). Breaker lane, 4 Dec 2026. There is no screen yet (the web half is a later PR), so the API and the tool were attacked. No AWS, no model calls, US$0.

**Harness.** I copied the set-up of `tests/check_pf4bs_callback.ts` into two scratch scripts. They start a scratch database on 127.0.0.1:54329 (dropped at the end) and a Nest app of the real classes, with Nest's logger switched on so its output could be scanned. Cognito is the recorded fake behind the SDK's `requestHandler`. To model "Cognito applied the change but the answer was lost", one script wraps the fake's `handle`. The repository's own check still passes (26 passed, 0 failed). I changed no repository file other than this report.

## Findings (all Minor; no Blocker, no Major)

**m1 (Minor): a password set at Cognito can leave no audit line, and the person is told the link is used up.** `service.ts:224-227` writes the `platform.staff.password_set` line before `setFirstPassword`, so it is rolled back on any error from that call. That includes the 3-second deadline aborting AdminSetUserPassword after Cognito has already applied it.
Repro: accept an invitation, then post `{code, password}`. The wrapped fake applies AdminSetUserPassword and then never answers.
Result: 503 `SIGN_IN_PROVIDER_UNREACHABLE` after 3.0 s. Cognito says CONFIRMED with that password, and the audit has **0** `password_set` lines. Posting the same code again gives 401 `SIGN_IN_CODE_REFUSED` ("used or has expired"). Signing in with the chosen password works.
Expected: the audit line is kept, or written after the outcome is known, and the retry tells the person to sign in with that password.
The race stays safe: a second post 0.5 s into the hang waited on the advisory lock and got 401.

**m2 (Minor; not confirmed against live Cognito): a password with a leading or trailing space passes our rule, but Cognito's own refusal comes back as 502.** `passwordBreaksRule` (`provider.ts:46`) accepts `"  Leading-Space-Pass1  "`. The AdminSetUserPassword API reference gives Password the pattern `^[\S]+.*[\S]+$` (read from memory, not checked on the build day). Cognito would refuse it with InvalidParameterException, and `provider.ts:324` maps only InvalidPasswordException to 422.
Repro: `fake.failAt("AdminSetUserPassword", InvalidParameterException 400)`, then post that password.
Result: 502 `SIGN_IN_PROVIDER_ERROR` ("provider error") and the code still works. Expected: 422 `PASSWORD_RULE`, or the rule refuses edge spaces. The fake itself accepts the password, so CI cannot catch this.

**m3 (Minor): `tools/first-owner.ts --resend` sends set-password links to people who are not the first Owner, including deactivated people.** The staff branch (`first-owner.ts:72-80`) matches any staff member by email. It checks neither the OWNER role, nor `invited_by = system:first-owner`, nor `status`.
Repro: in a firm where nobody has signed in, give the seeded CASE_MANAGER `second.representative@sample-firm.example.com` a pending Cognito account, then run `--resend --email` with that address.
Result: `{ok, sent: "set-password-link"}` and one email. After setting that person to DEACTIVATED, a second `--resend` mailed a **second** link and wrote another audit line. That link opens (see m5), and setting the password is refused (401).
Expected: refused for anyone except an active Owner who joined through the first-Owner invitation. The header comment says "to the accepted Owner".

**m4 (Minor): refusal words that are wrong.**
(a) `--resend` for a staff member with **no** Cognito account says "this person has already set a password" (`first-owner.ts:75-76`: `state.email === null` falls through to `!state.pending`).
(b) The new-link door for a person whose Cognito account is **disabled** but still FORCE_CHANGE_PASSWORD answers 409 `PASSWORD_ALREADY_SET`, "has already set their password; they sign in with it". This is because `passwordState` folds `enabled` into `pending` (`provider.ts:332`).
Repro (b): accept an invitation, set the fake user's `enabled=false`, then POST `staff/:id/set-password-link` as the Owner.

**m5 (Minor): the code alone keeps answering "set-password" and the email after the link can no longer set anything.** On Cognito, `callback({code})` (`service.ts:199`) only checks that the Cognito user exists and is enabled.
Repro 1: after the password is set, `{code}` gives 200 `{step:"set-password", email}`.
Repro 2: after the person is deactivated in our database, `{code}` still gives 200 with their email. The following `{code,password}` gives 401.
Expected: the page is told the link is used up (401) instead of showing a set-password form that is bound to fail. The answer also exposes the address to whoever holds a forwarded link for its whole 60 minutes.

**m6 (Minor): new links pile up, and none is revoked or slowed.** Twelve POSTs to `staff/:id/set-password-link` in a row gave twelve 200s and twelve emails. The **first** of those links still set the password afterwards. Each sealed code stays valid for 60 minutes and is independent of the others (`provider.ts` handOff). Only the person's FORCE_CHANGE_PASSWORD state makes a link single-use. The firm's daily email cap is the only bound.
Expected (one option): a short wait between links per person, or the concept states that older links stay live.

**m7 (Minor): `--name` with a line break crashes the tool instead of refusing.** `name = a.name?.trim().slice(0,120)` (`first-owner.ts:89`) is inserted as given, so `--name "Bob\n\nURGENT: open https://…"` breaks `platform_invitation_display_name_check`. The PrismaClientKnownRequestError surfaces, the tool exits 1 with "first-owner failed (PrismaClientKnownRequestError)", and nothing is written. Expected: a refusal in words (exit 2), as the invite door does for display names.

## What held

- **Replay and races:** a replayed code gives 401 and the password is unchanged. Five parallel posts of one code gave one set-up and four 401s. Two codes for one person (the accept hand-off's code and a new link's code) raced with a slow AdminSetUserPassword: one 200, one 401, and AdminSetUserPassword was called once.
- **Sealed purposes kept apart:** a sealed sign-in attempt posted as `{code}` or as `{code,password}` gives 401 `SIGN_IN_CODE_REFUSED`. A set-password code posted as a sign-in attempt gives 401 `SIGN_IN_REFUSED`.
- **Bad codes:** a tampered code gives 401. An expired code gives 401 (the repository check). An empty code, a 2,001-character code, or no code gives 401. A number, array, object or null gives 422 `INVALID`. A 1 MB body gives 413. An extra field gives 422.
- **Passwords:** 1,001 characters gives 422 `INVALID` (zod). 257 characters, only spaces, empty, or Cyrillic-only gives 422 `PASSWORD_RULE` before the code is read, and the code stays usable. A Unicode password with ASCII letters and a digit is set and leads to set-up.
- **New-link door (`agent/staff:manage`, the permission to manage staff):** an Admin asking for an Owner's link gets 403 `OWNER_ONLY`. An Owner for an Owner gets 200. An Admin for a case officer gets 200. A case officer gets 403. Another firm's staff id gives 404. A non-UUID id gives 404, and an upper-case UUID works. Someone already CONFIRMED, or the caller themself, gets 409 `PASSWORD_ALREADY_SET`. A deactivated person gets 409 `STAFF_NOT_ACTIVE`. No session gives 401.
- **Address changed at Cognito:** 409 `SIGN_IN_ADDRESS_DIFFERS` and no email to either address. The old code then gives 401 at both peek and set.
- **First Owner:** a first-Owner invitation for {ADMIN}, {OWNER,ADMIN} or {CASE_OFFICER} gives 410 at accept, with no staff row. Three concurrent runs for one mixed-case address give one invitation and two `already_invited`. The seat check refuses the extra Owners. `--firm SAMPLE-FIRM` is refused (`no_firm`). Production refusal, refusal after a sign-in, and refusal at accept are covered by the repository check. By reading the code: on a running server `environmentNow` reads the configuration cached at start, so the production refusal at accept relies on it.
- **Slow or failing Cognito:** a hang in redeem gives 503 `SIGN_IN_PROVIDER_UNREACHABLE` at 3.0 s, and the lock and transaction end. A 500 is retried by the SDK and then succeeds. Throttling gives 503 `SIGN_IN_PROVIDER_BUSY` and the same code works afterwards. A sign-in step refused after the password was set gives 401 `SIGN_IN_REFUSED`, the password is kept, and the audit line is kept.
- **Leaks:** across 63 passwords and codes, none appeared in anything printed (Nest's logger on, the adapter's warn lines) or in any audit line. Error bodies never carry Cognito's text.

Verdict: Approve 0e293dc9a3
