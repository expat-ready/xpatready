# RESET-CASE-CLIENT: lines for the Lead (a lane does not post Reviewer lines, P-911)

Fresh reviewer (screen-reviewer agent, fresh context, did not build it), round 1 on 913b7b82402a1e7f7f8f7639aa010a9bf8ad9627: **Approve**, 0 Blocker, 0 Important, 3 Nit, 1 Pre-existing. Its own run of `check_d1_reset_to_six.ts` on the head, fresh copy: 26 passed, 0 failed, exit 0. Verified: only rows of a gone workspace are read and deleted (one filter on both); the only foreign keys into case_client (runtime_case x2, corp_employer_location, all RESTRICT) are skipped, never tripped; `platform.demo.reset` is an existing use, not nested; touchFirm per firm and touchPlatform with a step for a firm-less row are fail-closed (a failed line rolls back the delete); the earlier `ws.forget()` is safe (`Workspace.id()` re-checks the cached id).

Reviewer: Approve 913b7b82402a1e7f7f8f7639aa010a9bf8ad9627

Nits (not fixed: the brief says no commit after the review; for a follow-up row if wanted):
1. demo.ts sweepOrphanClients: the firms are read, then the delete runs as a second statement; a client of another firm orphaned in between would be deleted without a line on its trail (microsecond window). Fix: `DELETE … RETURNING firm_id`, then touch exactly those firms, same transaction.
2. Wording: (a) the comment before the earlier `ws.forget()` and the PR body say it stops the catch-up's next write into the old workspace; `id()` already re-checks, so the sweep is what fixes it. (b) "left for a later reset" (demo.ts comment, PR body, MODULE.demo.rows/RESET-CASE-CLIENT.md): a blocking case or employer location is walled too, so no later reset clears it; read it as "left in place, never forced".
3. check_d1_reset_to_six.ts plants under the oldest platform firm (`order by created_at limit 1`) while its comment says a Sample firm's; selecting by the Sample firm's key is sturdier.

Pre-existing: case-clients/live.ts (FO-8 catch-up) can still write a client into the old workspace after the sweep (a tick that read the id before the delete), cleared by the next reset. PR body Question 1 recommends a later row (the catch-up checks its workspace still exists inside its transaction).

## Round 2 (Lead 3 on #7229, 15 Dec 16:08 IST)
The reset now holds FO-8's won-prospect poll during its deletes (the Pre-existing finding above: deterministic now), and check_pl2_golden prints every counted client row's workspace and creating actor. Nits 1-3 are fixed in the same commit: the orphan-client delete returns its firms and touches exactly those; the comments say "left in place, never forced" and credit the sweep, not the early forget; the d1 check plants under a Sample firm by its key. The `.approve` file above names round 1's 913b7b82. The Reviewer line for round 2's exact head goes in the hand-over comment, with no commit after the review (Lead 3's ruling).
