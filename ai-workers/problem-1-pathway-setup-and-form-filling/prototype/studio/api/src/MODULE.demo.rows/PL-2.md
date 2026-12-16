Entry points: `GET /api/demo/golden` (the Demo menu's "Last reset" line), `POST /api/demo/golden/finish` (PL-2: walk residue closed or lost through the front office's services, the golden check, the stamp; 403 unless PLATFORM_ENVIRONMENT=local and the demo workspace); `tools/demo-golden.sh [port]`.
Tests: `tests/check_pl2_golden.ts`.
