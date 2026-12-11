Entry points: `POST /api/front-office/services {label}` (AG18-CLOSEDa; key agent/prospect:edit; `sales/services.ts`): the firm's one service writer, label 2-80 characters unique in the firm ignoring case, last in the order, one audit line `fo.service.created`; `import-targets/sample-matter-check.ts` "Sample matters (check)", SCAFFOLDING registered only with IMPORT_CHECK_TARGET=1 (refused in production), removed by AG18-CASE
Tables: fo_service, fo_person (through the check-only target)
Tests: tests/check_ag18_closeda_program_map.ts, tests/check_ag18_closeda_browser.ts
