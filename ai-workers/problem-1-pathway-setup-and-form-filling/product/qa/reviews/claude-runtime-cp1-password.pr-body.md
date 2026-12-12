Title: runtime: CP1-PASSWORD (R1.3, GJ10) — migration: a client's forgot password, change password and sign out of all devices

**Migration** (one new, empty table `platform_client_password_reset`, area `platform-client-identity`, additive, walled; rollback.sql in its folder). No shared contract changed.

## Explainer
What changed for a client of the portal (GJ10, the client portal journey; CR-644; ids CP-1-9, CP-1-14, CP-1-76, CP-1-96):
* **Forgot your password?** on Sign in now opens a form: the client types the email they sign in with and reads one sentence, "If an account uses that email, we've sent it a link…", the same whether or not an account exists. Only an active account gets the email: a link `/portal/<firm>/reset/<token>` that works once for 30 minutes (Sample). Only the link's SHA-256 is stored. A link dies with anything that happens to the account after it was made (a session ending: sign-out of all devices, the firm's End sessions, suspend, revoke; or a password set: change, reset, a re-invitation's activation), and using one voids the others; a new request leaves earlier links live (emails can land out of order; breaker B5). Limits (Sample): 5 requests per email and address, and 5 per email within one firm, in 15 minutes (requests naming another or no firm never use up a client's tries); over them the same answer, nothing sent.
* **Choose a new password** (the email's link): the same password rules as Set up (12 to 256 characters, not the email). Saving it ends every session of the account; the client lands on Sign in with "Your password was changed and you were signed out on every device." A used, expired, voided or other firm's link shows "This link no longer works" and a way to ask again.
* **Password and sign-in** (new link at the end of Home): change the password (current and new; a wrong current password is refused on its field, 5 wrong tries in 15 minutes then "Too many tries"), which signs out every other device and keeps this one; and **Sign out of all devices** (PF-4p's existing session end, which already ends every session).
* Each change writes one audit line (`platform.client.password_reset`, `password_changed`, `password_change_refused` as the client; `password_reset_requested`, `password_reset_not_sent` as `system:portal-forgot-password`, since anyone may ask); never a password, token or email.
* **Sign-out (PF-4p, `service.ts`):** the ending time is never earlier than an earlier ending (breaker R2-N1).
* **Sign-in door (PF-4pa part 2, `sign-in.ts`):** a sign-in whose old password was being checked when a reset or change landed is now refused (the credential's `set_at` is re-read under the account's lock), so no session outlives "every session ended" (review round 1, I1).

Why: the row CP1-PASSWORD, a missing part of GJ10 (with CP1-PORTAL-TODO), founder 11 Dec (GJ10–15 in scope 1).
What could break: the Forgot password page was copy only ("Contact <firm>"); it is now a form (`check_pf4ps_portal_browser.ts`'s one line on it now asserts the form). PF-4p's rollback test rolls back the later migrations of its area first; it now names this one too (`check_pf4p_client_identity.ts`). The sign-in door gains one read before the password check.

## Plan
1. Migration, API service and routes, the API check with a mutation (done). 2. Forgot, reset and account pages (done). 3. The browser check on an isolated copy (done). 4. Regression suites (done). 5. Reviewer and breaker round 1 (done: fixed in 348bebf05b and 799134ceff, answers on the PR); round 2 (breaker: R2-1 fixed, R2-N1 fixed in PF-4p's sign-out, R2-N2 reason on the PR); reviewer round 2 on the diff.

## Done when; stop after 3 tries
The row's Done when, word for word: "`check_cp1_password.ts` and `check_cp1_password_browser.ts` exit 0, each with a pass and a fail (unknown email same answer, used or expired link refused, other firm refused, wrong current password refused, older session 401); `check_pf4pa_activation.ts` and walk j_62 unchanged; Stop after 3 tries, then "Question for the tech lead"", on a fresh isolated copy (exit 0).

Mutation: the reset's `sessionsEndedAt` update removed in `password.ts` → `tests/check_cp1_password.ts` fails (41/42: "the older session after a reset → 401 SESSION_ENDED"); the link-age rule removed in `liveLink` → 3 fail (B1, B2 sign-out, B3); sign-in's `set_at` re-read removed → the race test fails (200, 200, 200). the forgot limit counted per email across firms (44da866's code) → the R2-1 test fails. Each restored: 51/51.

## Checks and results
* `tests/check_cp1_password.ts` 51/51, exit 0 (scratch database, every migration).
* `tests/check_cp1_password_browser.ts` 27/27, exit 0, on a fresh isolated copy from the branch (cp1pwc :4465, started and stopped in one command). It is also the walk at 1440 px: Sign in → Forgot → the inbox link → Choose a new password → Sign in → Home → Password and sign-in → change → Sign out of all devices.
* Unchanged suites: `check_pf4pa_activation.ts` 82/82; walk j_62 21/21 (isolated j62 :4462); `check_pf4ps_portal_browser.ts` 54/54; `check_pf4ps_portal_home_browser.ts` 52/52; `check_pf4p_client_identity.ts` 67/67; `check_pf4pw_portal_access.ts` 74/74; `check_pf12_walls.ts` 111/111; `check_features_registry.ts` 27/27; `check_pf1_module_routes.ts` 28/28. `run-suites.sh --changed` selects every suite (a migration is shared), so these ran by their usage lines; the PR's GitHub check runs the rest.
* web `tsc --noEmit` exit 0; `graph.mjs --check` G1 0, G2 0, G4 0, G5 0; `count-any.mjs` 413, the same as the base.

Duplicate check: searched BACKLOG*.md and `history/BACKLOG-done-*.md` (only CP1-PASSWORD names the client's reset; PF-4b's staff reset is the staff plane's Cognito code), open PRs (search "CP1-PASSWORD": records PRs only), `git log origin/main` (no CP1-PASSWORD commit), `qa/BUGS.md` and main's code (no reset door under `/api/portal`; concept R1.62 §6b lists password reset as Not built). Found: none.
Docs read: none (no new library API: NestJS controllers, Prisma, zod, react-router and react-query as already used in this module).
Cards: `api/src/platform/MODULE.rows/CP1-PASSWORD.md`, `web/src/MODULE.rows/CP1-PASSWORD.md`.
After Ready (CI on 91d3d6142a and Copilot): the reset address `/portal/<firm>/reset/<token>` is masked in the error page's reference like activate's (`front-door/root.ts`, IR-12 BR-7); the forgot email is on the senders table (`check_pf19r_every_sender.ts`); a type fix (`status: "ACTIVE" as const`); and three races Copilot found, each with a fail test held open by a second database connection and its mutation shown: the account's email is read again under the person's lock before a link is sent; a reset locks the account before checking the link again (a sign-out of all devices that waited is seen); a sign-in refused because the password changed while it was checked writes its `sign_in_refused` line.
Route sweep (gates, LR-074): the three new writes are on `tools/safety/route-sweep.ts` ALLOW with their reasons, for the tech lead's review: forgot (no session yet, one answer), reset (the one-time token is the only key), change (guarded by @PortalClient, which the sweep does not read, like session/end on the P7 baseline). Without them `gates` reports the three as unguarded (run 48939763449); with them the sweep and its self-test exit 0, eslint passes.

On the demo: http://localhost:4400/portal/sample-firm/sign-in → Forgot your password? → the email; the link lands in the demo inbox (/inbox). Signed in: Home → Password and sign-in.
Cost: US$0 (live AI off, no paid call). Context share: about 50%.

Not built: comparing a reset's new password with the old one (one more key derivation); a Referrer-Policy header for /portal/* (the page's meta tag, as Set up's); limits kept per process (as the sign-in door's); the Cognito adapter's reset (local adapter only, as the row says); breached-password screening (PF-4pa's founder question); a "your password was changed" notice email; per-device sign-out (concept §6b).

## Questions for the tech lead
1. **New screen part without its own concept.** The row is `runtime + screens`; the Forgot page (concept R1.62 §4, copy only) becomes a form, and two pages are new (Choose a new password; Password and sign-in), in the portal's existing frame, fields and words. Recommended: accept on this PR's walk and review; a concept note can follow if wanted.
2. **No auto sign-in after a reset** (OWASP Forgot Password cheat sheet: "Don't automatically log the user in"); a change keeps this device signed in with a fresh session. Recommended: keep.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTH3VxUmbSoenNSzu9
