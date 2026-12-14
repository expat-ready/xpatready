Entry points: `case-clients/import-client.ts` `CaseImportClients` (ImportClientPort, `ports/import-client.ts`): a people-import client row's PERSON client, numbered from the firm's counter, old number kept, file owner, marked with the batch; removed by that batch's undo unless a case, a client note or a work location names it.
Tables: case_client gains `old_system_number` (imported clients only; unique in the firm, upper case) and `import_batch_id` (index with the person); migration 20261214101500_cases__ag18_people_client.
Tests: `tests/check_ag18_people.ts`.
