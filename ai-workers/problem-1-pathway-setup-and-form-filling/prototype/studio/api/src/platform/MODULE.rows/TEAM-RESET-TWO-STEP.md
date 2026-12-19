Entry points: TEAM-RESET-TWO-STEP (R1.5): no new door; `POST /api/platform/staff/:id/reset-two-step` now also makes the local sign-in stand-in ask for set-up again at the next sign-in (`LocalSignIn` reads `LocalIdentityAdmin.isReset`; finishing set-up clears it), as Cognito does.
Tests: tests/check_team_reset_two_step_browser.ts, tests/check_pipe9_two_step.ts
