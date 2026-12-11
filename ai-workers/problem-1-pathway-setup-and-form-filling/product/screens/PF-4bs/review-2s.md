# Review round 1: PF-4bs-2s (R1.5, staff sign-in on the Cognito pool), identity path

Head reviewed: `75aa9c53d981f40c15da57fae21660e92b2e39ab` (branch claude/runtime-pf4bs-2s), diff `origin/main...HEAD`, 7 files.
Reviewer: a fresh context that did not build it. It follows root `REVIEW.md`. The PR is risky because it touches the sign-in read (§5).

**Summary: 0 Important, 2 Nit, 2 Pre-existing.** Fix class: **root cause**. The adapter's read (`factors()`) counted only *activated*
MFA, while our sign-in leaves the app *verified*. The fix is in the adapter, so every reader of `twoStep` gets it.
Journey score (reviewer, the one score for this check): **8.5 / 10, pass**, with limits (see "Journey test").

## Evidence checked
* **SDK quotes, checked word for word** in the installed `@aws-sdk/client-cognito-identity-provider` 3.1161.0 `dist-types`:
  * `AdminGetUserAuthFactorsResponse.UserMFASettingList`: "The MFA options that are activated for the user" (models_0.d.ts:1297).
  * `ConfiguredUserAuthFactors`: "`SOFTWARE_TOKEN` can only be used as an MFA factor" (models_0.d.ts:1304-1308).
  * VerifySoftwareToken: "Marks the user's software token MFA status as "verified" if successful" (VerifySoftwareTokenCommand.d.ts:28-29).
  * AdminGetUser's `UserMFASettingList` has the same "activated" wording (models_0.d.ts:1252).
* **Our sign-in never activates the app**, as claimed. `cognito-sign-in.ts:142` runs VerifySoftwareToken in MFA_SETUP, and no
  staff path calls a TOTP preference call (the only `SetUserMFAPreference` is passkey MFA, `cognito-passkey.ts:208`). The
  reasoning holds. The empty activated list on staging is inferred, not captured; the fake says so, and the staging walk
  is the last Done-when line.
* **Other callers of `twoStep`:**
  * Team list (`team-page.tsx:64`), person panel (`person-panel.tsx:78`), licence page (`licence-page.tsx:15`): they now show On / "On (authenticator app)"
    for verified-only users. The pool asks these users for a code, so this is correct and nothing is made worse.
  * Reset two-step (`provider.ts:288-296`): the PASSKEY branch now also turns passkey MFA off for a verified-only user who has a passkey.
    That is the same as for an activated user, so it is consistent.
* **The fake's `totpActivated: false`** (fake-cognito.ts:162-188) matches the quoted docs:
  * `SOFTWARE_TOKEN` is listed among the configured factors.
  * `UserMFASettingList` and `PreferredMfaSetting` are left out of both AdminGetUser and AdminGetUserAuthFactors.
  * When the flag is not set, the fake behaves as before.
* **Words move** (`account-page.tsx:135`, `two-step-words.ts`): the three outputs are the same as before. `plain` is the same as `words`, METHOD is the same as
  TWO_STEP, and the null and not-set-up branches are unchanged. The only change is the added `data-two-step-state` span. `tsc --noEmit` (web) exits 0.
* **Tests (run here):**
  * `check_pf4bs_2s_account_two_step.ts`: 7/7.
  * `check_pf4bc_cognito_admin.ts`: 58/58.
  * `check_pf4br_refresh.ts`: 76/76.
* **Mutation (run here):** dropping `|| …ConfiguredUserAuthFactors?.includes("SOFTWARE_TOKEN")` makes the first pass line FAIL
  ("6 passed, 1 failed", exit 1). The change was undone afterwards and the tree is clean.
* **Done when 1 and 2 are proved:**
  * The test goes through GET me/account's own reader, `StaffReads.myAccount` (`staff-read/service.ts:90-92`).
  * Its stub `findFirst` honours the firm filter that `firmScope` builds.
  * It asserts the pool id on the last AdminGetUserAuthFactors call, so the answer is read from the pool.
  * It asserts the page's own words through `twoStepWords`.
  * "Pool not answering" gives unknown (null), never "Not set up yet."
* **Done when 3** (the staging walk) is after deploy and is not a merge gate, as stated.

## Findings
1. **Nit (stale comment).** `api/src/platform/identity/session/provider.ts:165-167`: the class doc still says "twoStep: … TOTP when
   `SOFTWARE_TOKEN_MFA` is on". Fix: add "or `SOFTWARE_TOKEN` among the configured factors (verified at MFA_SETUP)".
2. **Nit (test asserts the fake's guess).** `tests/check_pf4bs_2s_account_two_step.ts:61` (the "after a two-step reset … reads
   'Not set up yet.'" line) only proves the fake. `fake-cognito.ts:82` sets `totp = false` on a preference-off, which drops
   `SOFTWARE_TOKEN`. The SDK's AdminSetUserMFAPreference says only that it "Sets the user's … MFA preference, including which
   MFA options are activated" (AdminSetUserMFAPreferenceCommand.d.ts:27-28); nothing there removes a verified token. The
   line's name says "unverified on a live pool", so the PR is honest about it. Fix: keep the line, and remove "(also after a
   reset …)" from the Done-when sentence until the staging walk in Question 1 confirms it.
3. **Pre-existing (fix not proven on a live pool).** `provider.ts:288-296` with `session/service.ts:298,313`: reset two-step sends
   only the preference-off call, then reports `twoStep: {method: null}` and audits "RESET". If a live pool (MFA required) keeps
   the verified token, the next sign-in asks for the old app's code, not a new set-up, so the reset does not do what
   the class doc says ("the next sign-in asks them to set it up again"). This PR did not cause it. After this PR the Team list
   will show "On" after such a reset, which is the truthful answer. This is the PR's own Question 1; recommend a fix row once
   the staging walk shows it.
4. **Pre-existing (the words are written twice).** `web/src/modules/platform/account/licence-page.tsx:14-15` has its own two-step
   words: "On (passkey)" in lower case where My account says "On (Passkey)", and a longer not-set-up sentence. The new
   `twoStepWords` is described as "one pure function so a check reads the same words", but the licence page does not use it. Log a row to have the licence page
   use `twoStepWords` (or to set out on purpose that its words differ).

## Journey test (reviewer; `journey-test-reviewer-2026-12-10.md`)
Browser walk not possible here:
* The changed path runs only against a Cognito pool, and :4400 and every isolated copy run the local stand-in, whose answer did not change.
* An isolated copy on the runtime port 4435 did not start in this worktree: `ERR_MODULE_NOT_FOUND 'ajv'` from `prototype/p2/reconvert.ts`, an
  environment gap. The copy was stopped and its database dropped.

The journeys were run instead at the GET me/account reader, on the recorded fake pool:
* set up at sign-in → "On (authenticator app)";
* activated → same;
* none → "Not set up yet.";
* app and passkey → "On (Passkey)";
* pool busy → "Could not be read …".

Score: 8.5 / 10. Browser-only criteria (next step, accessibility and sizes, visual quality) are at ½, not walked.

## Questions for the tech lead (left-out work, P-582)
* The row's mutation ("read the local record → the first case fails") was reworded, because on Cognito the read was already the pool's.
  I agree with the PR's reasoning; please accept the reworded mutation.
* Findings 3 and 4 need rows.
* Staging walk: read the smoke staff user's line, and reset a test user once (PR Question 1).

**Verdict: Approve** (no open Important; risky path, none to resolve).

Reviewer: Approve 75aa9c53d981f40c15da57fae21660e92b2e39ab
