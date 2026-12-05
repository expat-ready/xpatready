# PF-117 part 1 (R1.117, our own staff administration: invites): break report

Branch `claude/screens-pf117-invites` at 8889dbdf40 (base 8bfbfcf94d). API only, no screen. Attacked on 4 Dec 2026 in two ways: an isolated copy of the real app (`tools/isolated.sh brk_pf117 4492`, PLATFORM_SYSTEM_IDENTITY=local, stopped and dropped afterwards), and a scratch copy of `tests/check_pf117_invites.ts` (fake mail, fake clock, its own scratch databases, dropped afterwards). Cost US$0.

**Verdict: Block.** The test app injects a fake mail with `useValue`. In the real app the invite mail goes through `MessagesMail.send`, and the bypass wall refuses it on these routes. So every invite, Resend and reactivation returns a 500.

## Findings

### B1 Blocker: in the running app, every invite, Resend and reactivation is a 500
* Repro (isolated copy :4492): sign in as `ops.sample@expatready.example.com` (`POST /api/system/session/local`, `secondStep: true`). Then `POST /api/system/staff` with `{"email":"someone@expatready.com","displayName":"Someone","roles":["platform-support"]}` returns **500**. The demo inbox is empty and one REFUSED audit line has code `ERROR`.
* Cause: `invites.ts:130` calls `this.mail.send({platformAccount: true …})`. `mail.ts:40` runs `asBypass("platform.account.mail", …)`. That use's route list (`firm-scope.ts:148`) only allows `POST /api/public/signup…`, so `firm-scope.ts:286` throws "not allowed on POST /api/system/staff".
* The same 500 comes back for `POST /api/system/staff/:id/reactivate`, once the person's domain is approved. I approved `expatready.example.com` with one settings version, and the person stayed DEACTIVATED. **This breaks something that works on main:** on main, reactivation does not send mail and succeeds.
* Resend fails the same way, through the same `issue()` call.
* Why the check missed it: `check_pf117_invites.ts:82` uses `{ provide: STAFF_INVITE_MAIL, useValue: mail }` (fakeMail), so the bypass wall is never run. The PR body's own demo step ("puts a link in the demo inbox") does not work.

### M1 Major: an unknown token plus a password costs ~0.47 s of scrypt and 128 MiB before the token is checked
* Repro: `POST /api/system/invites/accept {"token":"a"×43,"password":"correct horse battery"}` returns 404 after 0.47 s. The same call without a password takes 0.006 s.
* With 40 such calls in parallel, an unrelated file-reading request (`GET /api/demo/platform-inbox`) took **5.3 s**: scrypt fills the libuv thread pool. These doors have no session and no rate limit.
* Cause: `invites.ts:145` prepares the password before `open()` (`:149`). PF-4pa's door checks the live link first and hashes after (`client-identity/activation.ts:73-78`).

### M2 Major: the email is not sent inside the change's transaction, contrary to the PR body
* `MessagesMail.send` commits its own outbox row and dispatches at once (`mail.ts:4`, `:36-42`). So if the change rolls back after `issue()` (the ALLOWED audit insert at `staff.ts:63`, or the commit), the person still gets a link whose hash was never saved.
* The PR says "queued as the last step of the change's transaction". `mailIn`/`sendIn` (`mail.ts:103`) is the in-transaction path that exists for this. This is a code-reading finding: I could not reproduce it live, because B1 fails first.

### M3 Major: an accept racing a Resend leaves a set-up person with a second live link
* Repro (scratch app): invite `race2@expatready.com`. Then, in parallel, `accept {token, password, secondStep:true}` and `POST /staff/:id/resend-invite`. **Both return 200.**
* The database then holds 1 used invite and 1 open invite. The list reads "Invited" for someone who is set up, and the new link can overwrite the password and clear the second step (`invites.ts:156`).
* Cause: accept takes only a row lock (`invites.ts:173`), not the advisory lock. Resend reads "newest not used" (`staff.ts:128`) before accept commits, its `updateMany` then voids 0 rows, and it inserts a fresh invite.

### Minor
* **m1:** a password equal to the person's email is accepted. Repro: accept with the password set to the invitee's own email address returns 200. PF-4pa refuses this (`activation.ts:76`), and the PR says it uses "PF-4pa's … password rule".
* **m2:** each `look` or `accept` of a used, expired or cancelled token writes one REFUSED audit line, with no session and no limit. Repro: 25 looks of a used token gave 25 lines (`invites.ts:185`). Anyone who once had a link can fill a person's audit trail.
* **m3:** country codes are only checked for shape. `countries: ["ZZ","xx","cA"]` is stored as `["CA","XX","ZZ"]` (201). The schema and comments call them ISO 3166-1 alpha-2 (`staff.ts:36`).
* **m4:** on the demo, the Sample staff's own domain is `expatready.example.com` (`sample-staff.ts:14-15`), but the only approved domain is `expatready.com`. Once a Sample staff member is deactivated, reactivating them is a 422 until an Owner adds the domain. Repro: deactivate `support.sample@…`, then reactivate: 422 EMAIL_DOMAIN_NOT_APPROVED.
* **m5:** the database walls do not stop the app role from reopening a used invite or extending one. Repro, as `xr_app` with no firm set: `update plat_system_staff_invite set used_at = null …` and `set expires_at = sent_at + interval '100 years'` both succeed. That has the same effect as an undelete, which the migration's REVOKE DELETE is meant to prevent (`migration.sql:74`).
* **m6:** "Last sign-in" is read only from audit lines on `/api/system/session/local` (`invites.ts:198`). With Cognito, every person would show no last sign-in.

### Nit
* **n1:** `accept {token}` or `{token, secondStep:false}`, once the password is set, changes nothing but writes an ALLOWED line each time. Repro: 2 calls gave 2 lines (`invites.ts:162`).
* **n2:** while a link is open, whoever holds it can replace the password any number of times before the second step (`invites.ts:156`). This may be intended; it is worth stating.

## What held
* **Domain check** (the request is 422 before any mail is sent; a 500 meant the domain check had passed):
  * Refused: `a@sub.expatready.com`, `a@expatready.co`, `a@xn--expatready-.com`.
  * Refused at the email field: a trailing dot, a quoted local part `"a@gmail.com"@expatready.com`, a double `@`, a Cyrillic `у` look-alike, `%`.
  * Accepted as approved: upper case, spaces around the email, and plus-addressing (lower-cased and trimmed first).
* **Tokens:**
  * Two parallel accepts of one link: exactly one 200, the other 410 INVITE_USED.
  * Expiry: `look` at 72 h − 1 ms is 200, at exactly 72 h it is 410 INVITE_EXPIRED.
  * After deactivation: accept is 410 STAFF_NOT_ACTIVE.
  * Resend and Cancel refuse the old link.
  * No token appears in any audit line or in `plat_system_staff_invite`.
* **Concurrency:**
  * Two parallel invites of `dup@` and ` DUP@ExpatReady.com `: one 201, one 409 STAFF_EXISTS.
  * Three parallel Resends: all 200, and exactly one invite stays open (advisory lock and the `open_once` index).
* **Roles and sessions:**
  * Support: 403 on list and invite. No session: 401.
  * A firm staff session: 403 FIRM_SESSION_REFUSED on list, invite, Resend and Cancel.
* **Malformed input:**
  * List queries (bad status or role, `CAN`, `country[]`, `showDeactivated=1`, unknown key, repeated status) are 422.
  * `look` and `accept` bodies (`[]`, `{}`, a number token, a 300-character token, an extra key, `__proto__`, short, 300-character, lone-surrogate or blank passwords, a string `secondStep`) are 422. Invalid JSON is 400. I saw no 500 apart from B1.
* **Text:** a 64-character local part with a Unicode display name is 201. A 300-character local part is 422.
* **Database:**
  * With a firm set, the three tables read nothing, and a country insert is refused.
  * `xr_app` cannot DELETE or TRUNCATE an invite, and cannot TRUNCATE credentials.
  * A Content publisher invited with no countries is set to CA.

Not counted as findings, because the PR names them as part 2: the stand-in still signs a cancelled or expired invitee in by email alone (both 200), and the link's page `/system/accept-invite` does not exist yet (part 3).
