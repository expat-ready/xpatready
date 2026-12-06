Entry points: the lead and prospect headers' "More › Export personal data" and the export line under them (PF-26s: `modules/front-office/person-export/` `export-menu.tsx`, `export-dialog.tsx`, `api.ts`, `rules.ts`), shown only when GET /api/front-office/people/:personId/exports/allowed answers 200 or 503 NOT_AVAILABLE_YET
Tests: tests/check_pf26s_export_browser.ts
