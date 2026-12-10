Entry points: PF-4bs3b (part 3b): `/sign-in/callback` shows the set-password form on `{step:"set-password"}` and posts {code, password}; the door's set-up step continues in `PasswordSignIn` (`start`); `CognitoIdentityAdmin.redeem` refuses a code whose person is no longer FORCE_CHANGE_PASSWORD (a used link is said at once).
Tests: tests/check_pf4bs3b_set_password_page.ts
