Title: runtime: AG1-RECOVER — staff "Forgot your password?": reset it with an emailed code; the Owner or Admin's two-step reset proved on the sign-in path (R1.5)

Permissions path (sign-in). Runtime lane. No migration, no shared contract changed. Live AI off. Cost: US$0.

**AG1-RECOVER** (BACKLOG; Lead 15, 18 Dec: "this row stays and DD-7a is closed into it"). Film path, Stage 1 (P-1098, P-1102).

Item: R1.5 (staff sign-in) — this row adds the forgot-password part; it does not by itself complete R1.5.

## What and why
A staff member who forgot their password resets it themselves; one who lost their phone is reset by an Owner or Admin; nobody ever sees or sets another person's password (AG-1-11, AG-1-77, AG-1-78; P-567 (1)).

* **Two open doors** (`api/src/platform/identity/session/recover.ts`, new; registered in `features/platform-staff-read.ts`):
  * `POST /api/platform/session/forgot {email}` → always **200** `{sent: true, words}` with the same words, for a staff email, an unknown one, a deactivated one, text that is not an email and an email over its limit (no enumeration, R1.5 BR-5). The work (who it is, Cognito's ForgotPassword, the mail, the audit line) runs after the answer is decided and is never awaited by it; the answer leaves at 400 ms (Sample floor) for everyone. Only the per-address limit says 429, the same for any email.
  * `POST /api/platform/session/reset {email, code, password}` → the pool's rule first (422 PASSWORD_RULE, the code stays usable), then ConfirmForgotPassword **for every email alike** (break B1: no shortcut for unknown or deactivated people, so time, Cognito's attempt limit and a busy Cognito tell no email from another); a wrong, used or expired code, an unknown, deactivated or locked-firm email: one 401 RESET_CODE_REFUSED; over 5 tries per email: 429 "wait", the same for every email (break B2). On success **every session of the person ends**: one revocation row (`password-reset`; the guard refuses every token signed in before it, refreshed ones too) and Cognito's global sign-out (its refresh tokens), plus one audit line. **The authenticator is not reset**: the next sign-in is password + code.
* **A sign-in opened before the reset cannot be finished after it** (break B3, `sign-in.ts`): the sealed attempt carries its start time; its code step is refused (401 ATTEMPT_EXPIRED, start again) when the person's sessions were all ended since (a password reset, a sign-out everywhere, deactivation; never another device's sign-in).
* **Web** (`web/src/modules/platform/`): "Forgot your password?" under the password on the firm sign-in card (`password-sign-in.tsx`; not on the console's or a fixed-email card), `/sign-in/forgot` (the email, "Send code") and `/sign-in/reset` (code, new password with the policy words, the password again, "Change password", "Send a new code"); on success "Password changed" and the sign-in card, then Home. "Show password" left out: SHOW-PASSWORD (#7678) is not merged.
* **Cognito** (`cognito-sign-in.ts`): `forgot` (ForgotPassword on the public App client, the email as Username, the caller's address in UserContextData) and `confirmForgot` (ConfirmForgotPassword). Cognito mails the code through our custom sender already on main (`email-sender.ts`, "Reset your password"), so it goes from the same SES sender as sign-up.
* **The local stand-in** (`sign-in.ts` `LocalSignIn`): the same two calls in memory; the door mails its code through the same sender's words.
* **The fake** (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`): ForgotPassword, ConfirmForgotPassword, AdminGetUserAuthFactors, AdminSetUserMFAPreference, with where each shape was read and what is not verified against a real pool.

Duplicate check: found DD-7a (staff forgot-password, TRK-8D-40) — closed into this row by Lead 15 (18 Dec). Searched `BACKLOG*.md`, open PRs (none on forgot or reset; #7678 SHOW-PASSWORD and #7591/#7588 SOCIAL-SIGN-IN touch the same sign-in files, additive here), `main`'s code (`grep -ni forgot` in identity/session and web/modules/platform: only the mail template) and `qa/BUGS.md` (none).

## Plan
1. API: the two doors, Cognito and stand-in adapters, the fake; `tests/check_ag1_recover.ts`. (done, 4e2e5772)
2. Web: "Forgot your password?" on the sign-in card, `/sign-in/forgot` and `/sign-in/reset`; `tests/check_ag1_recover_browser.ts` (the link, both pages, keyboard-only, axe-core). (done, ef3324ac)
3. Breaker (done: Changes on ef3324ac; B1–B3 fixed with fail tests, B4 answered below), then reviewer.

## Done when
Done when: `tests/check_ag1_recover.ts` (Cognito fake, a pass and a fail for each line) and `tests/check_ag1_recover_browser.ts` (the link, the two pages, keyboard-only, axe-core) pass, CI is green on the head and the reviewer approves it; after the staging deploy the desk resets one Maple person's password on staging through the two pages. Stop after 3 tries (0 used).

Mutation: in `recover.ts` make the forgot door answer an unknown email differently (`{sent: false, words: "No staff member has this email."}`) → 3 checks FAIL (`(1) fail: … the very same status and body`, the deactivated/not-an-email line, the stand-in line); await the provider's work instead of detaching it → `(1) fail: with the provider 700 ms slow …` FAILs (known 723 ms, unknown 402 ms). Breaker fixes, each reverted alone (18 Dec, file restored after each): the reset door's shortcut for unknown/deactivated emails back (B1) → `(2) fail: with the provider 700 ms slow …` and `(2) fail: Cognito's attempt limit and a busy Cognito …` FAIL; the per-email limit answering 401 again (B2) → `(2) fail: over 5 reset tries … 429` FAILs; the attempt's revocation check removed (B3) → `(3) fail: the sign-in opened before the reset cannot be finished after it` FAILs (200).

Explainer: a staff member who forgot their password clicks "Forgot your password?" on the sign-in page, types their email and gets the same message whether or not the email is staff's; the emailed code and a new password that meets the policy change it, every open session ends, and they sign in again with the new password and their authenticator code. Someone who lost their authenticator asks an Owner or Admin, whose "Reset two-step" makes the next sign-in ask to set it up again; nobody can set another person's password.

## Checks
* `tests/check_ag1_recover.ts`: **43 passed, 0 failed** (twice; the breaker's three findings each have a fail check).
* `tests/check_ag1_recover_browser.ts`: **26 passed, 0 failed** (keyboard-only, axe-core clean on both pages).
* Suites of the touched files (`run-suites.sh --only`, exit 0): forms_qa53 53/0, pf19r_every_sender 23/0 (recover.ts classified; removing it still fails S1), pf4b_session_reads 57/0 (six controllers), pf4bs_sign_in 107/0, pf4br_refresh 76/0, pf4bs_callback 35/0, pf4bs3b_set_password_page 26/0, pf4bs_signin_page_browser 32/32, pf8cs_smoke_signin 50/50, pipe9_two_step 16/16, pf1_module_routes 28/28, pf28_inputs 55/55, pf4bp_passkey_manage 42/0, pf4br_web_refresh 40/40, sa7_auth_stg1_browser 13/13, signin_landing_browser 22/22, stray_signin_gate_browser 99/99, adopt04_chunks exit 0. (`--changed` selects every suite: `routes.tsx` is shared; CI runs the rest.)
* typecheck: no new type errors (api 15 known, web 0); `graph.mjs --check` exit 0; count-any 413 → 413.
* Breaker (`qa/reviews/claude-ag1-recover.break-report.md`): `Breaker: Changes ef3324acf1bdaa4d758538a6b1883777ee0e6ea7` — B1 Major (reset door told active staff from others by time, attempt limit and busy answers): fixed; B2 Minor (per-email limit answered "that code didn't work"): now 429 "wait", the same for every email; the limit itself stays (it is what stops guessing a 6-digit code); B3 Minor (a sign-in opened before the reset could finish after it): fixed; B4 Minor (title cut to "Reset your pa…" at 200% zoom): the shared `Frame` header's truncation, not this row's file, nothing hidden (the card's own text says it in full, no scroll, axe clean) — not changed.
* Module rows: `api/src/platform/MODULE.rows/AG1-RECOVER.md`, `web/src/MODULE.rows/AG1-RECOVER.md`.

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 ForgotPasswordRequest, ConfirmForgotPasswordRequest, ForgotPasswordCommand and ConfirmForgotPasswordCommand @throws, AdminSetUserMFAPreference, AdminGetUserAuthFactors (the installed package's dist-types, read 18 Dec 2026)

## Questions
1. Question for the tech lead: the row's touch list names `cognito.ts` and `session/routes.ts`; the Cognito calls went into `cognito-sign-in.ts` (the SignInPort adapter, where the pool's client lives; `cognito.ts` is the token verifier) and the two routes into their own controller in `recover.ts`, so `routes.ts` (also touched by #7588) is unchanged. Recommendation: keep.

Context share: about 70%. Cost: US$0.
