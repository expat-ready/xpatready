Entry points: PF-4bs part 3a: `PasswordSignIn` (`modules/platform/password-sign-in.tsx`), email and password then the authenticator code (or the set-up step: key as text and an otpauth link) on POST /api/platform/session/sign-in and /sign-in/code, inside `SignInCard` (`modules/platform/frame.tsx`) above PF-4's local stand-in
Tests: tests/check_pf4bs_signin_page_browser.ts
