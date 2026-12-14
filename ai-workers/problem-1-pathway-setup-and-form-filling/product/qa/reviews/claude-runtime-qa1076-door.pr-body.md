Title: runtime: QA1076-DOOR — a client in two firms gets the route's 403 on an item, filing or review path (QA-1076, GJ11)

migration (functions, grants and policies only; no table change).

A simulated client whose cases sit in two firms is now refused an officer-only step with the route's own 403 ("Only the case officer can do this."), not the door's 409 "More than one firm". This unblocks GJ11 (A form to an IRCC-ready PDF), whose C7.6 and C8.3 packs each passed alone but failed together on one copy (QA-1076). Item: R1.82.

## What and why
* **Cause:** the case side's door (`api/src/features/case-firm-door.ts` `doorFirm`) found a simulated client's firm from the case id in the path, else from *all* the client's cases (`case_firm_of_client`). Paths that name an item, a filing or a review round have no case id, so once the client had cases in two firms the door threw TwoFirms (409) before the handler's role refusal (403).
* **Fix, in the product, not the test data:** a client path naming `/runtime/items/:id`, `/runtime/filings/:id` or `/runtime/reviews/:id` runs as the firm of that row's case, exactly as a case id does (`CASE_IN_PATH`), but only when the client has a case in that firm (round 1's breaker Minor 1, below). The door falls back to the client's firms only when the path names none of these. A made-up id finds no firm, and the route answers as before (404).
* **Three narrow lookups:** migration `20261213010100_shared__qa1076_door_children` adds `case_lookup.case_firm_of_item`, `case_firm_of_filing` and `case_firm_of_review`, each `(id uuid, actor text)`. Each returns only the case's firm id (`runtime_case.firm_id`), and only when the client `actor` has a case in that firm. They are built like CS-W3 part 1's four: owner `xr_case_lookup`, SECURITY DEFINER, pinned search_path, EXECUTE to `xr_data` only. Each table read gets column grants `(id, case_id)` and a role-only policy `case_lookup_read`. `rollback.sql` sits beside the migration; nothing is stored, so nothing is lost.
* **Deviation from the row (said here):** the row's touch list named item and filing lookups only. C8.3's failing `clientRead` is `GET /runtime/reviews/:id`, so the review round needed the same lookup, or GJ11 could not pass in the C7.6-then-C8.3 order. The row also did not name the migration. The walls hide `filing` and `filing_item` rows while no firm is set, so the door can read them only through `case_lookup` functions, like the existing ones.
* **Round 1 → 2 (breaker Minor 1, reviewer Pre-existing 1 and Nit 2):** in round 1, a client whose cases are all in one firm got 403 on another firm's item or filing, where a made-up id gets 404. That showed the id exists, and before this PR the answer was 404. Fixed in 3d5cc7758f with the EXISTS clause above: a firm where the client has no case is never used, so the answer is 404 again. Check line 5 (user-Q, a client in one firm) pins it. The leak inside one firm, where an existing id gets 403 and a made-up one 404 because the handlers look the row up before the role check, was there before this PR. The reviewer suggests a later row: call `mayReach(actor, "officer")` before the lookup in each helper.
* **Staff are unchanged:** a staff member's firm still comes from their membership (`ofActor`). The Sample firm's officer still gets 404 on the solo firm's item, filing and review round.
* Role refusal first (IJ-3, P-606): this only changes which firm a local `x-actor` client request is tagged with. It is never a reason to let a request through.

## Plan
1. Lookups (migration) → 2. door reads them for client paths, limited to the client's own firms → 3. check `tests/qa/check_qa1076_client_two_firms.ts` → 4. GJ11 on one copy, both orders → 5. door suites (`check_csw3_firm_scope`, `check_bk3_client_browser`).

## Done when
* `tests/qa/check_qa1076_client_two_firms.ts`: user-P with cases in two firms gets 403 on print, ready, the officer-only item read and the review round read, in either firm. They still get 200 on their own client reads in each case's firm. Staff access is unchanged, and firm B's rows are 404 for firm A's staff.
* `run-gj.mjs GJ11` on one isolated copy from demo-golden.sh's reset passes all five packs in both orders (C7.6 before C8.3 and after).
* `check_bk3_client_browser` and `check_csw3_firm_scope` stay green.
* Stop after 3 tries on the same test, then "Question for the tech lead" on this PR.

Mutation: in `doorFirm`, return `look.ofClient(actor.id)` for item, filing and review paths (the old fall-through) → the check's 9 refusal lines answer 409 and fail (6/15 passed, run on this branch's copy at 72a910222). Mutation 2: the three lookups without the "client has a case in that firm" clause, applied to the copy's database → line 5 answers 403 on firm A's item and filing and fails (15/16). Restored: 16/16.

## Checks and results
On the code head 3d5cc7758f. After it, 36f231f66a only re-stamps the migration to 20261213010100 (after main's newest; folder rename and four name references, migration.sql unchanged). Every other commit is records only, under `product/qa/reviews/`. Each suite ran on its own fresh isolated copy, never :4400:
* After the re-stamp, 36f231f66a merged with origin/main: `check_qa1076_client_two_firms.ts` **16/16** and `check_csw3_firm_scope.ts` **166/166**, exit 0 (the builder's run and the fresh reviewer's).
* `tests/qa/check_qa1076_client_two_firms.ts`: **16 PASS 0 FAIL, exit 0** (the reviewer's own copy: 16/16 too).
* `run-gj.mjs GJ11`, pack order (C7.1, C7.2, C7.6, C8.3, C7.10-screen), one copy from demo-golden.sh's reset: **5/5 steps, 83 PASS 0 FAIL, exit 0** (reset exit 0; C7.1 12/0, C7.2 11/0, C7.6 27/0, C8.3 25/0, C7.10-screen 8/0).
* `run-gj.mjs GJ11`, other order (C8.3 before C7.6), one copy from the same reset: **5/5 steps, 83 PASS 0 FAIL, exit 0** (reset exit 0; C7.1 12/0, C7.2 11/0, C8.3 25/0, C7.6 27/0, C7.10-screen 8/0). The order was swapped in a working-tree copy of gj-packs.json for the run and restored at once, never committed.
* Earlier heads, same code path for user-P: pack order at 72a910222, 5/5, 83 PASS 0 FAIL, exit 0; other order at 3c446a5a8, 5/5, 83 PASS 0 FAIL, exit 0 (C8.3 25/0, then C7.6 27/0).
* `tests/check_csw3_firm_scope.ts`: **166 PASS 0 FAIL, exit 0**. DW8 now pins the nine lookups, their `(uuid, text)` signatures, column grants and the three new role-only policies. Before the DW8 update it was 162/165: the three DW8 lines listed the old six functions.
* `tests/check_bk3_client_browser.cjs`: **75 PASS 0 FAIL, exit 0** (at 72a910222; this round's change touches only item, filing and review paths, which BK-3 does not use).
* `npm run typecheck`: no new type errors (15 known, 0 new); eslint on the three changed TypeScript files: exit 0; `graph.mjs --check` exit 0; `count-any.mjs`: 413 at base 413; `pr-migration-stamp.sh`: PASS (renamed `shared__`, as the stamp check asks: it reads filing and review tables).
* `run-suites.sh --changed` selects ALL (a migration is a shared contract), so only the suites of the touched files ran here; the PR's full check runs the rest.
* Reviews: round 1 on 6b62b3172e, reviewer Approve (0 Important) and breaker (permissions) Approve (0 Blocker or Major, 1 Minor). Round 2, diff only 6b62b3172e..3d5cc7758f: reviewer Approve, 0 Important, 0 Nit. Fresh reviewer (REVIEW.md §6, Lead 18's ask) on the whole PR at 36f231f66a: Approve, 0 Important, 1 Nit, 1 Pre-existing (`product/qa/reviews/claude-runtime-qa1076-door.fresh-review.md`). Reports: `product/qa/reviews/claude-runtime-qa1076-door.{review,break-report}.md`.

Duplicate check: searched open PRs (`QA1076`, `QA-1076`: only #6564 IJ-3, which mentions this row in its own duplicate line), remote branches (`qa1076`: none), `BACKLOG*.md` (the QA1076-DOOR row only), `qa/BUGS.md` (QA-1076, the source) and main's code (`TwoFirms`: the door and its suite); none. Read on origin/main 880cefae76, 12 Dec ~17:3x IST.
Shared file: #6564 (IJ-3, labelled) also edits `case-firm-door.ts`, but in `sessionPerson` and `staffSessionRequired` and their import line. This PR changes `doorFirm`, `DoorLookups` and `dbLookups`, and the hunks do not overlap. Whichever merges second merges cleanly. The baton question is below.

Docs read: none (no new library API; the `$queryRaw` tagged template is used as the four lookups beside it use it).
Card unchanged: the frozen lines are untouched; `api/src/features/MODULE.rows/QA1076-DOOR.md` adds the test.

On the demo: nothing changes at :4400 for a person (the demo's client is in one firm). The demo copy was not touched.
Cost: US$0 (live AI off, no model call). Breaker: permissions (the row says so).

## Questions
* Question for the tech lead: #6564 holds `case-firm-door.ts` too, with no overlapping lines. My recommendation is to let both go in either order, with no baton hand-over.
* Question for the tech lead: does this close R1.82? I left out a `Completes:` line because the row is one part of the item. My recommendation: add `Completes: R1.82` once GJ11's `passing` flag is set by qa (gj-packs.json is qa's file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiT9MA2aT9fVxiEzsbP
