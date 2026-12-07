Entry points: DEMO-OFF (Lead 43 on #5518): `demoOff(app)` and `offLocal()` (demo-off.ts), mounted in main.ts right after PF-23's logger: off a local copy (PLATFORM_ENVIRONMENT test or production) every `/api/demo` route answers 404 with no body before any controller.
Tests: `tests/check_demo_off.ts`
