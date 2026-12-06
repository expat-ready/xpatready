# Break report: PF-117 part 2 (sign-in domain check, deactivation in one transaction, account managers and handover)

Commit under test: 3e5ac9016a (diff `origin/main..3e5ac9016a`). Paths below are under `prototype/studio/`. PF-117 is "ExpatReady staff access" and PF-12 is "the firm walls" (`GLOSSARY.md`).
- How I tested: I exported the commit with `git archive` into the scratchpad, because the shared checkout had uncommitted "review r1" edits in progress. I used the PR's own harness setup (a Nest app with the real guard, bypass uses and settings service) plus my own probes, with Postgres on :54329. I created the scratch databases `xr_studio_brk117_*` and dropped them all afterwards. The probe script is kept at `/tmp/claude-0/s/339906114568/scratchpad/brk117_AI.ts` (plus `_H`, `_pre`).
- The PR's `tests/check_pf117_deactivate_handover.ts`: 25/25 PASS.

**Verdict: Changes.** I found no cross-firm leak and no break in the one-transaction claim. Three Majors break the "active Owner/Admin account manager" invariant or the deactivation path, and there are four Minors.

## Findings

### M1 Major: a role change leaves a Support member as a firm's account manager, shown as active and receiving the alerts
- Steps:
  1. The Owner sets Admin Two as F1's account manager.
  2. `PUT /api/system/staff/<AdminTwo>/roles {"roles":["platform-support"],"reason":"…"}` returns 200.
- Actual:
  - The row stays.
  - `GET /api/system/firms/F1` shows `accountManager {active:true, note:null}`.
  - `platform_firm_account_manager_inbox(F1)` returns that person's email with `active=true`.
  - `StorageWatch.measure(F1)` sends the storage alert to the Support member: team inbox 0, them 1.
  - No `account_manager_inactive` line appears on the firm's trail and no handover prompt is shown.
- Expected (SA-2-26, and the migration's own words "the database checks it too"): a person who is no longer Owner/Admin counts as inactive. The alert falls back to the team inbox, the firm gets its fallback line, and our staff see "account manager inactive".
- Where:
  - The trigger fires only on `INSERT OR UPDATE OF staff_id` (`migration.sql:51`).
  - The read checks status only (`account-manager.ts` `accountManagerOf`; `migration.sql` inbox `s.status = 'ACTIVE'`).
  - `staff.ts` `changeRoles` does not look at account managers.
- Note: the uncommitted "review r1" edits in the checkout change only the view and the inbox definer. They do not add the fallback trail line or the handover listing on a role change.

### M2 Major: reactivating a former account manager silently gives them their old firms back before they can sign in
- Steps:
  1. The Admin Three account manager of F1 is deactivated. The firm shows "account manager inactive" and its trail says alerts go to the team inbox until reassigned.
  2. `POST /api/system/staff/<AdminThree>/reactivate` returns `status:"Invited"`, with no credential yet.
- Actual:
  - The firm record now shows `active:true, note:null`.
  - The inbox definer returns their email, so the next storage alert goes to someone who has not accepted the invite.
  - No line on F1's trail records the change: the last line is still `platform.firm.account_manager_inactive`.
- Expected (SA-7-30 "until reassigned", SA-7-23 "as a new hire"): the firm stays inactive and alerts go to the team inbox until someone reassigns it, or at least the return is audited.
- Where: `staff.ts` `reactivate` sets `status: "ACTIVE"` (line 233), and "active" is read from `plat_system_staff.status` alone.

### M3 Major (latent: Cognito is not live, R1.5): on a Cognito server, no staff member can be deactivated
- Steps: `CognitoStaffFactors.destroyFactors()` always throws 503 `IDENTITY_ADMIN_NOT_BUILT` (`api/src/platform/system-identity/admin.ts:216-218`), and deactivation calls it inside its transaction (`staff.ts:383`).
- Actual: every deactivation is rolled back. The person stays ACTIVE and their sessions are not ended. On main, deactivation worked on Cognito: the guard refuses a non-ACTIVE person on every call.
- Expected (SA-7-22): offboarding always works. Factor removal can be recorded as pending.
- Note: the uncommitted "review r1 I1" edit in the checkout reverses this. It is not in 3e5ac9016a.

### m1 Minor: account-manager changes do not re-check the caller under the lock, unlike every `staff.ts` change
- Steps:
  1. Hold `pg_advisory_lock(hashtext('plat_system_staff_access'))`.
  2. Send the Owner's deactivation of Admin, then Admin's `PUT /api/system/firms/F2/account-manager`.
  3. Release the lock.
- Actual: the deactivation returns 200, then Admin's set returns 200. The row now has `assigned_by = ourstaff:<deactivated Admin>`, and the audit line is ALLOWED.
- Control: the same race on `POST /staff/:id/end-sessions` gives 401 `SESSION_REVOKED`, because `staff.ts:82-84` re-reads the actor (status, sessions ended, roles).
- Where: `account-manager.ts:77-82` (`change()` takes the lock but never re-reads the actor).

### m2 Minor: `firms: []` says the person manages no firms when they do
- Steps: `POST /staff/<AdminTwo>/handover {"to":Owner2,"firms":[]}` while Admin Two manages F1.
- Actual: 409 `NO_FIRMS`, "This person manages no firms."
- Expected: a 422 on the field ("choose at least one firm"), or treat it as "all".
- Where: `account-manager.ts:126,129`.

### m3 Minor: `NOT_THEIR_FIRM` echoes every id sent back to the caller
- Steps: send `firms` with 500 random UUIDs.
- Actual: 422 with a `detail` of 19,060 characters listing all 500 ids. It is also written into the REFUSED line's error code path.
- Expected: a count, or the first few ids.
- Where: `account-manager.ts:128`.

### m4 Minor: a failed settings read at sign-in is a bare 500 with no REFUSED line
- Steps: remove every `staff.approved_email_domains` version. Only possible with the table's triggers disabled, because it is append-only.
- Actual:
  - The stand-in's door answers 500.
  - The Cognito path's `authenticate` throws a plain Error.
  - Neither writes a REFUSED line for the person: 0 lines.
- Expected: a refusal in words with its REFUSED line, which is what the comment "a settings read that fails is thrown: no sign-in on it" implies for the audit.
- Where: `service.ts` `domainApproved` (lines 73-81), called at lines 110 and 132.
- Rarely reachable, so Minor.

## What held
**Permissions:**
- Support's `PUT …/account-manager` and `POST …/handover` both get 403.
- A bad or missing token gets 401.
- A handover with a sign-in older than 5 minutes gets 401 `STEP_UP_REQUIRED`.
- A firm session on `/api/system/firms/:id` gets 403 (harness).
- A handover to Support, to the person themselves or to a deactivated person gets 422.

**Audit:**
- Each call writes exactly one `plat_system_audit` line: 7 bad calls gave 7 REFUSED lines, a set gave 1 ALLOWED line, and a refused deactivation gave 1 REFUSED line.
- Each firm also gets exactly one `platform.bypass` line and one set/reassign line.

**Input:**
- A malformed firm or staff id, or an unknown one, gets 404.
- An unknown `staffId`, an extra field, or an array body gets 422.
- Upper-case ids are normalised.
- More than 500 firms gets 422.
- Duplicate firms (including the same id in upper case) move once.
- A reason over 500 characters gets 422.

**Races:**
- 5 concurrent sets on one firm are serialised and leave one row.
- A handover to X running at the same time as X's deactivation is serialised: the deactivation then lists the moved firms.
- Two concurrent deactivations both complete.

**One transaction:**
- If the factor delete fails (harness), or the support-session end fails (I revoked EXECUTE), or the firm fallback trail line fails (I added a trigger), the response is 500 and the person stays ACTIVE. The credential is kept, the support session stays open, and one REFUSED line is written.

**Cross-firm:**
- The inbox definer refuses another firm's id inside a firm session.
- A firm session cannot write `platform_firm_account_manager`; its only grant is SELECT.
- A firm session sees only its own row. That row shows our staff id and `assigned_by`, but no email, as stated.

**Domain check:**
- On the Cognito path, these are each refused with 401 `EMAIL_DOMAIN_NOT_APPROVED` and the REFUSED callback:
  - a subdomain (`eu.expatready.com`)
  - a trailing dot (`expatready.com.`)
  - a Cyrillic look-alike `а`
  - the suffix `expatready.com.evil.example`, so the reserved-name exception does not apply there.
- On the stand-in, the email is trimmed and lower-cased before lookup.
- The database refuses a stored mixed-case email (`plat_system_staff_email_shape`).
- The reserved-name exception lets `expatready.com.test` and `…evil.example` through at the stand-in's door. This is as stated: only in `PLATFORM_ENVIRONMENT=local` (`settings.ts:178`), and a staff row on such a domain needs an approved-domain invite or direct SQL. Not a finding.

**Migration:**
- It applies, rolls back (no functions left) and applies again.
- All three functions are SECURITY DEFINER, owned by `xr_wall_reader`, with `search_path = pg_catalog, public, pg_temp`. PUBLIC's EXECUTE is revoked, and EXECUTE is granted only to `xr_data` (the two definers).
- `prisma migrate diff` is clean (harness).

Breaker: Changes 3e5ac9016a

## Round 2: diff `3e5ac9016a..794d4d397a`

How I tested: I exported 794d4d397a with `git archive` into the scratchpad and ran the commit's own harness setup with my probes (`/tmp/claude-0/s/339906114568/scratchpad/brk117_r2.ts`). The scratch databases `xr_studio_brk117r2_*` are dropped.

**Verdict: Approve.** The three Majors are fixed. Two small gaps remain in the same areas as the round 1 fixes, plus one start/deactivation race in the opposite order to the N1 fix. All three are Minor.

### r2-m1 Minor: giving the Owner/Admin role back silently makes them the account manager again
- Steps:
  1. A is F1's account manager. Demote A to Support: 200, A is listed, F1 shows "account manager inactive", the inbox returns `null,false`, and one `account_manager_inactive` line is written.
  2. `PUT /api/system/staff/<A>/roles {"roles":["platform-admin"]}` returns 200.
- Actual: F1 shows `active:true, note:null` and the inbox returns A's email. F1's last trail line still says alerts go to the team inbox "until it is reassigned", but nobody reassigned it.
- Expected: the same as the M2 fix: release the firms, or write a line when the account manager becomes active again.
- Where: `staff.ts` `changeRoles` handles only the loss of the role (`lost = … am(from) && !am(to)`).

### r2-m2 Minor: the caller re-check under the lock looks at status only, not roles
- Steps:
  1. Hold `pg_advisory_lock(hashtext('plat_system_staff_access'))`.
  2. Send the Owner's request demoting Admin C to Support.
  3. Send C's own `PUT /api/system/firms/F2/account-manager`.
  4. Release the lock.
- Actual: the demotion returns 200, then C's set returns 200, although C no longer holds `system/firm:edit`.
- Control: deactivating the caller in the same race now gives 401 `SESSION_REVOKED` with a REFUSED line, so m1 is fixed for status.
- Expected: as `staff.ts:84`, `ROLES_CHANGED` (409).
- Where: `account-manager.ts` `change()` (the new re-check reads `status` and `sessionsEndedAt` only).

### r2-m3 Minor: a support session can still start after its staff member's deactivation has committed
- Steps:
  1. Hold the per-person lock `support-session:<G>`.
  2. Send the Owner's deactivation of G. It blocks inside `plat_support_session_end_for_staff`.
  3. Call `plat_support_session_start(F1, G, …)` as `xr_app`. In real use this would be a start request that passed the guard while G was still ACTIVE.
  4. Release the lock.
- Actual: the deactivation returns 200 with `supportSessionsEnded: 0`. Then the start returns `STARTED`, leaving one open session for a DEACTIVATED person.
- Impact: the guard refuses G on every call, so the session cannot be used. But it shows as open on the firm's side until it expires.
- Expected: the start refuses a person who is not ACTIVE, under the same lock.
- Where: the N1 fix covers only the opposite order. `plat_support_session_start` (AUD-3b) never checks the staff status. That gap was already there; the new end function relies on it.

### What held in round 2
**M1 (role change):**
- Losing the last Owner/Admin role writes the fallback line and the handover list, and the view and inbox show the account manager as inactive.
- Keeping Admin while adding Support writes no line.

**M2 (reactivation):**
- Reactivation deletes the account-manager row, writes one `account_manager_released` line, and the firm record then shows no account manager.
- A firm session still cannot delete from the table (permission denied).

**M3 (Cognito):** `CognitoStaffFactors` returns `{password:false, secondStep:false, pendingPool:true}`, so deactivation goes ahead.

**m2:** `firms: []` now gets 422 on the `firms` field. The words shown are the input layer's "Add at least 1." rather than the custom message.

**m3:** 500 stray ids give a 263-character detail.

**m4:**
- A missing domains setting gives 401 `DOMAINS_UNREADABLE` with one REFUSED line at the stand-in's door, and on the Cognito path the refusal callback receives `DOMAINS_UNREADABLE`.
- A corrupt value (`["EXPATREADY.COM"]`) is also refused as `DOMAINS_UNREADABLE`.

Breaker: Approve 794d4d397a
