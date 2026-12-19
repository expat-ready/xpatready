Entry points: SE-5b (R1.80): `CheckpointContext.only` (steps 040, 070, 130 decide only that combination's own work) and `CheckpointContext.storedReading` (step 030 takes the committed, checksum-checked reading where no reader is installed), both set only by `Demo.loadProgramOnly`; the demo's checkpoint is unchanged.
Tests: tests/check_se5b_staging_visitor_visa.ts, tests/check_b104_checkpoint.ts
