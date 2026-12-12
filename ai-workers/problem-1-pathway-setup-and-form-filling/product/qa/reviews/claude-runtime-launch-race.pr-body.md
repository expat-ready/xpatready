Title: runtime: FORMS-LAUNCH-RACE — the losing launch of two concurrent launches answers "Being mapped in …"

**FORMS-LAUNCH-RACE** (BACKLOG "CI cost and the private switch", P-1004 (1) fix flaky suites; #6543 parts (19), run 48934563717). Runtime lane, `api/src/ai.ts` launch only. No migration, no shared contract (the plan's API answer is unchanged). Live AI off, US$0.

Item: none (a flaky-suite fix row; `task-spec.py` has no Release 1 row for it)

## What and why
On CI, `check_forms_f3a1c.ts` C3.1 round 1 sometimes got "The work changed since you reviewed it …" (409) for the losing one of two launches of the same file, where the test (and BR-7) expect "Being mapped in …". Cause: `launch()` re-plans before its transaction. When the loser re-plans **after** the winner has committed, its target is now "skip: being mapped elsewhere", so the plan hash no longer matches and the generic refusal fires before the in-transaction file-lock guard (`guardDrafts`, which gives the "Being mapped in" words) is reached. Locally the loser nearly always re-plans first (80 of 80 concurrent rounds hit the guard), so it only showed under CI load.

Fix (`refuseChangedPlan` in `api/src/ai.ts`): on a hash mismatch, the launch re-plans leaving out the newest draft steps of the same file in **other** combinations that now block it (newest first, at most 3 re-plans; `plan()` takes an internal `ignoreJobs` set, `mappingIndex` the same). If one of those matches the plan the person reviewed, the only change was another launch of the same file: the refusal is that target's own "Being mapped in <combination>: …" words (409). Any other change, or a mix, keeps "The work changed …" (409), word for word as before (now one `WORK_CHANGED` constant, the same text as `web/src/components/ai-launch.tsx`). Nothing is queued in either case. The extra re-plans run only on the refusal path.

Duplicate check: searched `BACKLOG*.md` (and `history/BACKLOG-done-*.md`), open PRs and branches (titles and bodies for FORMS-LAUNCH-RACE, "launch race", "work changed"), `qa/BUGS.md` and main's `api/src/ai.ts`; none. #5685 (SCAN-MULTIPART) and the SCAN-ON-STORE row touch scanning, not this file.

## Done when
Done when: C3.1 (`check_forms_f3a1c.ts`) passes 20 runs in a row on a fresh isolated copy; both 409 words covered by a test. Stop after 3 tries (1 used).

* **20 in a row, each on a fresh isolated copy** (`isolated.sh runtime_lrace 4431 start STUDIO_HOLD_QUEUE=1`, the suite, stop; a fresh copy each run because the suite's first step loads the demo, which refuses a second load): runs 1-20 all `exit 0`, `35/35 passed`.
* **Both 409 words, two new fail-first steps** in `check_forms_f3a1c.ts`, made step by step (no timing luck):
  * `PASS  C3.1: FORMS-LAUNCH-RACE fail case: a launch whose plan was reviewed before the same file was queued elsewhere: 409 "Being mapped in Visitor visa …", never "The work changed"; one job`
  * `PASS  C3.1: FORMS-LAUNCH-RACE fail case: queued elsewhere and another change to the plan (its IMM 5257 queued): 409 "The work changed …", nothing queued` (exact text compared)
* **Fail first:** the same suite with main's `ai.ts` (this branch's test): `34/35`, exit 1: `FAIL … [201,409,"The work changed since you reviewed it (a source, a draft or a running step changed). Review the updated plan, then start again."]`.

Mutation: `refuseChangedPlan` reduced to its last line (`fail(WORK_CHANGED, …)`, main's behaviour) → the first FORMS-LAUNCH-RACE step fails (`34/35`, run above); the "work changed" step keeps the counterfactual honest (a launch whose plan also changed in its own scope is never told "Being mapped in").

Explainer: not applicable (no screen change; the launch panel shows the server's refusal words as before).

## Checks (on 9eb2ac18db)
* `run-suites.sh --changed origin/main..HEAD` selects ALL (621: `ai.ts` is a shared file), so per `/next` §4 the suites of the touched code ran by their usage lines: `run-suites.sh --only "check_forms_f3a1c.ts check_ai_launch_paths.ts check_ai_orchestration.ts check_cost_override.ts check_forms_slice2.ts check_forms_c118_acceptance.ts check_forms_p80_guard.ts check_qa163_listed_form_saved.ts check_screen02_slice2.ts"` → **exit 0** (35/35, 44/44, 22/22, 72/0, 41/41, 22/0, 44/0, 12/12, 56/0). The PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413 → 413); `typecheck.mjs` exit 0 (no new type errors).
* Walk: no screen changes; the refusal reaches the AI launch panel as any 409 does (`ai-launch.tsx` shows the message and re-plans).

On the demo: nothing to see unless two people start the same form's AI draft in two combinations at the same moment: the second now reads "Being mapped in <combination>: the AI draft is queued …" instead of "The work changed …".

Docs read: none (no new library API)

## Review
* Round 1 at f1e0e80f53 (whole head, fresh `screen-reviewer`): **Approve**, 0 Important, 2 Nit, 1 Pre-existing (`qa/reviews/claude-runtime-launch-race.review.md`). It ran the suite on 4 fresh copies of its own (35/35 each) and checked that `ignoreJobs` cannot come from a client, the API answer is unchanged, and the re-plans call no model. No breaker: no screen, money, permission or schema change.
  * Nit 1: the bound of 3 re-plans counts blocking jobs, not launches, so a loser whose rival queued more than 3 of the same files still reads "The work changed …" (it is still refused, and nothing is queued). Not fixed here; the row is about the two-launch race in C3.1. Follow-up if wanted: leave out one whole batch (`batchId`) at a time.
  * Nit 2: the loser reads one of two "Being mapped in …" texts depending on timing (the plan's "the AI draft is queued …" or the guard's "… started a moment ago …"). Both meet the row. Left as is.
  * Pre-existing: two launches of the same source in the same combination still give "The work changed" (no "elsewhere" target). This was the same before this PR and is outside this row.

## Questions
Question for the tech lead: should review Nit 1 (bound by batch, not by job) and the Pre-existing finding (same source, same combination) become X-rows? My recommendation: no for now. Both still refuse and queue nothing; only the words differ.

Context share: about 35%. Cost: US$0.
