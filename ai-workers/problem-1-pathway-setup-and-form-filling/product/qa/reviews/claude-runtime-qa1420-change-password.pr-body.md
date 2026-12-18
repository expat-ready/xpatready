Title: runtime: QA-1420 — staff change their own password on My account › Profile (current, new with Show, the rule first); other sessions end; one trail line

Fixes QA-1420

**What and why.** qa's BASICS-AUDIT (18 Dec, A639) logged Major QA-1420: "Staff cannot change their own password." The client portal has a change; staff had none. OWASP ASVS 4.0.3 2.1.5 (L1): users can change their password. AG-1-67 / SA7-D67 (5): a password change ends the person's other sessions. Founder decision (Founder desk 6, 18 Dec): "Yes, all four now", outside the 14-PR cap.

**Plan (status: API written; check, screen and review to come).**
- **API** (`api/src/platform/identity/session/change-password.ts`, new; wired by `api/src/features/platform-change-password.ts`, new): `POST /api/platform/me/password {currentPassword, newPassword}` (@AnyStaff).
  - Refusals, each 422 on its field in plain words, nothing changed: current password missing or wrong; new one missing or not meeting the sign-up rule (`PASSWORD_RULE_WORDS`, the same check as sign-up and set-password); the same as the current one; the email address. 5 tries per person in 15 minutes (Sample, as the portal's), then 429 TOO_MANY_TRIES.
  - In one transaction under the firm's lock (`PlatformSession.inFirm`): a revocation row just before this session's sign-in time (reason `password-changed`: every older session ends, this one goes on), one `platform.staff.password_changed` line, then the provider change last, so a refusal rolls both back. A wrong current password writes one `platform.staff.password_change_refused` line.
  - Local stand-in: the current password is checked by the sign-in port itself (`LocalSignIn.password`), the new one kept by `LocalIdentityAdmin.changePassword` (one added method in `provider.ts`).
  - Cognito: `ChangePassword` with the session's own access token; never an Admin call. Errors mapped by name only.
- **Screen** (to come): My account › Profile gets a "Password" row with "Change password": current, new with Show password (the #7678 SHOW-PASSWORD field), the rule shown first.
- **Checks** (to come): `tests/check_qa1420_change_password.ts` (API, local and Cognito with a recorded fake), `tests/check_qa1420_change_password_browser.ts` (1440 and 390 px, axe 0).

Done when: `tests/check_qa1420_change_password.ts` and `tests/check_qa1420_change_password_browser.ts` pass twice on a fresh isolated copy and fail on main; CI green on the head; a reviewer Approve on the head; the breaker has no open Must. Stop after 3 tries on any step.

Duplicate check: searched open PRs ("change password", "QA-1420", "my-account": #7700 AG1-RECOVER is forgot-password, #7678 SHOW-PASSWORD is the toggle, #7572 and #7591 touch the account page for other rows), branches (none), `main`'s code (no staff change route; the portal's `client-identity/password.ts` is clients only), `qa/BUGS.md` (QA-1420 itself); none.

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 ChangePasswordCommand (the installed package's `dist-types/commands/ChangePasswordCommand.d.ts` and `models_0.d.ts` ChangePasswordRequest)

Cost: US$0. No model call, no AWS call (recorded answers only).
