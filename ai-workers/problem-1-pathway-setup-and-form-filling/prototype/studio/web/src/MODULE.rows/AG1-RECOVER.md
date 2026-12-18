Entry points: AG1-RECOVER: `/sign-in/forgot` and `/sign-in/reset` (`modules/platform/recover-pages.tsx`, public: no bearer token; the email moves between them in router state, never the address), and "Forgot your password?" on the firm's sign-in card (`password-sign-in.tsx`, not on the console or Confirm it's you).
Tests: `tests/check_ag1_recover_browser.ts`.
