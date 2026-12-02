Entry points: PF-4bs part 2a: `platform-staff-read.ts` registers SignInDoor, SIGN_IN_PORT (the stand-in when PLATFORM_IDENTITY=local; part 2b: `CognitoSignIn` when PLATFORM_IDENTITY=cognito; no provider: 503 SIGN_IN_NOT_SET_UP) and SIGN_IN_BOX (the server's key ring; a key for this run on a local server without one).
Tests: tests/check_pf4bs_sign_in.ts
Tests: tests/check_pf4bs_cognito_sign_in.ts
