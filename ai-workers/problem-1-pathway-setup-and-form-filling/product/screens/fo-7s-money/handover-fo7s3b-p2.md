# Hand-over: FO-7s3b part 2, the To move screen (R1.58)

Written 3 Dec 2026 ~17:2x IST by the runtime builder lane. This lane passed 60% of its context after #4722 and #4739, so it stops here, as Lead 7 ruled. Branch `claude/runtime-fo7s3b-tomove`, from `origin/main` at the time of writing. There is no code yet; the next lane starts at "Start here".

## Why this part
* R1.58's row in `qa/CAPABILITIES.md` is Partial (qa F, 3 Dec).
* The parts still missing were 1d, 2, 3 and FO-7m. Part 1d merged with #4739, so **part 2 is the first unbuilt part.**
* Without part 2, the "to move" clause has no screen on main, so R1.58 cannot reach Works.

## Duplicate check (3 Dec ~17:2x IST)
* Open PRs searched for "FO-7s3b" and "to move": none.
* `web/src/modules/client-money/`: no To move screen. `trust/move-to-case.tsx` is a different action (moving trust money to a case).
* `qa/BUGS.md`: nothing on To move.

## What is on main already (part 2 is screens only)
* **API**, `api/src/client-money/trust/to-move-routes.ts`, controller `api/front-office/money/trust/to-move`, every route `agent/payment:record`:
  * `GET /` returns the list, through `ToMove.list`;
  * `POST /batches` records "I moved these", through `ToMove.record`, which may ask first about an uncleared cheque (`askUncleared`);
  * `POST /batches/:id/undo` undoes a batch with a reason, through `ToMove.undo`.
* **Rules** (FO-7mv, FO-7t part 3): the tables `money_move_batch` and `money_move_line`, and the view `money_to_move`.
* **Concept:** `screens/fo-7s-money/concept-trust.md` line 18 onward, "**To move** (`/money/to-move`, `agent/payment:record`; FO-7t part 3)":
  * lines grouped per currency, with a total in each direction;
  * "I moved these" takes the bank-transfer date;
  * "Undo this batch" takes a reason (AG-6-73 r3, r6).
  * Board: `design/trust.html`.
  * Trust Yes adds Trust, To move and Monthly check to the menu (concept-trust.md line 45).

## Task spec (`python3 -I product/tools/task-spec.py FO-7s3b`), part 2's lines
The Done-when lines to build here, each with a pass and a fail, written to fail first:
* "I moved these" over lines in two currencies makes one batch per currency.
* An undone batch returns its lines to the list.
* A test lists every action on every trust page and finds only Pay from trust and Refund to client as ways out of trust (P-603). The To move page records a bank transfer that already happened, so it is not a third way out; say so in the PR.
* Keyboard; axe-core 0 serious; 375, 1024 and 1440 px.

**Touch:** `web/src/modules/client-money/to-move/*`, a route and menu link, and `tests/check_fo7s3b_tomove_browser.ts`, a new file in the shape of `check_fo7s3d_issue_browser.ts`: isolated copy, `PLATFORM_IDENTITY=local`, live AI off.

Sources: AG-6-73 (r3, r6), P-603, P-567. Figures are Sample; legal readings are "Unconfirmed: no counsel".

## Discipline (Lead 7, 3 Dec)
* Fail-first tests.
* The lane's own reviewer, plus the breaker, because this is money.
* A Copilot answers file in the branch.
* The PR body file in the last push, for the opener (`product/qa/reviews/<branch>.pr-body.md`; the lane cannot open PRs or comment).
* Never mark it ready while the reviewer says Changes.
* No `@claude review`.
* **The firm's day:** any date this screen checks, such as "the transfer date can't be in the future", is `localDate(firm zone, clock.now())`. Note: `to-move.ts:95/129` still compares with `dayOf` (UTC), which is on the Lead's UTC-day write-paths row. Do not fix it here unless the Lead says so.

## Lessons from #4722 and #4739 (this lane)
* The scratch Postgres on 127.0.0.1:54329 stops when the container restarts: run `bash product/tools/lane.sh setup` again.
* A worktree needs its own `lane.sh setup` (npm ci).
* Run DB suites with `--tsconfig api/tsconfig.json`.
* `check_fo7r_statement` S8 is a 300 ms limit that fails under load: run it alone before blaming the change.
* A push to a PR labelled `queued` is refused (B193): ask the Lead to dequeue it.

## Start here
1. `git fetch origin && git checkout claude/runtime-fo7s3b-tomove && git merge --no-edit origin/main` (no conflict expected).
2. Read `concept-trust.md` (To move) and `design/trust.html`.
3. Read `to-move.ts` (the list's and the batch's answers).
4. Write `tests/check_fo7s3b_tomove_browser.ts` and see it fail.
5. Build `web/src/modules/client-money/to-move/`.
