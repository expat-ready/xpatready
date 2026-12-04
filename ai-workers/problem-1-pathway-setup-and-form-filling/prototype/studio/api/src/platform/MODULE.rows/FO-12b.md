Entry points: `automation/engine.ts` (FO-12b): `endRuns(tx, firmId, runIds, reason)` (ends the named running runs, then `cancelJobs`), `editStep(firmId, key, position, patch, by)` with `StepEditShape` (subject, body, delay, mode; one `automation.step.edited` audit line, null when unknown)
Tables: autoRecipeStep, autoRun (written through those two)
Tests: tests/check_fo12b_recipes.ts
