Entry points: `useSignInLanding` and `mayOpen` (`modules/platform/frame.tsx`, SIGNIN-LANDING): where a firm staff sign-in opens; `pendingArrival`/`settleArrival` (`modules/platform/session.ts`): how the sign-in arrived (same person, deep link, other person); `RoleSection` (`modules/platform/home/role-section.tsx`): Home's role-first section
Tests: tests/check_signin_landing_browser.ts
