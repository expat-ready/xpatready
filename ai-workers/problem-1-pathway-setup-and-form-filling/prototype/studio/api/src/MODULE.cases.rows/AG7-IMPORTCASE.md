Entry points: `runtime.ts` `createImportedCase` (an import target's opening: origin IMPORT, its batch, proposals; `case-import.ts`), `GET cases/:id/imported-values` and `POST cases/:id/imported-values/:value/confirm` (Verify imported values, AG-7-117).
Tables: caseImportedValue (`case_imported_value`: PROPOSED → CONFIRMED once, trigger case_imported_value_guard; PF-12's wall); case gains `origin` and `import_batch_id` (never change, trigger case_origin_fixed; keyed into plat_import_batch by firm).
Tests: `tests/check_ag7_importcase.ts`.
