# #5606 (CS-W4 part 3a): steps for the Lead (P-911: a lane cannot PATCH, label, mark ready or merge)

1. **Retitle #5606.** The qa PR opener's title is stale: `party` is out, and the suites have run. New title:
   `schema: R1.3 QA-897 CS-W4 part 3a — the four evidence tables walled, no-firm guard first`
2. **Post the staged line** (Lead 53 via Founder desk 4: fresh Opus reviewer, its own context, diff-only 6e3e36aef2..2a2fc80b78, 0 Important, 0 Nit. Part 3a's 5 code and migration files add and remove exactly the approved lines; the rest is main's merges and records):
Reviewer: Approve 2a2fc80b788f128fb95a57e6d8ab98372b3d6f8e
   The commit that stages this line changes only this file.
3. **Order:** #5534 merged. #5791 (FO-11) also stamps 20261207110000 (`20261207110000_shared__fo11_whatsapp`): whichever merges second re-dates (CI refuses a stamp equal to main's newest). Part 3c (#5721) holds 20261207120000, so a re-date of part 3a goes after the newest stamp on main and in #5721, not to 20261207120000.
4. **Batch run 47856209445 (with #5690, draft #5827) failed on shard 10 only; the cause is this part.** Post after the fresh review of the fix:
   `Batch failures covered: run 47856209445 — shard 10 check_c64_storage_api.ts, "C6.4 fail: a configuration person cannot request (403)" read 404 (failed twice): the configuration person works in no firm, so the request runs with none and part 3a's wall on checklist_line hides the line, 404 as for another firm's officer, before the role check; the test now expects 404 with that reason and checks the line stays not_requested (no product change, as C7.8-12 on #5534, Lead 50). #5690 (mailbox) touches no evidence table. Re-run: check_c64_storage_api 48/48 on the fix; the run's other shards were green.`
5. **Post the staged line** (fresh reviewer, its own context, diff-only 07b3296419..3833d464b8, 0 Important, 0 Nit: the configuration person (user-A) is in no firm, firmOfActor gives none, the route's line() reads the walled row as absent and answers 404 before reach()'s 403 and before any write; the new assertion is exact (404) and checks state not_requested through the owner; check_c64_storage_api 48/48, exit 0):
Reviewer: Approve 3833d464b8b35009d8a285a143f52e63b674f5b3
   The commit that stages this line changes only this file.
