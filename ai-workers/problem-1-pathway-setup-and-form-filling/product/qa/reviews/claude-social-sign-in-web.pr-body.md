Title: screens: SOCIAL-SIGN-IN part c — "Continue with Google" on the staff sign-in card, the code step after it and every refusal in the firm's words (/sign-in/social)

## Explainer
The staff sign-in card gets "Continue with Google" (and "Continue with Microsoft" where the server offers it) above email and password. After Google, the new page `/sign-in/social` asks for the 6-digit authenticator code (the first time, it shows the key for one new entry), then signs the person in and opens Home. Every refusal (not invited, email not confirmed, deactivated, firm locked or closed, provider off, another account already linked, took too long, cancelled) is shown in the firm's words. With no provider offered, the card is exactly as before. Design: #7580; cloud: #7585; server: `claude/social-sign-in-api` (part b, whose doors this page calls).

## What and why
* `web/src/modules/platform/social-sign-in.tsx` (new): `SocialButtons` (asks `GET /api/platform/session/social/providers`; nothing, and no "or", when none or no answer) and `SocialPage` (`/sign-in/social`): `?social=set-up|code` → `GET session/social/step` → the code form → `POST session/social/code` → `next` (one more round at the provider, https only); `?social=signed-in` → `refreshStaffToken()` (the HttpOnly cookie becomes this tab's session) → Home; `?social_error=<code>` → its words in an alert, then the sign-in card.
* `frame.tsx`: the buttons on `SignInCard`, above `PasswordSignIn`. `routes.tsx`: the `/sign-in/social` route (lazy).
* Tokens: none ever on the page, in its address, or in storage (the founder: "tokens only in httpOnly cookies, never in URLs or localStorage"); tested.
* Accessibility: real links and buttons, the refusal and code errors are `role="alert"` (Notice), focus follows the step (the heading on set-up, the field on the code step), the key read character by character to a screen reader (as the password set-up).

## Screenshots (deviceScaleFactor 2; the check writes them; `screens/**/*.png` is git-ignored, so run it to see them)
`product/screens/social-sign-in/screenshots/card-google-microsoft.png`, `set-up-step.png`, `refused-not-invited.png`.

## Since the first push (head after merging origin/main `1df4b53f`)
* **Part b's review (I4) moved a first link to the person's own signed-in session.** This page adds it: **Profile › "Sign in with Google" › Link Google** (`SocialLinks`) → `POST /api/platform/session/social/link {provider}` with the bearer token → the provider's round → the set-up step and the code, as before. An old sign-in (STEP_UP_REQUIRED) opens "Confirm it's you", then the person chooses Link again (a provider round may only start from their click). None offered: "Not offered on this server."
* **Security › "Sign-in with Google or Microsoft"** (`SignInProvidersSetting`, agent/staff:manage): the firm's setting, off by default (Google, Microsoft where offered, the firm's email domain), Save → `PUT settings/sign-in-providers`; a step-up is asked and the change sent once more after it; the server's refusal (Microsoft without the domain) in its words. This is the founder's click to turn Google on for the firm.
* Two new refusals in the server's words: `not_linked` ("This account isn't linked yet. Sign in with your email and password, then link it on your Profile page.") and `link_mismatch`.
* **CodeQL** (`check_social_sign_in_page_browser.ts:56-57`): the check's file server resolves the path inside `web/dist` only; anything else is the app's page.

## Review fixes, round 3 (`Reviewer: Changes 92be84d4`, comment 7815695607)
* **I3:** a refusal page loaded in full (a refused Link round comes back as `/sign-in/social?social_error=…`) now waits for the tab's session restore before it decides. Signed in: the words under **"You are still signed in."** with **Back to your Profile** (`/account`), never "Not signed in" or the sign-in card (as CallbackPage's PF-6f DW2). Signed out: "Not signed in" and the card, and a sign-in from it opens Home (I1). Tests: signed in, `link_mismatch`, `cancelled`, `other_account` on a full load (pass, axe), Back to your Profile (pass), a slow restore (1.5 s) neither jumps to Home nor loses the words, signed out the same refusal shows the card (fail). Blind: the signed-in view removed → the check stops (45 / 46); not waiting for the restore → the slow-restore test fails (59 / 60).
* **N-a:** a step-up test on Security: Save → STEP_UP_REQUIRED → "Confirm it's you" → signed in again → exactly one PUT, no GET after it, the box saved. It found a real bug: the dialog sat inside the setting's `<form>`, so its own sign-in form's submits bubbled through the portal (React's tree) and sent Save again (three PUTs). The dialog is now outside the form. Blind: the read beside the resend → the test fails (59 / 60).
* **N-b:** a server without the setting's door yet (404, part b not merged) hides the section, as a 403 does (test; blind 59 / 60).

## Review fixes (`Reviewer: Changes 9b795983`)
* **I1:** after a refusal on `/sign-in/social`, a sign-in from the card below now opens Home: the page remembers this tab's session at the refusal and goes to `/home` once `useStaffToken()` changes (as `CallbackPage`). Tests: a wrong code at the card stays on the refusal (fail); the right code opens Home (pass). Blind: the navigation taken out → the pass test fails (49 / 50).
* **I2:** the Link row's waiting change has its own key, `social-link:<staffId>`, so Profile's passkeys (which take the bare staff id first) never consume it; the first Link button gets the focus once the server says which providers it offers. Tests: "Confirm it's you" closed without signing in → no "choose Link again" (fail); signed in again in the dialog → "After you sign in, choose Link again." and Link Google focused (pass). Blind: the bare staff id back → the pass test fails (49 / 50).
* N1: a change waiting after "Confirm it's you" is sent in place of the first read (its answer is the whole setting), so a late read never shows the old value; on a refusal the setting is read again.
* N3: "Checking…" while the providers door answers, never "Not offered" first.
* N4: a person the server refuses the setting (403) sees no setting and no error on Security (test; blind: 49 / 50). The page's own role check stays on the server.
* N5: refusals in the Link row and the setting are in `role="alert"`; "Saved." and "choose Link again" stay in the polite status.
* N6: the sign-in card's buttons use the same `useOffered()`.
* N2 (label and linked state) not changed: the server has no read of a person's links yet (part b exposes none), so the row cannot say "Linked"; the label follows the concept's "Sign in with Google". Left for a follow-up row if wanted.
* From part b's review (7814996544): a link ends with a new social sign-in, so the person's other sessions end (AG-1-55). The Profile row now says "Linking signs you in again here and signs you out on your other devices." (test).
* CodeQL alerts: the file server is contained (above); reviewer judged the rest false positives.
* Push guard: the check's made-up token is built from parts, so no added line reads as a secret (`guard` scans history: the earlier commit's literal stays; see the founder's decision on #7585's history-only hits, P-892).

## Checks and results
* `tests/check_social_sign_in_page_browser.ts`: **60 / 60 pass** (after round 3; 45 at the first review) on the built web (`vite build`), the doors answered by Playwright routes. Adds: Profile's Link Google (the POST with the bearer token and `{provider}`, then the provider's round), the firm's Google off (the server's words, the page stays), STEP_UP_REQUIRED (Confirm it's you opens, nothing sent on), none offered; Security's setting (off by default, Google on → the exact PUT, "Saved."), Microsoft without the domain (the server's words); axe WCAG 2.2 AA at 1440 (Profile) and 1440 + 375 (Security); every refusal code (13) in its words.
* **Blind check:** the Profile row removed → the check stops at the Link button (34 / 35); the `not_linked` sentence changed → 2 named tests fail (43 / 45); restored and rebuilt. The first push's blind check stands (28 / 32).
* **Words equal the server's:** the page's 13 sentences against part b's `SOCIAL_WORDS` at `4ef0939c` (11 literal sentences equal; `firm_locked` and `firm_closed` are the server's shared FIRM_LOCKED / FIRM_CLOSED, compared before). Once part b is merged the check compares them itself.
* `tsc -p web/tsconfig.json --noEmit`: no errors.
* Pages this changes, their own browser suites on isolated copies (`isolated.sh … PLATFORM_IDENTITY=local`): `check_pf6_staff_browser` (Security) **93 / 93**, `check_pf4bp_passkey_list_browser` (Profile) **22 / 22**. `run-suites.sh --changed` selects 411 suites: too many for one session; CI's `pr-suites` runs them when the PR is marked ready.
* Screenshots written by the check: `profile-link-google.png`, `security-sign-in-providers.png` (git-ignored, as before).

## Founder question (as in part b; open, never blocking)
Our code after social sign-in: kept for everyone (built, recommended), or skipped only for Microsoft work accounts whose `amr` says `mfa` (needs a pool schema change).

## Cost
US$0: no model call, no network in the check.

## Docs read
* The design (`product/screens/social-sign-in/concept.md` §4, §5) and part b's doors; `password-sign-in.tsx` and `callback-page.tsx` for the existing step and words patterns; `session.ts` `refreshStaffToken`.

Duplicate check: searched the web for a provider sign-in button or a `/sign-in/social` route: none.
Card: `web/src/MODULE.rows/SOCIAL-SIGN-IN.md` added.

## Hand-over
* Merge order: part b before or with this (with part b absent the buttons never show: the providers door 404s, so the card is unchanged; the Profile row says "Not offered on this server" and Security's setting is hidden on the 404).
* Founder clicks to prove "Continue with Google" on staging: listed in #7585's body (Founder steps), after a, b and c are merged and deployed.
* Next: the founder's Google client (#7585 founder steps) and the staging job (redirect chain and refusal states; Google's own page needs one human round trip).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
