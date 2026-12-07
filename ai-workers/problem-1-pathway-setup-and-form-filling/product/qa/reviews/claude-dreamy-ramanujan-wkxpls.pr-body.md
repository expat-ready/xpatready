Title: runtime: R1.5 — PF-4bp part 4, PR 1 of 2: PasskeyPort list and remove, BR-4 passkey MFA on/off and the reset clean-up, the Cognito refresh cookie through the Passkey client

Shared contract: `ports/contracts/passkey-port.contract.ts` (PasskeyPort gains list, remove, mfa; both adapters run it) and `api/src/platform/identity/session/sign-in.ts` (`KeptSession` gains two optional fields, `client` and `username`; nothing else changes). No migration.

## Explainer
What changed: a signed-in staff member's passkeys can now be listed (`GET /api/platform/me/passkeys`) and one removed (`DELETE /api/platform/me/passkeys/:id`, after a fresh sign-in, as adding needs). Passkey sign-in now works only while the person's passkey MFA is on; it is turned on when a passkey is added and off when the last one is removed. After an Owner or Admin resets someone's two-step sign-in, any passkey added before that reset is deleted the next time the person's list is read or they try that passkey, and that sign-in is refused, so a lost device's passkey never comes back. On Cognito, a passkey sign-in now gets the "stay signed in" cookie too: it refreshes through the Passkey client (with its secret hash), so a reload or a new tab no longer asks the person to sign in again.
Why: R1.5's passkey clause, PF-4bp part 4, PR 1 of 2 (Lead 52's rulings on #5767, 7 Dec; brief L-4bp4). Concept `product/screens/PF-4bp/concept.md` r2.1 §3 BR-3, BR-4, BR-6, §5 (the four `me/passkeys` doors; M2's cookie), §7 (BR-4's tests).
What could break: the passkey sign-in door now lists the person's passkeys and sets passkey MFA at each sign-in (two more Cognito calls); on the stand-in, a passkey whose MFA was never turned on no longer signs in (every add turns it on). Password and code sign-in, and the App client's refresh, are unchanged.

## What and why
PR 1 of 2 (runtime); no `Completes: R1.5` here: R1.5's passkey clause completes with the staging proof after PR 2. PR 2 (a later lane, screens): the Profile list with Remove. Then the staging proof on the real pool (registration and sign-in, the decoy's Cognito shape and refusal timing R4-1/R3-2, the decoy count at 4+ passkeys; the names marked "NOT verified" below).
Duplicate check: searched BACKLOG.md (PF-4bp, PF-4bp part 4), history/BACKLOG-done-*.md, open PRs (none on passkeys; runtime lanes #5791, #5716, #5715, #5694, #5692, #5685, #5684 touch other files), main's code (`grep -r "ListWebAuthnCredentials\|DeleteWebAuthnCredential\|me/passkeys"`: only part 3's add doors), qa/BUGS.md (QA-643 only); none.

## Plan
1. PasskeyPort `list`, `remove`, `mfa` on LocalPasskeys and CognitoPasskeys (ListWebAuthnCredentials paged, DeleteWebAuthnCredential, SetUserMFAPreference WebAuthnMfaSettings, all on the person's own access token); the contract gains three cases (pass and fail each). ✔
2. The door: `GET me/passkeys`, `DELETE me/passkeys/:id` (requireStepUp, 404 PASSKEY_NOT_FOUND, one `platform.staff.passkey_removed` line); BR-4's `settle` (pre-reset passkeys removed with one line each, then MFA on/off; a failed MFA call is logged and the next list sets it, m5) run by list, add, remove and every passkey sign-in; a passkey sign-in with a pre-reset passkey refused (M3). ✔
3. Refresh (M2): the cookie names `c: "passkey"` and the pool username; `CognitoPasskeys.refresh` (REFRESH_TOKEN_AUTH on the Passkey client with SECRET_HASH); refresh.ts picks the client by the cookie. ✔
4. Tests per business rule, mutations, review and break; PR body. ✔ (review pending)

## Done when; stop after 3 tries on any one failing check
Done when: PR 1 is pushed with tests per business rule, the reviewer and the breaker approve the head, and the Approve is staged.
* **PasskeyPort list/remove/mfa (contract, both adapters):** `tests/check_pf4bp_passkey_port.ts` "pass (part 4): the person's passkeys list … a removed one no longer lists or signs in", "fail (part 4): removing an unknown id or another person's passkey is not-found and changes nothing", "pass and fail (part 4, BR-4): passkey MFA on lets a passkey sign in; off, the same passkey does not" (LocalPasskeys and CognitoPasskeys, 10 of 10 cases each).
* **BR-3 (remove needs a fresh step-up):** `tests/check_pf4bp_passkey_manage.ts` "BR-3 fail: removing a passkey with a sign-in older than 5 minutes → 401 STEP_UP_REQUIRED" (local and Cognito, Cognito never asked) and "BR-3 pass: after a fresh sign-in the person removes one passkey (204)".
* **BR-4 (MFA on while a passkey exists, off when none):** "BR-4 pass: adding a passkey turns passkey MFA on", "with one passkey left passkey MFA stays on", "removing the last passkey turns passkey MFA off" (local and Cognito, SetUserMFAPreference on the person's token).
* **BR-4 M3 (reset clean-up):** "after a two-step reset the list removes the passkey added before it, with one line saying so, and passkey MFA is off" (pass), "a passkey added after the reset is kept … the old one does not [sign in]" (pass), "a passkey sign-in with a passkey added before the person's two-step reset is refused in our words, no session, no cookie, one refusal line saying why" (fail), "a sign-out (not a two-step reset) removes no passkey" (fail, Cognito).
* **BR-4 m5 (a failed MFA call):** "the MFA call failing after an add leaves the passkey added (201) and passkey MFA off" (fail) then "the next list turns passkey MFA on" (pass), local and Cognito.
* **BR-6 (lines):** "no passkey line holds a credential id or an email"; one `passkey_removed` line each, `why` by-the-person or before-two-step-reset.
* **M2 (refresh cookie):** "a Cognito passkey sign-in keeps the refresh token for the cookie, naming the Passkey client and the pool username" (pass), "the passkey session's cookie refreshes through the Passkey client (REFRESH_TOKEN_AUTH, SECRET_HASH of the pool username), never the App client" (pass), "a password sign-in's cookie (no client named) still refreshes through the public App client" (pass), "on a server whose passkeys are not set up a passkey cookie is 401 SIGN_IN_AGAIN" (fail), "after the person's global sign-out the Passkey client refuses the refresh token" (fail); the port suite's "SECRET_HASH of the email … is refused" (fail).

Mutation: passkey-door.ts settle ignores the reset (stale = []) -> "BR-4 (M3) pass: after a two-step reset the list removes …" and "BR-4 (M3) fail: a passkey sign-in with a passkey added before …" fail (27/35, exit 1)
Mutation: passkey-door.ts remove without requireStepUp -> "BR-3 fail: removing a passkey with a sign-in older than 5 minutes …" fails (exit 1)
Mutation: passkey-door.ts settle sets MFA always on -> "BR-4 pass: removing the last passkey turns passkey MFA off" fails (30/35, exit 1)
Mutation: refresh.ts passkey cookie refreshed through the App client -> "(M2) pass: the passkey session's cookie refreshes through the Passkey client …" fails (31/35, exit 1)
Mutation: passkey.ts LocalPasskeys.remove removes anyone's passkey by id -> contract "fail (part 4): removing … another person's passkey is not-found" fails (49/51, exit 1)
Mutation: passkey-door.ts stand-in finish without the reset check -> "BR-4 (M3) fail: a passkey sign-in with a passkey added before …" fails (32/35, exit 1)

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects nearly every suite (a shared contract), so per `/next` §4 the touched files' suites ran by their usage lines (`run-suites.sh --only`), exit 0: check_pf4bp_passkey_port 51/51, check_pf4bp_passkey_manage 35/35 (new), check_pf4br_refresh 76/76, check_pf4bs_sign_in 96/96, check_pf1_module_routes 28/28, check_pf12b_doors 33/33, check_pf4bp_passkey_page_browser 42/42 (part 3's row test: register, sign out, sign in with Chrome's virtual authenticator; the evil.example refusal), check_forms_qa53 53/53, check_pf4b_session_reads 57/57, check_pf4bs_callback 34/34, check_pf4br_web_refresh 40/40. check_pf4_identity by its usage line on an isolated copy (:4431): 120/120. The rest runs in the PR's own check.
* `product/tools/typecheck.mjs`: PASS, no new type errors (api 15 known, web 0).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: this PR's row fragment passes (its old `features/platform-staff-read.ts` path, from part 3, now names `api/src/features/…` so it resolves); one FAIL is on main already and not touched here: `api/src/MODULE.cases.md` is 41 lines (last changed by 43d0f6b021, FO-8-f2).
* Walk at 1440: no screen changes in this PR (PR 2 adds the Profile list); part 3's browser suite above walks the passkey journey (add in Profile, sign out, sign in with the passkey) green on this branch.
* Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 ListWebAuthnCredentials, DeleteWebAuthnCredential, SetUserMFAPreference (WebAuthnMfaSettingsType), AdminInitiateAuth REFRESH_TOKEN_AUTH and SECRET_HASH (the installed package's own model text, dist-types/models/models_0.d.ts and commands/*.d.ts, read 8 Dec; Context7 not in this lane)
* On the demo: nothing new to see yet (API only); PR 2 shows the list and Remove in My account › Profile. Try: `GET /api/platform/me/passkeys` with a staff token after adding a passkey in Profile.
* Cost: US$0 (no model call, no AWS call: Cognito answers from the recorded fake). Context share: about 45%.
* Card: `api/src/platform/MODULE.rows/PF-4bp.md` gains its part 4 lines (Entry points, Tests).

## Deviations (said, not silent)
* The `me/passkeys` list and Remove doors are in this PR, not PR 2: BR-4 is "rerun by list and add", and Remove's step-up is a permission rule for the breaker; PR 2 keeps the page (the Profile list and Remove button).
* BR-4 also runs at each passkey sign-in (the concept names list and add): it is what refuses a pre-reset passkey at the door, so the clean-up does not wait for the person to open Profile. Two more Cognito calls per passkey sign-in; a failure listing them fails that sign-in (503/502 in PF-4bs's words), a failed MFA call does not.
* The stand-in now asks for passkey MFA on before a passkey signs in, as Cognito does ("passkey sign-in is available when MFA is required" only when activated); every add turns it on.
* Lead 53's nit on #5767 (give the address's try back after the same-person checks): done; the try is now given back only once the same-person and reset checks pass.
* A Cognito finish answered with a further challenge (passkey MFA off) is now refused in our words instead of 502.
* NOT verified, for the staging proof (the recorded fake follows the concept, not a live pool): which username a refresh's SECRET_HASH takes (this uses the pool username from the sign-in's challenge); which challenge a pool asks after a passkey when passkey MFA is off; ListWebAuthnCredentials' page size and CreatedAt precision.

## Questions
None open. For the staging proof (after PR 2, the founder's deploy): the three NOT verified points above join R4-1, R3-2 and the decoy count at 4+ passkeys.
