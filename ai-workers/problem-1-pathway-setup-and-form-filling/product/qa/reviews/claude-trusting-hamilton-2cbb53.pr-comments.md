# PR comments for branch claude/trusting-hamilton-2cbb53 (ALL-SCREENS-SWEEP, #6889) — the Lead posts these

Comment 1 (review round 1, screen-reviewer on the whole head: 4 Important, all fixed in round 2's head):

Reviewer: Changes 8e303edd4047aecd3cf6c51b31ba707cb0878a74

Comment 2 (review round 2, screen-reviewer, diff-only 8e303edd4..9cbbbac9d: the 4 Important fixed, 0 open; its own run at 9cbbbac9d: 158 routes × 5 roles, 9/9, exit 0). A later commit on this branch adds only records: screens/ALL-SCREENS-SWEEP/review.md, journey-test-reviewer-2026-12-13.md and this file; no code or test changed after 9cbbbac9d:

Reviewer: Approve 9cbbbac9debaeb37650ba546ee6da3748709deb0

Question for the tech lead (13 Dec ~18:20 UTC): `fast` failed on 356c4df17 at the flaky guard (LR-151): the sweep's settle loop polls with `waitForTimeout(100)` (a capped condition poll, not a fixed wait). The fix commit after it adds only a `Flaky-reason:` comment on that one line (no code change). A review of that diff is a third round: please post "Lead allows round 3:" for a diff-only review of the one line, or rule that a comment-only change needs none.

Note (13 Dec ~19:15 UTC): after 8a7646455 (which the Lead read), this branch carries Lead 7's Q4a answer only in `tests/sweep/route-access.ts`: wording in 36 `why` strings and one header comment, no logic; and (f8d5bead8) one comment line in `check_all_screens_sweep_browser.ts` reworded so it no longer names the nightly workflow file, which had made select-suites treat the sweep as a nightly-workflow suite and failed `fast` (check-select-suites.sh) on 8a7646455. It needs a "Lead read the diff: <new head>" line and an Approve on the new head through the founder desk.

For the Lead's records PR (the stop rule P-314: a lane does not change BACKLOG.md or product/tools/suite-times.tsv; both were taken back out of this branch):
1. `product/tools/suite-times.tsv` (Q2): insert after `check_b78_section_names.ts	1230`, with this header comment:
   # check_all_screens_sweep_browser.ts (ALL-SCREENS-SWEEP, #6889, Lead 7 on its Q2): 700 s, measured off GitHub (342-461 s alone,
   # 686 s beside other suites); not yet a batch row. Refresh it from a batch.
   check_all_screens_sweep_browser.ts	700
   Effect, simulated with run-suites.sh's own deal over the 1,080 units of a merge batch: the sweep is dealt first, onto part 1 of 24; part 1's estimated total becomes 1,529 s (700 s sweep plus 829 s of others), the longest estimated part, 28 s over the 1,501 s the others reach. Without the row it counts as 30 s and lands on part 9, whose real time would grow by about 11 min unseen.
2. `product/BACKLOG.md` (Q4b): a section "## Added 13 Dec (evidence lane, ALL-SCREENS-SWEEP #6889; Lead 7's answer to its Q4b)" with the standard 5-column header and this row:

| ALL-SCREENS-2CLIENT | evidence (tests only; US$0) | **The all-screens sweep adds a sixth role, Client B, who opens Client A's portal pages and every portal door for Client A's case.** `tests/check_all_screens_sweep_browser.ts` today opens only Client A's own case. Client B (CP1's Sample family already makes one: `cp1Family().B`) opens `/portal/sample-firm/cases/<Client A's case>`, and the sweep calls every `/api/portal/*` route that takes a case or item id with Client A's ids under Client B's session. | The sweep's new step: every such page shows the portal's not-found state, and every such door answers 404 (one answer for "not yours" and "no such", never 403 or the data), checked with a pass (Client A sees their own) and a fail (Client B gets 404) per door; mutation: one portal door's owner check removed fails the sweep; exit 0 on an isolated copy. Stop after 3 tries | Source: Lead 7 on #6889 (Q4b) · Dup: `check_cp1_portal_todo.ts` T4 and `check_cp1_stillneeded.ts` R1 prove the 404 for two doors at the API (not every door, not the screens); none for the rest · Touch: `tests/check_all_screens_sweep_browser.ts`, `tests/sweep/route-access.ts` · Waits on: #6889 merged · Size S |

