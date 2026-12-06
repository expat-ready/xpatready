Title: runtime: QA-882..884 (R1.10, PF-28) — one 422 names every field on the switch, setting, maintenance and tasks-bulk doors; plain words; the console's templates answer 404 for an unknown key before the body

**Touch list (the files the faults name), first:**
* QA-882 (a) `studio/api/src/platform/switches/routes.ts`, `studio/api/src/platform/switches/service.ts`
* QA-882 (b) `studio/api/src/platform/platform-settings/service.ts`
* QA-882 (c), QA-883 (a) `studio/api/src/platform/maintenance/state.ts`
* QA-883 (b) `studio/api/src/platform/tasks/bulk.ts`
* QA-883 (c) `studio/ports/metrics.ts` (the message of `MetricKey` only; no shape change)
* QA-884 `studio/api/src/platform/messages/platform-templates/service.ts`
* The fail test `studio/tests/check_qa882_884_fields.ts`, the module-card row `studio/api/src/platform/MODULE.rows/QA-882.md`, and these records (`product/qa/reviews/claude-runtime-qa882-884.*`).

No migration. Shared contract: only `ports/metrics.ts`'s error words for a malformed metric key.

Duplicate check: searched open PRs (files of every open non-queue PR against the touch list, 14:39 and 14:47 IST, again before the final push), `BACKLOG*.md` (no QA-882 row on main yet: the Lead adds it, RESUME-ON-NEW-ACCOUNT item 8), `qa/BUGS.md` on #5339's branch (QA-882, QA-883, QA-884 are the rows fixed here) and main's code; none.

## What and why
Walk j_10 W2/W3 (nightly QA-N6, #5339) stays red only on these product faults. Lead 38 ruled (b) on #5339 (07:30Z): one runtime row, QA-882..884. PF-28 (R1.10) asks that one 422 name every field in plain words, and that a bad path key be the one not-found before any field error.
* **QA-882 (a)** `POST /api/system/switches/:key`: `@SystemReason()` had no body schema, so a call with no reason was answered naming only `reason`. Now `@SystemReason(SetBody)`, as maintenance does: an unknown field, a wrong-type `on` or a 20,001-character `on` is named with the reason.
* **QA-882 (b)** `PUT /api/system/platform-settings/:key`: `value` was checked against the key's own schema only once `expectedVersion` and `reason` passed. Now it is checked with them, in the same 422.
* **QA-882 (c)** `POST /api/system/maintenance`: a message's length and characters were checked only when `on` was true. Now they are checked on every call (that turning on needs both messages stays as it was). One change for callers: a message over 500 characters sent while turning off is now refused. The console never sends messages then.
* **QA-883 (a)** `estimatedEnd` is `nullable()`, not a union with `null`: a wrong type gets words ("This must be text."), not "Invalid input".
* **QA-883 (b)** `POST /api/platform/tasks/bulk`: "Invalid discriminator value…" and nothing else. Now the field pre-check and the chosen action's schema are read together and refused once, `action` in words ("Choose what to do: reassign, reprioritise, reschedule, complete or archive."), and `ids` and the action's own fields named with it.
* **QA-883 (c)** `POST /api/platform/reports/export`: "a metric key is reports.<area>.<name>…" is now "Choose one of the report's metrics." (The bug row named screens as a best guess for (c); the Lead put it in this row.)
* **QA-884** `/api/system/templates/:key/{draft,publish,rollback}`: the body was parsed before the catalogue lookup. Now the key is looked up first (one read, reused for the channel check). A key not in the catalogue, longer than 120 characters or holding a control character is the one 404 before the body. Order: 401/403, then 404, then 422.

## Plan
1. Read the bug rows and qa's walk (what each probe sends) — done. 2. One fail test per fault, with a control beside each — done. 3. Fixes — done. 4. Touched suites, PF-28's own check, qa's j_10 run on a copy — done. 5. Reviewer, then a diff-only re-review — done (Approve). 6. Push with this body; the App opens the PR as a draft.

## Done when; stop after 3 tries per fault
`tests/check_qa882_884_fields.ts` passes on a fresh isolated copy, each fault's line failing on main:
* QA-882 (a): "switch, an unknown field with no reason: one 422 names both…" and "a 20,001-character `on`…"
* QA-882 (b): "setting, a wrong `value` with no expectedVersion…" and "`value` of the wrong type alone…"
* QA-882 (c): "maintenance, a 20,001-character English message alone…"
* QA-883 (a): "maintenance, estimatedEnd of the wrong type…"; (b) "tasks bulk, {}…", "a wrong `ids` with no action…", "a wrong action alone…", "reprioritise with a bad id and no priority…"; (c) "reports export, a malformed metric…"
* QA-884: "PUT templates/:key/draft…", "POST …/publish…", "POST …/rollback…"
Plus walk j_10 W2 platform with no probe of these routes failing as ruled (qa re-runs it, below). Tries used: 1 for each fault; 2 for QA-883 (b) (review r1 I1).

## Checks and results
* `tests/check_qa882_884_fields.ts`: **main 4021e1d: 6/18** (all 12 fault lines FAIL, all 6 controls PASS, exit 1); **5dae1b77: 20/20** (exit 0), each on a fresh isolated copy started and stopped in the same command.
* Mutation: all fixes reverted (main 4021e1d) → every fault line FAILs and the 6 controls PASS (exit 1). Round-1 head 6e418dd (bulk pre-check only) → the two lines added for review r1 I1 fail (the reviewer checked this by reading the code).
* Suites of the touched files, all exit 0: `check_pf21d_switch` 20/20, `check_pf115_registry` 26/26, `check_pf115_security_contract` 21/21, `check_pf113_maintenance` 40/40, `check_pf120_templates` 32/32, `check_tk3_task_queues` 32/32 and `check_tk3c_task_part2c` 27/27 (both again on 5dae1b77), `check_pfr2fo_metrics` 43/43, `check_fo7r3_exports` 49/49, `check_pf28_inputs` 51/51 on its own copy. (`run-suites.sh --changed` chose 527 suites, the shared-contract case; per `/next` §4 only the touched files' suites ran here, and the PR's check runs the rest.)
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413 (exit 0); type check exit 0; `pr-body-check.py` PASS.
* `module-cards.py pr`: its only FAIL is `api/src/MODULE.cases.md: 41 lines, over 40`, which main fails the same way (pre-existing, not this branch).
* qa's walk j_10 (#5339's `j_10.ts` and allow-list, overlaid locally and not committed) on a copy of 6e418dd: no probe of the switch, setting, maintenance, tasks-bulk or reports-export routes is in W2 platform or W3 any more. Still red, and not in this row:
  * **templates (walk data, for qa):** W2 platform has 17 probes on the 3 templates routes, and W3 7, all answering 404. On a fresh copy `plat_template_catalogue` is empty, so the walk's `REAL[":systemTemplateKey"]` falls back to `sales.lead.acknowledgement`, which is not in the catalogue. QA-884 makes that the one 404 the row asks for. The walk needs a real catalogue entry (seed one, as this PR's test does through `POST /api/system/templates`).
  * Other routes not named by QA-882..884: W2 front-office `POST /api/front-office/me/calendar/connect/:provider missing → 404`; W3 `GET /api/public/calendar/callback ?… → 200`; W5 `ALL /api/runtime/cases/:id/lead-assessment id:id → 405`.
* Walk like a person at 1440 px: not applicable (API input checks only, no screen changes; the console pages send the same good bodies as before, shown by the controls).
* Breaker: not run. No screen, money, permission or schema change; the permission order on the templates doors was checked by the reviewer.

## Review
* Round 1 (6e418ddc0ff22a21cd724df89a26899abc076ca7): Changes. 1 Important (I1: the bulk pre-check hid the action's own required fields), 1 Nit, 4 Pre-existing. `product/qa/reviews/claude-runtime-qa882-884.review-r1.md`. I1 and the Nit were fixed in 5dae1b77, with two fail lines.
* Round 2, diff only since 6e418ddc (5dae1b774f3955b8f784cf78834f65a931dfa35c): Approve, 0 Important. `…review-r2.md`.
* Pre-existing, for later rows (not fixed here): r1 #3 maintenance: a wrong-type field skips the "both messages when on" refinement; #4 an unknown, well-shaped switch key answers 422 before 404 when the reason is missing; #5 the templates owner-only 403 comes after a body 422 (now a one-line move); #6 `http/input.ts` "This must be a object.".

Card: `api-platform` row added, `MODULE.rows/QA-882.md`.
Docs read: none (no new library API; zod 4.6.7 `nullable`, `custom`, `safeParse` as used elsewhere in this code).
On the demo: nothing visible changes. Try `POST /api/platform/tasks/bulk` with `{}` as an Owner: the answer names `action` in words and `ids`.
Cost: US$0. Context share: about 45%.

## Questions for the tech lead
1. **j_10 templates probes:** QA-884's 404 meets a walk whose template key is not in an empty catalogue. I recommend qa seeds one catalogue entry in j_10 (W2/W3 `REAL[":systemTemplateKey"]`) on #5339's W2 part. Otherwise W2 platform stays red on 17 probes that are now right.
2. Round-2 Approve names 5dae1b77. The commit after it adds only this body, the comment lines, the round-2 review and the module-card row (no code). Please take that Approve for the head, or allow a diff-only round 3 on it.
