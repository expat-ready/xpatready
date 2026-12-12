Title: runtime: CP1-PASSWORD (R1.3, GJ10) — migration: a client's forgot password, change password and sign out of all devices

**Migration** (one new, empty table `platform_client_password_reset`, area `platform-client-identity`, additive, walled; rollback.sql in its folder). No shared contract changed.

## Explainer
What changed for a client of the portal (GJ10, the client portal journey; CR-644; ids CP-1-9, CP-1-14, CP-1-76, CP-1-96):
* **Forgot your password?** on Sign in now opens a form: the client types the email they sign in with and reads one sentence, "If an account uses that email, we've sent it a link…", the same whether or not an account exists. Only an active account gets the email: a link `/portal/<firm>/reset/<token>` that works once for 30 minutes (Sample). Only the link's SHA-256 is stored; a newer request voids the older link.
* **Choose a new password** (the email's link): the same password rules as Set up (12 to 256 characters, not the email). Saving it ends every session of the account; the client lands on Sign in with "Your password was changed and you were signed out on every device." A used, expired, voided or other firm's link shows "This link no longer works" and a way to ask again.
* **Password and sign-in** (new link at the end of Home): change the password (current and new; a wrong current password is refused on its field, 5 wrong tries in 15 minutes then "Too many tries"), which signs out every other device and keeps this one; and **Sign out of all devices** (PF-4p's existing session end, which already ends every session).
* Each change writes one audit line as the client (`platform.client.password_reset_requested`, `password_reset`, `password_changed`, `password_change_refused`, `password_reset_not_sent`); never a password, token or email.

Why: the row CP1-PASSWORD, a missing part of GJ10 (with CP1-PORTAL-TODO), founder 11 Dec (GJ10–15 in scope 1).
What could break: the Forgot password page was copy only ("Contact <firm>"); it is now a form. `check_pf4ps_portal_browser.ts` visits it for axe and keyboard; re-run below.

## Plan
1. Migration, API service and routes, the API check with a mutation (done). 2. Forgot, reset and account pages (done). 3. The browser check on an isolated copy. 4. Regression suites (`check_pf4pa_activation.ts`, walk j_62, `check_pf4ps_portal_browser.ts`). 5. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries
The row's Done when, word for word: "`check_cp1_password.ts` and `check_cp1_password_browser.ts` exit 0, each with a pass and a fail (unknown email same answer, used or expired link refused, other firm refused, wrong current password refused, older session 401); `check_pf4pa_activation.ts` and walk j_62 unchanged; Stop after 3 tries, then "Question for the tech lead"", on a fresh isolated copy (exit 0).

Mutation: the reset's `sessionsEndedAt` update removed in `password.ts` → `tests/check_cp1_password.ts` fails (41/42: "the older session after a reset → 401 SESSION_ENDED"); restored, 42/42.

## Checks and results
* `tests/check_cp1_password.ts` 42/42, exit 0 (scratch database, every migration).
* web `tsc --noEmit` exit 0.

Duplicate check: searched BACKLOG*.md and `history/BACKLOG-done-*.md` (only CP1-PASSWORD names the client's reset; PF-4b's staff reset is the staff plane's Cognito code), open PRs (search "CP1-PASSWORD": records PRs only), `git log origin/main` (no CP1-PASSWORD commit), `qa/BUGS.md` and main's code (no reset door under `/api/portal`; concept R1.62 §6b lists password reset as Not built). Found: none.
Docs read: none (no new library API: NestJS controllers, Prisma, zod, react-router and react-query as already used in this module).
Cards: `api/src/platform/MODULE.rows/CP1-PASSWORD.md`, `web/src/MODULE.rows/CP1-PASSWORD.md`.

On the demo: http://localhost:4400/portal/sample-firm/sign-in → Forgot your password? → the email; the link lands in the demo inbox (/inbox). Signed in: Home → Password and sign-in.
Cost: US$0 (live AI off, no paid call). Context share: about 50%.

Not built: the Cognito adapter's reset (local adapter only, as the row says); breached-password screening (PF-4pa's founder question); a "your password was changed" notice email; per-device sign-out (concept §6b).

## Questions for the tech lead
1. **New screen part without its own concept.** The row is `runtime + screens`; the Forgot page (concept R1.62 §4, copy only) becomes a form, and two pages are new (Choose a new password; Password and sign-in), in the portal's existing frame, fields and words. Recommended: accept on this PR's walk and review; a concept note can follow if wanted.
2. **No auto sign-in after a reset** (OWASP Forgot Password cheat sheet: "Don't automatically log the user in"); a change keeps this device signed in with a fresh session. Recommended: keep.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTH3VxUmbSoenNSzu9
