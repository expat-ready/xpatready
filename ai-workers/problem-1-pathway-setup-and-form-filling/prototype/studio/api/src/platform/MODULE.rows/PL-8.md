Entry points: GET /api/health/status (open, no sign-in; open during maintenance; the five parts and the maintenance messages, read at most every 30 s, Sample); PublicStatusReader, readParts (status/public-status.ts), PublicStatusController (status/routes.ts)
Tests: tests/check_pl8_public_status.ts, tests/check_pl8_public_status_browser.ts
