Tests: `tests/check_cp1_password.ts`, `tests/check_cp1_password_browser.ts`
Tables: platClientPasswordReset
Entry points: CP1-PASSWORD: `POST /api/portal/password/forgot`, `GET|POST /api/portal/password/reset/:firmKey/:token`, `POST /api/portal/password/change` (`client-identity/password.ts`, `features/platform-client-password.ts`)
