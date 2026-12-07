# IR-8 build: for the Lead (Lead 44)

* Staged: `Reviewer: Approve fe56ee12dd18f24096d88f8f3acfc1cc80d59b61` (fresh reviewer on the whole diff aa92108474..fe56ee12dd after the round limit, REVIEW.md §6; no "Lead allows round 3:" line was given). Commits after fe56ee12dd are records only (review.md, break-report.md, this file, the PR body).
* The PR stays unlabelled until you label it. Hold point: the concept says merge after R1.3's #5534; the walls card shows In progress either way (Question 1 on the PR).
* Open for you: Questions 1 to 4 in the PR body (merge timing vs #5534; per-task 60 s bound; m-4 copy change; a follow-up for breaker R4-1 and the fresh reviewer's F-N1 to F-N3).
* Live AI off, US$0, no priced button pressed. No forbidden path touched, no migration.

## Lead 46 (names gate; P-937): staged for the Lead

The Owner/Admin gate on table names is already in this PR. There is no code change and no new diff.

* **Server gate:** `api/src/platform/trust/service.ts:24` sets `NAMES_FOR = ["OWNER", "ADMIN"]`. At `:73`, `stillToWallNames` is added to the live answer only for those roles. Other roles get counts by area, shown as "Still to wall: N tables (case files)." (`web/src/modules/platform/trust/contract.ts:44`).
* **Cache:** the 10 s walls cache holds the names apart (`service.ts:60-61`), so a cached answer never passes them to another role.
* **Tests:**
  * `tests/check_ir8_trust.ts:170`: an Owner gets the names, and a Case Officer in the same 10 s window gets the cached counts without them.
  * `tests/check_ir8_trust.ts:173`: a Read-only person gets 200 without names.
  * `tests/check_ir8_trust_browser.ts:96`: a Case Officer sees no "See which".
  * Mutation M2 (names for every role) fails the suite, exit 1.
* **Verify now:** the build follows P-937's bounds and is firm side only (PR body).
* **For the Lead to post:** the diff since the Approve on 5211d95bc4b52db573986b06c235d01ccc3ad196 is app-code-empty; this commit adds only records. Staged:
  `Reviewer: Approve <this records-only head> (diff-only: no app change since 5211d95bc4; names gate exists, see above)`
* **PR state:** it stays unlabelled. Labelling and requeueing are the Lead's (P-936).

## For Lead 51 (Founder desk 3, 16:2x IST): CI fixes, head 162da58b4b0ed73971189d1ecfdee99d4d02591b
Sent here because local_5d40c2b0 is not reachable from this cloud session.
* **Merge:** fresh origin/main merged, no conflict. Three tries used: one run, one proof, one green run.
* **fast, queue rules (6 of 107 failed):** `check_ir8_trust_claims.ts` read qa's capability list, so `select-suites` tied that file to a suite and every qa verdict counted as code. The test now pins qa's statuses for the 15 rows the claims cite, as of 7 Dec. Queue rules pass 107/0; `check-select-suites` passes 101/0. This departs from the concept's live read, and the PR body names it.
* **part 12, QA-182:** "this box shows no result" now reads "no result is shown here". 8/8.
* **part 18, BK-2:** "See which" now shows a FoldArrow. 16/16.
* **part 12, IR-4 browser timeout:** the Trust link in My account adds one Tab stop before Home's content, and the test pressed Tab at most 40 times. Without the link the test passes 22/22, which proves the cause. The limit is now 60, and the test still checks that Set your hours is reached. 22/22.
* **Local run on the merged tree:**
  * ir4 22/22, qa182 8/8, bk2 16/16;
  * ir8_trust 41/0, ir8 browser 30/30, claims 10/0;
  * pf11s 32/32, pf12 111/0, csw4 37/0;
  * typecheck: no new errors; eslint clean.
* **Your call:** this changes app code after fresh reviewer 2's Approve on 0c3c74bec6, which was its round 2. A diff-only look needs your `Lead allows round 3:` line; otherwise I run a fresh reviewer on a4dfaa305c..162da58b4b.
* **PR state:** it stays unlabelled, and nothing is posted on GitHub.
