Title: runtime: AG1-RECOVER — staff "Forgot your password?": reset it with an emailed code; the Owner or Admin's two-step reset proved on the sign-in path (R1.5)

Permissions path (sign-in). Runtime lane. No migration, no shared contract changed. Live AI off. Cost: US$0.

**AG1-RECOVER** (BACKLOG; Lead 15, 18 Dec: "this row stays and DD-7a is closed into it"). Film path, Stage 1 (P-1098, P-1102).

Item: R1.5 (staff sign-in) — this row adds the forgot-password part; it does not by itself complete R1.5.

## What and why
A staff member who forgot their password resets it themselves; one who lost their phone is reset by an Owner or Admin; nobody ever sees or sets another person's password (AG-1-11, AG-1-77, AG-1-78; P-567 (1)).

* **Two open doors** (`api/src/platform/identity/session/recover.ts`, new; registered in `features/platform-staff-read.ts`):
  * `POST /api/platform/session/forgot {email}` → always **200** `{sent: true, words}` with the same words, for a staff email, an unknown one, a deactivated one, text that is not an email and an email over its limit (no enumeration, R1.5 BR-5). The work (who it is, Cognito's ForgotPassword, the mail, the audit line) runs after the answer is decided and is never awaited by it; the answer leaves at 400 ms (Sample floor) for everyone. Only the per-address limit says 429, the same for any email.
  * `POST /api/platform/session/reset {email, code, password}` → the pool's rule first (422 PASSWORD_RULE, the code stays usable), then ConfirmForgotPassword; a wrong, used or expired code, or an unknown email: one 401 RESET_CODE_REFUSED. On success **every session of the person ends**: one revocation row (`password-reset`; the guard refuses every token signed in before it, refreshed ones too) and Cognito's global sign-out (its refresh tokens), plus one audit line. **The authenticator is not reset**: the next sign-in is password + code.
* **Cognito** (`cognito-sign-in.ts`): `forgot` (ForgotPassword on the public App client, the email as Username, the caller's address in UserContextData) and `confirmForgot` (ConfirmForgotPassword). Cognito mails the code through our custom sender already on main (`email-sender.ts`, "Reset your password"), so it goes from the same SES sender as sign-up.
* **The local stand-in** (`sign-in.ts` `LocalSignIn`): the same two calls in memory; the door mails its code through the same sender's words.
* **The fake** (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`): ForgotPassword, ConfirmForgotPassword, AdminGetUserAuthFactors, AdminSetUserMFAPreference, with where each shape was read and what is not verified against a real pool.

Duplicate check: found DD-7a (staff forgot-password, TRK-8D-40) — closed into this row by Lead 15 (18 Dec). Searched `BACKLOG*.md`, open PRs (none on forgot or reset; #7678 SHOW-PASSWORD and #7591/#7588 SOCIAL-SIGN-IN touch the same sign-in files, additive here), `main`'s code (`grep -ni forgot` in identity/session and web/modules/platform: only the mail template) and `qa/BUGS.md` (none).

## Plan
1. API: the two doors, Cognito and stand-in adapters, the fake; `tests/check_ag1_recover.ts`. (this commit)
2. Web: "Forgot your password?" on the sign-in card, `/sign-in/forgot` and `/sign-in/reset`; `tests/check_ag1_recover_browser.ts` (the link, both pages, keyboard-only, axe-core).
3. Breaker, then reviewer.

## Done when
Done when: `tests/check_ag1_recover.ts` (Cognito fake, a pass and a fail for each line) and `tests/check_ag1_recover_browser.ts` (the link, the two pages, keyboard-only, axe-core) pass, CI is green on the head and the reviewer approves it; after the staging deploy the desk resets one Maple person's password on staging through the two pages. Stop after 3 tries (0 used).

Mutation: in `recover.ts` make the forgot door answer an unknown email differently (`{sent: false, words: "No staff member has this email."}`) → 3 checks FAIL (`(1) fail: … the very same status and body`, the deactivated/not-an-email line, the stand-in line); await the provider's work instead of detaching it → `(1) fail: with the provider 700 ms slow …` FAILs (known 723 ms, unknown 402 ms). Both run 18 Dec, file restored after each.

Explainer: to come with the web step.

## Checks
* `tests/check_ag1_recover.ts`: **38 passed, 0 failed** (local run, step 1).

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 ForgotPasswordRequest, ConfirmForgotPasswordRequest, ForgotPasswordCommand and ConfirmForgotPasswordCommand @throws, AdminSetUserMFAPreference, AdminGetUserAuthFactors (the installed package's dist-types, read 18 Dec 2026)

## Questions
1. Question for the tech lead: the row's touch list names `cognito.ts` and `session/routes.ts`; the Cognito calls went into `cognito-sign-in.ts` (the SignInPort adapter, where the pool's client lives; `cognito.ts` is the token verifier) and the two routes into their own controller in `recover.ts`, so `routes.ts` (also touched by #7588) is unchanged. Recommendation: keep.

Context share: about 35%. Cost: US$0.
