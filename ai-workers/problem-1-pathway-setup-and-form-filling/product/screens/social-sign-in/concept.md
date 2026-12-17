# SOCIAL-SIGN-IN: invited staff sign in with Google (Microsoft optional) — one-page design

Founder's ask, 17 Dec 15:3x IST (typed). The founder's follow-up at 15:4x IST (typed): "use Amazon Cognito's own built-in federation … Write no custom OIDC code and add no new library … Cut DESIGN to one short page … Keep the security rules (invited only, email_verified, Microsoft linked on tid+oid, our code kept after social sign-in, deactivation blocks all)."
Duplicate check: searched BACKLOG.md, DECISIONS.md (P-821 names the Google and Microsoft accounts only), open PRs (none for sign-in with a provider), `main`'s code (`PLATFORM_GOOGLE_CLIENT_ID` is the Calendar/Gmail connector, R1.43; we do not touch it); none.

## 1. What we build, plainly (the recommendation)
A staff member the firm already invited sees **Continue with Google** on our sign-in page, beside email + password. Google proves who they are; we then ask for **one 6-digit code** from their authenticator app, as today. Nobody can join a firm through Google: an address the firm did not invite is refused. Turning it off is one setting; password sign-in never changes. **Effort:** 3 PRs (cloud settings, server, page), about one working day of build plus review. **Cost:** US$0 at our size (below). **Main risk:** the extra code needs a second entry in the authenticator app (see §4, the one question).
**Microsoft:** built in the same PRs but **off**; switched on per firm, for that firm's own Microsoft work tenant, when a firm asks.

## 2. Built-in pieces used (no custom OIDC, no new library)
| Piece | What it does |
|---|---|
| Cognito user-pool **domain** (prefix, `*.auth.ca-central-1.amazoncognito.com`) on the staff pool | hosts Cognito's `/oauth2/authorize`, `/oauth2/token`, `/oauth2/idpresponse` (AWS: a domain is a prerequisite for federation, `cognito-user-pools-oidc-idp.html`) |
| `UserPoolIdentityProviderGoogle` | Google as a social provider, scopes `openid email profile` (AWS Google page, "last verified against the provider console: October 2, 2026"); `email`, `email_verified`, names mapped |
| `UserPoolIdentityProviderOidc` "Microsoft-<firm>" (off) | one per firm tenant, issuer `https://login.microsoftonline.com/<tid>/v2.0`: the tenant is fixed by the issuer |
| New app client **Social** (secret, code grant only, PKCE) | exact callback `https://<staging address>/api/platform/session/social/callback`, sign-out URL `…/sign-in`; providers Google (+ Microsoft when on). The App and Passkey clients are unchanged |
| `/oauth2/authorize` with `identity_provider=Google`, `code_challenge_method=S256`, `state`, `nonce` | skips Cognito's page and goes straight to Google (AWS authorization-endpoint page) |
| `/oauth2/token` + the AWS SDK we have (`@aws-sdk/client-cognito-identity-provider` 3.1161.0): `AdminLinkProviderForUser`, `AdminDeleteUser`, `AdminGetUser` | the link and the clean-up |
| `aws-jwt-verify` (already in the API) with `tokenUse: "id"` | checks the ID token Cognito returns (signature, issuer, client, expiry, our nonce) |
| Secrets Manager `xr/<stage>/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET`, `…/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` | the secrets; CloudFormation reads them by dynamic reference, never in the repository or chat |
Why not Amplify `signInWithRedirect`: the web has no Amplify package, and its browser flow keeps tokens in browser storage; our rule keeps tokens only in httpOnly cookies, so our server does the two-call exchange (a `fetch` of `/oauth2/token`), and the browser never sees a code verifier or a Cognito token in a URL.

## 3. The flow and the rules
1. Page → `GET /api/platform/session/social/start?provider=google&firm=<key>`: refused unless the firm's setting allows Google. Makes `state`, `nonce` and the PKCE verifier, seals them (our secret box) in an httpOnly, Secure, SameSite=Lax, 10-minute cookie, 302 to Cognito.
2. Callback: `state` must equal the cookie's; the code is exchanged with the verifier and the Social client's secret; the ID token's `nonce` must match. The token never leaves the server.
3. **Linking rule.** Already linked (the token's `sub` is an invited staff member's `identitySubject`): go on. Not yet linked (Cognito made a new `google_…` user): link **only** when the provider says `email_verified = true`, the address belongs to an **invited, active** staff member whose invitation is accepted, the firm allows the provider (and, if set, the address is on the firm's domain). Then `AdminDeleteUser` the new user (AWS: "To link a federated user who has previously signed in, you must first delete their existing profile"), `AdminLinkProviderForUser` on `Cognito_Subject` = the provider's own subject (AWS: "ProviderAttributeName … Cognito_Subject"), and sign in again once, silently. Otherwise the new user is deleted and the person is refused. After the first link the email is never read again: the provider's subject is the key.
4. **Microsoft (nOAuth).** Never linked on the email claim (Microsoft: "Never use email or upn claim values to store or determine whether the user … should have access", optional-claims reference). The firm's provider fixes `tid` (its issuer); the link key is Entra's `sub`, immutable and unique to the user for our app. **Deviation, for the Lead's acceptance:** the founder named `tid + oid`; Cognito links only on the provider's subject, and `oid` would need a new pool attribute (a schema change on a retained pool). `tid` (issuer) + `sub` gives the same guarantee for our single app; the first link also needs the address on the firm's verified domain.
5. **Our code kept.** AWS, `user-pool-settings-mfa.html`: "In the case of federated users, Amazon Cognito delegates all authentication processes to the IdP and doesn't offer them additional authentication factors." So Cognito cannot ask for the app code after Google. Our server holds the result sealed (no token leaves) and asks for a 6-digit code it checks itself (RFC 6238, the code our stand-in already uses); the first time, the person adds one entry "ExpatReady (Google sign-in)" to their app. Only then: the sign-in is recorded, the refresh cookie set, the access token issued (`signedInAtDoor`).
6. **Deactivation blocks every method:** our guard refuses a non-active person on every call (`authenticateIn`) and deactivation ends their sessions (revocation), the callback checks it before linking or issuing, and the social client's tokens never leave our server, so a Cognito sign-in at Google that our door did not finish is refused on its first call (the existing `doorlessRefused`). Deactivation does not disable the Cognito user today (no `AdminDisableUser` in the code); not needed for this rule, noted for the Lead.

## 4. Refusal states (the firm's words; one audit line each)
| State | Words on the page | Audit |
|---|---|---|
| Not invited | "We couldn't find an invitation for this Google account. Ask your firm's Owner or Admin to invite this email address." | `sign_in_refused` (not invited), no person named: platform line |
| Email not verified | "Google hasn't confirmed this email address. Confirm it with Google, or sign in with your email and password." | `sign_in_refused` (email not verified) |
| Deactivated | "This staff account has been deactivated. Ask your firm's Owner or Admin." (today's words) | `sign_in_refused` (not active) |
| Firm suspended / locked / closed | today's `FIRM_LOCKED` / `FIRM_CLOSED` words | `sign_in_refused` (firm locked) |
| Provider off for the firm, or not the firm's domain | "Your firm signs in with email and password." | `sign_in_refused` (provider off) |
| Wrong or old code | today's code words | `sign_in_refused` (wrong_code / old_code) |
Success: `platform.staff.sign_in` with `method: "google" | "microsoft" | "password" | "passkey"`; first link: `platform.staff.sign_in_linked` with the provider (never the subject or email in `detail`).

## 5. The page
`[ Continue with Google ]` (and `[ Continue with Microsoft ]` only where the firm has it), then "or", then today's email + password form. After Google: the 6-digit code step (first time: the set-up step with the key and QR). Error states are the §4 words in the page's existing alert. Keyboard and screen reader: real buttons, `aria-live` alert.

## 6. Per-firm setting (typed firm settings, no migration)
`signIn.providers` = `{ google: boolean, microsoft: { tenantId } | null, domain: string | null }`, default all off; changed by `agent/staff:manage` with step-up; one audit line per change.

## 7. Rollback
Firm level: the setting off. Platform level: remove the Social client's providers (one cdk deploy) or set `PLATFORM_SOCIAL_SIGN_IN=off` (the start door answers "Your firm signs in with email and password."). Password and passkey sign-in never depend on any of it; linked users keep their password.

## 8. Cost (US$0)
Cognito pricing page (aws.amazon.com/cognito/pricing, read through search 17 Dec 2026): the 10,000-MAU free tier covers direct and social sign-in (Google) on Lite and Essentials; users federated through SAML or OIDC (our Microsoft provider) have a free tier of 50 MAU, then US$0.015 per MAU; a local user linked to an OIDC/SAML identity counts as that kind of MAU. Unconfirmed: the page text was read through a search summary, the page itself is outside this session's network.

## 9. Not in scope
Social sign-up for new firms; clients signing in socially; the Calendar/Gmail connectors; production (staging only until the founder names it).

## 10. Proof
API checks with a fake Cognito token endpoint and recorded SDK answers: verified, not verified, not invited, deactivated, firm locked, provider off, Microsoft email changed (same `sub` still signs in; a new `sub` with the old email is refused), linking deletes then links, code kept. Staging job (no human): start → Cognito authorize → Google's page with our client id and the exact callback, plus every refusal state through the API. **Limit:** an automated job cannot finish Google's own sign-in (Google's page needs a real person); the full Google round trip is proven once by the founder or the desk in the browser.

## 11. Questions
1. **Code after Google (founder; ask in the PR, never blocking):** keep our code (recommended, built as the default: one extra entry in the app, once), or skip it only for Microsoft work accounts whose `amr` says `mfa`. Note: the skip needs `amr` mapped into a new pool attribute (schema change), so it is not a built-in today.
2. **Microsoft now or later (founder):** recommended later, per firm on request (each firm's tenant is its own provider, and OIDC users leave the 10,000 free tier).
3. **tid + sub instead of tid + oid (Lead):** accept §3.4, or add an `oid` pool attribute in its own deploy.
