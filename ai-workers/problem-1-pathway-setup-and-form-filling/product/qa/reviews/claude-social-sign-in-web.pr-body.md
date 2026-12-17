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

## Checks and results
* `tests/check_social_sign_in_page_browser.ts`: **32 / 32 pass** on the built web (`vite build`), the social doors answered by Playwright routes (part b's real doors are checked in process by its own suite). Buttons offered and not offered; every refusal code (11) in its words plus an unknown code; set-up (key, focus, wrong code, 5 digits, right code with spaces → the next round), a non-https `next` refused, the code step, an ended attempt; signed in → `POST session/refresh` with X-Requested-With → Home, no token in storage or address; axe WCAG 2.2 AA at 1440 and 375 (set-up step and a refusal).
* **Blind check**: changing one refusal sentence and showing the buttons with none offered fails 4 named tests (28 / 32), restored.
* **Words equal the server's**: the page's 11 sentences compared with part b's `SOCIAL_WORDS` (all equal; done across the two branches). Once part b is merged the check compares them itself (it imports the server's words when the file exists).
* `tsc -p web/tsconfig.json --noEmit`: no errors.

## Founder question (as in part b; open, never blocking)
Our code after social sign-in: kept for everyone (built, recommended), or skipped only for Microsoft work accounts whose `amr` says `mfa` (needs a pool schema change).

## Cost
US$0: no model call, no network in the check.

## Docs read
* The design (`product/screens/social-sign-in/concept.md` §4, §5) and part b's doors; `password-sign-in.tsx` and `callback-page.tsx` for the existing step and words patterns; `session.ts` `refreshStaffToken`.

Duplicate check: searched the web for a provider sign-in button or a `/sign-in/social` route: none.
Card: `web/src/MODULE.rows/SOCIAL-SIGN-IN.md` added.

## Hand-over
* Merge order: part b before or with this (with part b absent the buttons never show: the providers door 404s, so the card is unchanged).
* Next: the founder's Google client (#7585 founder steps) and the staging job (redirect chain and refusal states; Google's own page needs one human round trip).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
