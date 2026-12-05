Reviewer: Block 098ab7cef1a1ca9f6594304f086e5a70ed3b05c4

Round 1 answers (review `screens/PF-118/review.md`: Changes; breaker `screens/PF-118/break-report.md`: Block). Fixed in 12f85c5615 and the next commit unless a reason is given:
* Breaker B1 / review I1 (trigger functions not run as xr_wall_reader; check_pf12_walls 109/1): fixed in 12f85c5615. The three trigger functions are SECURITY DEFINER, owned by xr_wall_reader, search_path pinned, inside the CREATE hand-over (as FO-14's). `check_pf12_walls.ts` 110/0.
* Breaker M1 / review I2 (a marker set during a PF-16 "now" change: Stripe charges, then our write is refused): fixed. Setting the marker takes PF-16's `plan-change:<firm>` try-lock (409 PLAN_CHANGE_IN_PROGRESS while a change is in flight); a change that starts after the marker reads it under that lock (409 DEMO_FIRM before billing). Fail case with the lock held.
* Breaker M2 / review I2 (an uncommitted paid-plan write and a marker both commit): fixed. The marker reads the firm's subscription FOR SHARE (in code and in the trigger), so it waits for the write and then refuses in words. Two-session fail case.
* Review I3 (the "every other path" check was a superuser UPDATE): fixed. Now through PF-15b's `PlanBookings.book()` (from $0 any paid plan is a raise: 409 PLAN_RAISE_NOT_BOOKED, plan unchanged) and as `xr_app` in the firm's own session (refused by the definer trigger).
* Breaker m1 (raising the Internal plan's price): fixed, trigger `platform_plan_demo_kept_free`, with a fail case.
* Breaker m2 (empty prices with a Stripe price counted as Internal): fixed, Internal now also needs no Stripe price (code and database), with a fail case.
* Breaker n1 (no step-up): not changed, reason: as PF-27's lock and unlock routes, which this follows; a written reason is required.
* Breaker n2 (rollback deletes every system/firm:edit grant): not changed, reason: this migration introduces the key; a later item seeding it rolls back after this one.
* Review N1 (placeholders): filled.
* Review N2 (FirmHealth.demo has no test): not changed, reason: the console's firm list needs PF-17's whole console app in the test; the flag is one read of the marker, checked by hand by the reviewer. Part 2 (the Business page) tests it on screen.
* Review P1 (graph.mjs misses template-string routes): pre-existing tool limit.

Reviewer: Block ed12c1dc41ebe709647085c0bb2e8483055ac9ff
Round-2 answers (screens/PF-118/review-r2.md):
* I3-r2: fixed in d214ac02f4: the booking case sets the firm's subscription to a trial (a booking then applies at once through PF-15b's trigger), expects platform_subscription_demo_paid, and PLAN_RAISE_NOT_BOOKED is gone from the check. Mutation: the trigger dropped → this case fails (21/4 with its neighbours).
* I4: fixed in d214ac02f4: DemoFirms.change takes plat_billing:<firm> first, as PF-27 (firm-lock/service.ts:58). New two-session fail case: a session holds the billing lock, updates the subscription, then the firm row while a marker waits; the sync commits and the marker answers 200. Mutation: the lock line removed → 500 (25/1). check_pf118_demo_marker 26/0.
* N3: not changed, reason: no runtime route reprices a plan (ops only); locking the plan row from the definer trigger would need a write grant on platform_plan for xr_wall_reader, more than this nit is worth.
* Note: the trial booking refused by the trigger reaches PF-15b's refusedBy unmapped (a 500 there, not words); PF-16's plan change answers 409 DEMO_FIRM first on the console path. Left to a later item: the guarantee (no paid plan for a marked firm) holds.

* Also: check_pf4s_system_signin's seeded-key list (DW4) gains system/firm:edit (Own, Adm), which this migration seeds (104/104).

Question for the tech lead: round 2 was the last round; I3-r2 and I4 are fixed at d214ac02f4. Please post `Lead allows round 3:` (or have a fresh reviewer review the whole head) so the reviewer can check d214ac02f499bc0f91147138b1dbc094805da4be.

Reviewer: Approve 82612950ff38a5865b6639a56ee551b19e2663d2
Round 3 (Lead 22 allowed it on #4954), diff-only from ed12c1dc41: 0 Important, 0 Nit, 0 Pre-existing (screens/PF-118/review-r3.md). I3-r2 and I4 fixed, N3's reason accepted, the PF-4s line matches the seed. check_pf118_demo_marker 26/0, check_pf4s_system_signin 104/104. This commit adds only review-r3.md and this line (records). Not marked ready (Lead 22).
Question for the tech lead (outside this diff, from the reviewer): a marked Demo firm on a trial whose Owner books a paid plan gets a bare 500 from PF-15b's booking (plan-booking.ts refusedBy does not map platform_subscription_demo_paid); the paid plan is still refused. Recommendation: a BACKLOG row to map it to 409 with words.

Reviewer: Approve 9c03277de4f28d3bfc43d278068d0932d3e4555c
Re-stamp review (one diff-only round, Lead 23's limit of 2): main merged at 67e557babd with no conflicts or hand edits; the migration re-stamped to 20261205022400_shared__pf118_demo_firm (CI migration-slots: after main's newest 20261204190000), SQL body unchanged, every reference renamed (screens/PF-118/review-restamp.md: 0 Important, 0 Nit). After the merge: check_pf118_demo_marker 26/0, check_pf4s_system_signin 104/104, pf12_walls 110/0, pf16_billing_rules 58/0, pf27_lock 28/0, typecheck 15 known 0 new; migration-slots PASS. This commit adds only review-restamp.md and these lines (records).
Question for the tech lead: PF-118 part 1 is approved at 9c03277de4 (code) and merges cleanly with main. Marking it ready was refused here, word for word: "Permission to use Bash with command cd /home/user/wt-pf118 && gh pr ready 4954 --repo expat-ready/xpatready 2>&1 has been denied." (no built-in browser in this session). Please mark #4954 ready and add `review: approved`. The three PRs' migrations are stamped in order (PF-117 022300, PF-118 022400, PF-119 022500), so any merge order keeps the others valid.
