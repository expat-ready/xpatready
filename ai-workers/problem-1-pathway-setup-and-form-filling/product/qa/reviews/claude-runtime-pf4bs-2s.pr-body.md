Title: runtime: PF-4bs-2s (R1.5) — My account reads two-step from the Cognito pool's verified authenticator app

**Identity path (R1.5; P-823: the Lead reads the diff first).** No migration. No shared contract changed (`contracts/` untouched; GET me/account's shape unchanged). Server: `api/src/platform/identity/session/provider.ts` (one line of the Cognito read). Web: the account page's two-step words moved into one pure function (same words). Test fixture: the recorded fake Cognito gains the "verified, not activated" state.

## Explainer
What changed: on staging, My account › Profile said "Two-step sign-in: Not set up yet." for the smoke staff user, who signs in with an authenticator code (Desk 22's staging walk, 10 Dec 12:4x IST). The page already read the pool, not the local stand-in's record (StaffReads.myAccount → CognitoIdentityAdmin.twoStep → AdminGetUserAuthFactors). The cause is in what that read counted: TOTP only when `UserMFASettingList` held `SOFTWARE_TOKEN_MFA`. The AWS SDK's own API reference (`@aws-sdk/client-cognito-identity-provider` 3.1161.0, read 10 Dec 2026; docs.aws.amazon.com cannot be opened from the cloud network):
* `UserMFASettingList`: "The MFA options that are activated for the user." (models_0.d.ts, AdminGetUserAuthFactorsResponse)
* `ConfiguredUserAuthFactors`: "The authentication types that are available to the user with `USER_AUTH` sign-in … `SOFTWARE_TOKEN` can only be used as an MFA factor." (same)
* VerifySoftwareToken (our sign-in's MFA_SETUP step): "Marks the user's software token MFA status as 'verified' if successful." (VerifySoftwareTokenCommand.d.ts)
Our sign-in sets the app up through MFA_SETUP (verified) and never calls a preference call (activated), so a person set up there has `SOFTWARE_TOKEN` among their configured factors and an empty activated list, while the pool (MFA required) still asks them for the code. Now TOTP reads as on when either holds it. The words on the page are unchanged: "On (authenticator app)", "Not set up yet.", "Could not be read from the sign-in provider. Try again later.".
Why: the row: "the account page must read the user's MFA state from the pool (TOTP set)".
What could break: anything reading `twoStep` (Team list, person panel, Licence page, reset) now shows "On" for those users too, which is what the pool enforces. Reset two-step still turns the preference off; whether a live pool then drops `SOFTWARE_TOKEN` from the configured factors is not verified (Questions 1).

## Plan
1. `factors()`: TOTP when activated or verified (done, 3be122cfe2). 2. The fake: `enrolAtSignIn` (verified, not activated) (done). 3. The page's words through `twoStepWords` (done). 4. Test, touched suites, a fresh reviewer on the exact head.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* With the Cognito fake, a user with TOTP set sees "Two-step sign-in: on (authenticator app)": `tests/check_pf4bs_2s_account_two_step.ts` "R1.5 PF-4bs-2s pass: a user who set up the authenticator app at sign-in (the pool lists SOFTWARE_TOKEN; nothing activated) sees \"Two-step sign-in: On (authenticator app)\", read from the pool" (GET me/account's own reader `StaffReads.myAccount`, the recorded fake Cognito, the page's words), and the activated case beside it.
* A user without sees "Not set up yet": the same file, "R1.5 PF-4bs-2s fail: a user without an authenticator app in the pool sees \"Not set up yet.\"" (and the pool not answering reads unknown, never "Not set up yet."). The file's after-a-reset line proves only the fake's model of a reset (review r1 nit 2): not a Done-when line until the staging walk confirms it (Questions 1).
* Then the staging walk shows the right words for the smoke staff user (after the next staging deploy; not a merge gate).

Mutation: read only `UserMFASettingList` (drop `|| …ConfiguredUserAuthFactors?.includes("SOFTWARE_TOKEN")` in provider.ts) → `check_pf4bs_2s_account_two_step.ts` fails its first line ("R1.5 PF-4bs-2s pass: a user who set up the authenticator app at sign-in …" FAIL; 6 passed, 1 failed, exit 1). The row's wording "read the local record" does not apply: on Cognito the read was already the pool's (the local adapter answers only under PLATFORM_IDENTITY=local); its own line stays proven ("the local stand-in still reads its own record").

## Checks and results
* `check_pf4bs_2s_account_two_step.ts`: exit 0, 7/7.
* `check_pf4bc_cognito_admin.ts` (the port's contract on both adapters, reset, sign-out, the fake): exit 0, 58/58.
* `tsc --noEmit` (web): exit 0.
* `check_pf4br_refresh.ts` (the other user of the fake Cognito): exit 0, 76/76.
* `graph.mjs --check`: exit 0 · `count-any.mjs --against origin/main`: no rise · `pr-body-check.py`: exit 0.

Duplicate check: searched BACKLOG.md (PF-4bs-2s row only, line 1932), history/BACKLOG-done-*.md (PF-4bc built the read; no row on verified vs activated), qa/BUGS.md (none), open PRs (none touching provider.ts or account-page.tsx), main's code (`factors()` read UserMFASettingList only); none.
Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 AdminGetUserAuthFactors response, VerifySoftwareToken (the installed package's `dist-types`, the SDK's copy of the API reference; docs.aws.amazon.com unreachable from the cloud network, getaddrinfo ENOTFOUND).
Card: `api/src/platform/MODULE.rows/PF-4bs-2s.md`.

On the demo: :4400 runs the stand-in, whose answer is unchanged (On (authenticator app) unless reset). The change shows on staging: My account › Profile for the smoke staff user.
Cost: US$0 (live AI off, no paid call, no AWS call). Context share: about 45%.

## Review round 1 (a fresh reviewer on 75aa9c53d981f40c15da57fae21660e92b2e39ab): Approve, 0 Important, 2 Nit, 2 Pre-existing
* Nit 1 (stale comment, provider.ts:165-167): fixed, the class comment names `SOFTWARE_TOKEN` among the configured factors.
* Nit 2 (a test line asserts the fake's guess of a reset): the Done when above no longer counts it; kept in the file as the fake's model.
* Pre-existing 3 (reset two-step may not reset a verified app on a live pool: `provider.ts:288-296`, `session/service.ts:298,313`) and 4 (the Licence page keeps its own copy of the two-step words, "On (passkey)" in lower case vs My account's "On (Passkey)": `account/licence-page.tsx:14-15`): rows for the Lead.
* The SDK quotes, the sign-in path (no preference call: `cognito-sign-in.ts:142`, `cognito-passkey.ts:208`), the fake's new state, the mutation (6 passed, 1 failed) and the three suites (7/7, 58/58, 76/76) were checked by the reviewer.

## Questions for the tech lead
1. **Reset two-step on a live pool:** reset sends AdminSetUserMFAPreference SoftwareTokenMfaSettings Enabled false. For a person whose app is only verified, it is not verified on a live pool that this removes `SOFTWARE_TOKEN` (or stops the code being asked). If it does not, this read now shows "On" after a reset, which matches what the pool still asks. Recommended: the desk's staging walk resets a test user once and reads Team › person and Cognito's own answer; a fix row if the pool keeps the app.
2. **Order:** this PR waits for PF-4bp-su (claude/brave-wright-gkyk0j) to merge before asking for its Approve (WIP rule). `Completes: R1.5` is on neither; recommended: on whichever merges last.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJocs9nvFJRgusYRoeu
