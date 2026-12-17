Title: runtime: SOCIAL-SIGN-IN part b — invited staff sign in with Google (Microsoft per firm) through Cognito's built-in federation, our code kept (API, off until set up)

## Explainer
Staff the firm already invited can sign in with Google beside email and password. Google proves who they are through the staff pool's own federation (Cognito's managed login and `/oauth2` endpoints); we still ask for a 6-digit code from their authenticator app, then sign them in. Nobody joins a firm through Google: an address the firm did not invite is refused in the firm's words, and the account Cognito made for the attempt is deleted at once. Off on every server until part a's settings exist and the firm turns it on. Design: `product/screens/social-sign-in/concept.md` (#7580); cloud part: #7585.

## What and why
* **`identity/session/social.ts`**: `SocialPort` and `CognitoSocial`, built-ins only (the founder, 15:4x IST: "Write no custom OIDC code and add no new library"): `/oauth2/authorize` with `identity_provider` (Cognito's page skipped), PKCE S256, `state`, `nonce`, scopes `openid email profile`; `/oauth2/token` by `fetch` with the Social client's secret in HTTP Basic (never in the body); the ID token checked by `aws-jwt-verify` (`tokenUse: "id"`, the Social client); `AdminGetUser`, `AdminLinkProviderForUser` (`Cognito_Subject` = the provider's subject), `AdminDeleteUser` refused for any user but a provider's own `<Provider>_<subject>` (IAM cannot narrow that grant). No new package; Amplify is not in the web, and its browser flow keeps tokens in browser storage.
* **`identity/session/social-door.ts`**: start → callback → code step → one silent round → session. The door sends the browser back to the web's `/sign-in/social` page (part c) with only a step name or a refusal code; `GET session/social/providers` says which buttons the page shows.
  * **Code first, session after.** Cognito offers federated users no second factor (AWS, `user-pool-settings-mfa.html`: "In the case of federated users, Amazon Cognito delegates all authentication processes to the IdP and doesn't offer them additional authentication factors"). So the first round only reaches our code step; the code passed, the door seals "code passed for this person and provider subject" (2 minutes) into a fresh start, and that second round (Google's own session, usually no page) issues the session through `signedInAtDoor`. A Social token that skipped our code is refused on its first call (`doorlessRefused`, tested).
  * **Linking rule** (concept §3.3): an unlinked sign-in's new pool user is deleted at once, always; it is linked, after the code, only with the provider's `email_verified`, an invited, active person whose invitation is accepted, the firm's setting and domain (always for Microsoft), and no other subject of that provider already linked. After it the provider's subject is the key; the email is never read again (Microsoft's changed email still signs in; a new subject with the old email is refused, tested).
  * **Tokens** never in an address or a body: the callback keeps Cognito's answer on the server, and the session leaves only as the HttpOnly refresh cookie, which the page turns into an access token (`POST session/refresh`). The start cookie is HttpOnly, Secure, SameSite=Lax, on `/api/platform/session/social` only, 15 minutes, one use.
  * **Code**: RFC 6238 (`sign-in.ts totp`), each person's secret derived from `PLATFORM_SOCIAL_CODE_KEY` (part a) and the staff id: no table, no migration. One authenticator entry "ExpatReady (Google sign-in)" added once. Replay refused; 5 wrong codes per attempt, 10 per person in 15 minutes (the password door's Sample limits).
* **Per-firm setting** `platform.sign_in_providers` `{google, microsoft, domain}`, off by default, `GET|PUT /api/platform/settings/sign-in-providers` (agent/staff:manage; PUT needs a sign-in in the last 5 minutes; Microsoft needs the domain). Typed settings registry: no migration.
* **Settings** (`config/settings.ts`): five optional settings from part a; the Social client is refused if it equals the App or Passkey client; its secret's placeholder reads as unset (as the Passkey secret's).
* **Guard** (`cognito.ts`): also accepts the Social client's access tokens. **Refresh** (`refresh.ts`): a cookie may name `c: "social"` and refreshes at the Social client's token endpoint.
* **Audit**: `platform.staff.social_sign_in` (`method: google|microsoft`), `platform.staff.sign_in_linked`, `platform.staff.sign_in_refused` (`why` = not_invited, not_verified, not_active, firm_locked, firm_closed, provider_off, other_account, wrong_code; `method`); the platform's own `platform.staff.sign_in` line still comes from `signedInAtDoor`. Never an email, token or subject.

## Deviations from the design (named, for the Lead)
1. **`start` takes no `firm`**: the page does not know the firm before the person is known; the firm's setting is checked at the callback and again at the code step (stricter, same words).
2. **Setting shape**: `microsoft` is a yes/no, not `{tenantId}`: the stack builds one Microsoft provider whose issuer fixes the tenant (part a), so the firm's switch plus its domain is the check. A second tenant means a second provider in cdk.
3. **The method is on our own line** (`platform.staff.social_sign_in`), beside the existing `platform.staff.sign_in` (whose `via` stays "cognito"), so no existing line changes shape.
4. **tid + sub, not tid + oid** (concept §3.4, question 3 of #7580): unchanged here.

## Checks and results
* `tests/check_social_sign_in.ts`: **57 / 57 pass** (fake Cognito social side; real RS256 access tokens checked by `CognitoIdentity`; scratch Postgres 18). Every refusal state passes and fails: not invited, invitation not accepted, email not verified, deactivated (at the callback, and between callback and code), firm locked, provider off, another domain, Microsoft off, Microsoft email changed (same subject signs in; new subject refused), state, nonce, cancel, two cookies, wrong code, replayed code, the attempt used twice; the link only after the code; the code kept (a Social token that skipped it is refused); the setting (read, refused without domain, off takes effect, step-up, 403 for a case officer); the adapter (PKCE S256, scopes, Basic auth, delete guard, `Cognito_Subject`); nothing printed or redirected carries a token, verifier or email.
* **Blind check**: removing the email_verified, nonce and other-account checks fails 3 named tests (52 / 55 at the time), restored.
* Neighbouring suites (this branch, same scratch Postgres): `check_pf4bs_sign_in` 107 / 107; `check_pf4bp_passkey_manage` 42 / 42; `check_qa1078_passkey_refresh` 2 / 2; `check_pf4b_session_reads` 55 / 55 (its controller count now six: edited); `check_pf4_identity` 112 / 113 (the one failure is part B, which needs the isolated copy on :4541 running: not started in this container); `check_pf24_secrets` 76 pass, then the two server-spawn steps fail on `spawnSync zsh ENOENT` (no zsh in this container; **the same two fail on `main` here**); its generated settings now include the five social settings.
* `npm run typecheck`: no new error in the changed files (the 8 others listed are `ajv` and `@anthropic-ai/sdk` not installed in this container, in `p2/` and `contracts/`, untouched).
* Run: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_social_sign_in.ts`

## Founder question (open; never blocking; no answer → the code stays)
**Our code after social sign-in:** keep it for everyone (built, recommended: one extra entry in the app, once), or skip it only for Microsoft work accounts whose `amr` says `mfa`. The skip needs `amr` mapped into a new pool attribute (a schema change on a retained pool), so it is not a built-in today.

## For the Lead (identity/session is a gate path: a fresh reviewer and a Lead read)
* Known limits: (1) a two-step reset does not change the social code secret yet (it is derived from the staff id): follow-up row "SOCIAL-SIGN-IN reset", suggested fix a reset counter in the derivation; (2) replay and wrong-code counts are per task (as the password door's); (3) Cognito's attribute mapping may write a changed Google email onto the linked pool user's `email` at each sign-in: the username (the original email) and our tables are unchanged, but the reviewer should weigh turning the email mapping off after the first link; (4) `AdminGetUser`'s `identities` attribute on a linked user is how "another subject already linked" is read: Unconfirmed on a real pool until the staging round trip.
* No migration, no new permission key (the setting uses `agent/staff:manage`), no new package.

## Cost
US$0: no model call; Cognito pricing (concept §8): Google sign-in inside the 10,000-MAU free tier; Microsoft (OIDC) 50 MAU free, then US$0.015 per MAU, off until a firm asks.

## Docs read
* AWS Cognito: `user-pool-settings-mfa.html` (federated users get no second factor, quoted above); `cognito-user-pools-oidc-idp.html` (a domain is required); authorization endpoint (`identity_provider`, `code_challenge_method=S256`, `state`, `nonce`); token endpoint (Basic auth for a client with a secret, `code_verifier`); `AdminLinkProviderForUser` ("To link a federated user who has previously signed in, you must first delete their existing profile"; `Cognito_Subject`), read 17 Dec 2026, through the design's search (the pages are outside this session's network).
* Microsoft optional-claims reference: "Never use email or upn claim values to store or determine whether the user … should have access" (read 17 Dec 2026 through search).
* `aws-jwt-verify` 5.2.1 `cognito-verifier.d.ts` (`tokenUse: "id"`, `clientId`).

Duplicate check: searched BACKLOG.md, open PRs and `main` for a social or federated sign-in door: none (the Calendar/Gmail connector's `PLATFORM_GOOGLE_CLIENT_ID`, R1.43, is untouched).
Card: `MODULE.rows/SOCIAL-SIGN-IN.md` added (entry points, invariants, test).

## Hand-over
* State: part a #7585 (cdk, the founder merges), design #7580, this part b; part c (the page's buttons, the code step and the refusal states, with a browser check) is `claude/social-sign-in-web`.
* Next: the founder's Google client and secrets (#7585 founder steps), deploy part a, then the staging job (redirect chain and every refusal state through the API; Google's own page needs one human round trip).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
