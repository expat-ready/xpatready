Title: runtime: QA371-LAST-STAGE-KEYS (C6.17, R1.80) — the route's last stage records its own key details while current (P-1019)

No migration; no shared contract changed (the stage record gains `key_details_editable`, beside `read_only`, in `api/src/case-stages.ts`; the web's local `StageRecord` type reads it).

## Explainer
What changed: on a multi-stage case, the last stage of the route (on the Sample route "Study, then work": the work permit) can now record its own key details while it is the current stage. Its panel shows **Edit key details**; "Work permit valid until" and the UCI are saved with the same checks as on a stage done before we started: a date must be a date, the UCI passes the release's own check and is also written as Client A's answer through the stage record, a stale version is refused, and an audit line says "(the route's last stage)".
Why: founder decision P-1019 (QA-371 second half). Before, the API refused key details on every current stage ("The current stage's key details are recorded when the next stage starts."), and the last stage never gets a next stage, so its "Work permit valid until" read "Not recorded" for good.
What could break: nothing else moves. A current stage that is not the last is refused with today's words and code (`not_done_before`); an ended stage is still kept as it was. Inside the lock the write now also checks the stage's state is unchanged (beside its version).

## What and why
Row QA371-LAST-STAGE-KEYS (BACKLOG on `claude/answers-rows-1214i`; Item R1.80; capability C6.17 A multi-stage case). Touches only `api/src/case-stages.ts` (`keyDetails`, `stage()`, a helper `isLastCurrent`), `web/src/runtime/stages.tsx` (the panel's footer), a new test, the web-runtime card fragment and `qa/built/QA371-LAST-STAGE-KEYS.md`. QA-371's first half (the "also the client's answer" words) is left as it stands in BUGS.md.

## Plan
1. `isLastCurrent(routeKey, stages, s)`: the case is on a route, the stage is CURRENT and no stage of the route has a higher `ord` (a one-stage case on no route is not a route's last stage).
2. `keyDetails`: refuse unless DONE_BEFORE or `isLastCurrent`; same parse, typed checks, same-every-stage check, version check under the lock (plus the state), same write, `writeSameEveryStage`, audit words naming which kind.
3. `stage()`: `key_details_editable` (DONE_BEFORE or the last current stage); the panel's **Edit key details** reads it instead of `state === "DONE_BEFORE"`.

## Done when; stop after 3 tries on any one failing check
Done when: `tests/check_qa371_last_stage_keys.ts` passes on a fresh isolated copy, main's `keyDetails` fails it, and C6.17's suites stay green.
* **QA371L-1 fail** a CURRENT stage that is not the route's last is refused, 409 `not_done_before`, today's words exactly; nothing written.
* **QA371L-2 pass** after Start next stage the work permit stage's record has `key_details_editable: true`; the ended study stage's `false`.
* **QA371L-3 fail** text in the date is a 400 on `key_details.stage.permit_valid_until`; nothing written.
* **QA371L-4 pass** the CURRENT last stage records "Work permit valid until" and the UCI (200); the UCI is Client A's one current answer (channel stage_record); the date is not an answer; one audit line "(the route's last stage)".
* **QA371L-5 fail** a stale version is a 409 `stale`; the recorded date stays.
* **QA371L-6 fail** the ended study stage is still refused (409 `not_done_before`).
* **QA371L-7 pass** (panel, 1440 px) the work permit stage's panel: Edit key details, type 8 Jul 2028, Save; that date reads on the panel ("Work permit valid until 8 Jul 2028"), never "Not recorded" or the earlier value.
* **QA371L-8 fail** (panel) the ended stage's panel offers no edit.
* **QA371L-9 fail** the current stage of a case on no route (one stage) is still refused, 409 `not_done_before`, today's words; its version stays; no audit line.

Mutation: case-stages.ts keyDetails with main's refusal put back (`if (s!.state !== "DONE_BEFORE")`) -> QA371L-4 (×3), QA371L-5, QA371L-7 fail; 6/12 (exit 1)
Mutation: case-stages.ts isLastCurrent without the route check (round 1's code) -> QA371L-9 and the audit-count line fail; 12/14 (exit 1)

Tries: 2 of 3 on the new test at round 1 (try 1: 9/11, the test's own chip locator matched "Pass with a reason…", and an empty-cell read; both test fixes, no code change).

## Checks
* `tsx studio/tests/check_qa371_last_stage_keys.ts` on a fresh isolated copy (`isolated.sh runtime_lastkeys 4452`): 14/14, exit 0 (round 2 head); 12/12 at round 1.
* Mutation above: 6/12, exit 1, then restored.
* `acceptance/C6.17.test.ts` (same copy): 47/47, exit 0 (round 1 and again after the round 1 fixes). `tests/check_c617_stages.ts`: 32/32, exit 0. `tests/check_c617_stages_browser.ts` (copy `runtime_lk_b` 4446, `PLATFORM_IDENTITY=local`): 42/42, exit 0.
* `tests/qa/check_qa371_current_stage_uci_words.ts`: unchanged (the row says so); it is qa's fail-until-fixed check for QA-371's first half, left open by this row: exit 1 (crash at its own `getByRole("button", { name: /Current/ })`, which also matches the "Pass with a reason…" buttons; nothing in this PR touches it).
* `typecheck.mjs` (12 GB heap): PASS, no new type errors (api 15 known, web 0). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed` selected ALL (a shared API file): stopped; only the touched files' suites run here (above), the PR's checks run the rest.
* Walk at 1440 px: QA371L-7/8 walk the case officer's path (case → current stage chip → panel → Edit key details → Save → the ended stage's chip), headless.

## Review findings, each answered once
* **Reviewer round 1 on ff281bec5: Changes.**
* **Important (test: QA371L-7 read the panel before it refetched, so the API's earlier date passed): fixed in the next commit.** The test waits (loudly) for "8 Jul 2028", the date typed in the panel, and asserts "Work permit valid until 8 Jul 2028" with no "6 May 2028".
* **Nit (`isLastCurrent` was true for a one-stage case on no route: a save with no key details answered 200 and wrote an audit line "(the route's last stage)"): fixed in the next commit.** The rule needs the case's route. Fail test QA371L-9 plus the audit count; mutation above.

## Deviations (said, not silent)
* "Last stage" is read as "no stage of the case's route has a higher order", stricter than `nextOf`'s "no NOT_STARTED next stage", so a current stage is never treated as the last while any stage follows it.
* The panel reads a new `key_details_editable` from the API rather than working the rule out again in the browser.

## Questions
* For the tech lead: open #6921 (screens, MINOR-BATCH-S3, QA-371 first half) also changes `case-stages.ts` and `stages.tsx`. A trial merge of the two heads has no conflict, and the two fit: #6921 shows the client's answer on a current stage with none recorded; here, once the last stage records its own, the recorded value wins. Recommendation: let both go; whichever merges second is re-run on C6.17. Asking for the baton on these two files here.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only this row on claude/answers-rows-1214i), open PRs (#6921 touches QA-371's first half only, see Questions), main's code at 3bc0a01d7 (`isLastCurrent`, `key_details_editable`: none) and qa/BUGS.md (QA-371, this row's source); none.
Docs read: none (no new library API: Playwright locators as across `tests/`).
Cost: US$0 (no model call; AI off). Context share: about 30% of this session.
On the demo: http://localhost:4400 › a case on the study permit (configured checkpoint) › Start next stage › click the Work permit chip › Edit key details › type "Work permit valid until" › Save: the date reads on the panel.
Card: `web/src/runtime/MODULE.rows/QA371-LAST-STAGE-KEYS.md` (Tests and Entry points lines).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow9WnNKxa4NXVmc4bq
