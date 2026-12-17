Title: runtime: SOCIAL-SIGN-IN part b — invited staff sign in with Google (Microsoft per firm) through Cognito's built-in federation, our code kept (API, off until set up)

## Explainer
Staff the firm already invited can sign in with Google beside email and password. Google proves who they are through the staff pool's own federation (Cognito's managed login and `/oauth2` endpoints); we still ask for a 6-digit code from their authenticator app, then sign them in. Nobody joins a firm through Google: an address the firm did not invite is refused in the firm's words, and the account Cognito made for the attempt is deleted at once. Off on every server until part a's settings exist and the firm turns it on. Design: `product/screens/social-sign-in/concept.md` (#7580); cloud part: #7585.

## Review fixes (`Reviewer: Changes 770bbf07`, comment 7804542788), head after merging origin/main `1df4b53f`
* **I4 (missing auth check), fixed in code:** a first link now starts **only from the person's own signed-in session**: `POST /api/platform/session/social/link {provider}` (any staff, a sign-in in the last 5 minutes, the firm's setting checked) seals "link for this staff id" into the start; at the callback an unlinked provider account is refused `not_linked` without it, and `link_mismatch` when its verified email is another person's. So nobody reaches the set-up key with a provider account alone, and P-567 (two-step for every staff member) holds: the link is made by someone who already passed password + their two-step code. The set-up key is shown **only while the person has no provider linked at all**; a second provider's link asks for the code they already have. Part c adds the Profile row that calls it.
* **I5 (stale read), fixed:** at the code step, just before `link`, the person's pool user is read again and any other subject of that provider refuses `other_account`; one link at a time per person (in-process lock).
* **I1:** the start's state is now also spent on the server (a copied start cookie replayed after its callback is refused, beside the cookie's clear). Tests: a real code with a wrong state (the fake's exchange never called), a Google start answered by a Microsoft identity, the clear (Max-Age=0), the server-side replay.
* **I2:** tests for the passed-code start: another person (a moved subject, so only the person bind refuses), another provider subject, older than 2 minutes: each lands on the code step with no refresh cookie.
* **I3:** adapter tests with `cacheJwks`: a good Social-client ID token gives the identity; a wrong-key signature, another issuer, another client (aud), an expired token, an access token and a plain base64 body each give `null`.
* **N1:** the "nothing printed" check also refuses the code key (hex, base64, base64url) and each person's derived base32 secret. **N2:** the door's domain rule is `settingRefuses` (exported) and tested directly, so the Microsoft backstop is not blind. **CodeQL** (`check_social_sign_in.ts:312`): page addresses are parsed with `URL` and compared by origin and path.
* **Blind check (each plant alone, restored):** state check off, provider match off, the callback's clear off, the server one-use off, the person bind, the subject bind, the 2-minute bind, `verify` replaced by a base64 decode, `tokenUse`/`clientId` null, link-from-session off, the mismatch check off, key-only-unlinked off, the re-read off, the lock off, the Microsoft backstop off: **every one fails at least one named test** (84 → 83 or fewer).
* **Questions for the Lead (from the review), unchanged here:** a row tying a firm to its Microsoft tenant (today one tenant per stack); known limit (3), the pool's email mapping after the first link.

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
5. **A first link starts from the person's signed-in session** (Profile › "Sign in with Google" › Link Google), not from the sign-in page (review I4). Concept §3.3's rules all still apply on top.

## Checks and results
* `tests/check_social_sign_in.ts`: **84 / 84 pass** (scratch Postgres 18.3 from the cloud setup; fake Cognito social side; real RS256 tokens checked by `CognitoIdentity` and, for the adapter, by `aws-jwt-verify`).
* Neighbouring suites on this head: `check_pf4bs_sign_in` 107 / 107; `check_pf4bp_passkey_manage` 42 / 42; `check_qa1078_passkey_refresh` 2 / 2; `check_pf4b_session_reads` 55 / 55; `check_pf24_secrets` 84 / 84 (zsh now installed); `check_pf4_identity` **121 / 121** with its isolated copy on :4541 (`isolated.sh pf4 4541 start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`, stopped after).
* `run-suites.sh --changed origin/main..HEAD` selects **1,096 suites** (the settings files are imported almost everywhere); too many for one session, stopped. CI's `pr-suites` runs them when the PR is marked ready.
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
* State: part a #7585 (cdk, the founder merges; staging's Google client id now in it), design #7580, this part b, part c #7591 (the buttons, the code step, the refusals, Profile's Link row and Security's firm setting).
* Founder clicks to prove "Continue with Google" on staging: listed in #7585's body (Founder steps 7-11), after a, b and c are merged and deployed.
* Next: the founder's Google client and secrets (#7585 founder steps), deploy part a, then the staging job (redirect chain and every refusal state through the API; Google's own page needs one human round trip).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
