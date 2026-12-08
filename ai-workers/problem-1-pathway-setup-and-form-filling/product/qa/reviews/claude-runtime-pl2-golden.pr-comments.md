## Round 3 (fresh diff-only reviewer) on 8bc64015d04ffdf45b3e1de2463e318ad21d904c, diff since 9e94edbb54797cd9967a0c88b360d4023faef9c8

0 Important, 1 Nit, 0 Pre-existing

What I checked:
* **Merge b407aeb171:** `git show --cc --format= b407aeb171` prints nothing, so it is a clean merge with no hand resolutions. Of this PR's files, only `tests/check_csw3_firm_scope.ts` changed through the merge. Those were main's own CS-W4 part 3b lines (runtime_case policy, partySearch), taken as they were. `git diff 9e94edbb 8bc64015 -- <PR files>` touches no other PR file, so the round-1-approved code (demo-golden-check.ts, demo-golden.ts, tools/demo-golden.sh, check_pl2_golden.ts, App.tsx) is the same as before.
* **demo-golden-check.ts as SETS_FIRM:** at the head, every case-table read and every front-office read or write runs inside `withFirm(firmId, …)`:
  * `sweepResidue` is wrapped whole (l.52).
  * The prospect and lead reads in `checkGolden` are inside `withFirm` (l.79).
  * The filing read runs per firm inside `withFirm(fid, …)`, with `firmId: fid` in the filter as well (l.92-93).
  * The only read outside is `firmIdByKey` on platform_firm, which is not a case table.
  * The file has no start-up, timer, queue or command-line entry. The NO_ENTRY regex does not match it, though that rule only binds PROVEN files.
  * The SETS_FIRM rule (`/\bwithFirm\(/`) holds, and the file is on no other list.
* **Counts:** I ran the census logic outside the test: the test's PROVEN and SETS_FIRM lists against `csw3-spike.sh census` at the head. Result: 68 files, 56 PROVEN, 12 SETS_FIRM, ALLOW 0, extra [], stale [], no duplicates, entered [], unset []. `api/src/demo-golden-check.ts` is on the census list. The 67 to 68 and 11 to 12 counts match the code.
* **Flaky-reason:** the line holds. `check_pl2_golden.ts` l.64-68 polls GET /api/demo/status every 3 s, only while the start answered 202, and stops at 900 000 ms (15 min). The next `ok` then FAILs unless the state is `done`. This is the same pattern as `check_ir2d_finished_documents.ts` l.27-30. `fetchOnce` (l.26) is `fetch().catch(() => fetch())`. fetch rejects only on a network error and never on an HTTP status, so the retry is one try, on a connection error only, as the line says.

Findings:
1. **Nit (record wording):** the census entry text is wrong at `tests/check_csw3_firm_scope.ts:1258`. The new SETS_FIRM entry ends "reads only", but `sweepResidue` in the same file also writes. It closes leads and marks prospects lost through the services, inside `withFirm`. Fix: say "reads, and sweeps walk residue through the services as the firm's Owner", or drop "reads only". This does not block.

Questions: none.

Reviewer: Approve 8bc64015d04ffdf45b3e1de2463e318ad21d904c
