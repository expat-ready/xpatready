# AUD-1c part 2 (R1.97, the audit-chain checker): break report

Breaker, 3 Dec 2026, against `ec46ca44424151766e8b1134a7da7931db221612` (studio code identical at branch head 00fe0b934). No screen. Scratch database `xr_breaker_aud1c2_*` on 127.0.0.1:54329 (every migration applied with `psql -f`, as `tests/check_aud1c_checker.ts` does), dropped at the end; :4400 not touched. The checker was driven by tsx scripts in `/tmp/claude-0/breaker/` (`a.mts` to `e.mts`) with `fakeAlerts()` and with the real `LogAlerts`, as the owner and through the real wiring (xr_app → `WalledPool` → `asJob` → xr_staff_bypass). Each tamper was made as the owner with `session_replication_role = replica`. A "recomputed" rewrite sets `prev_hash`/`entry_hash` again with `sha256(prev_hash || aud_event_canonical(e))`.

## Findings

**B1 (Major). A whole chain deleted is never reported.** Repro: `write(f, 4)`, run incremental, then `delete from audit_event where chain_key = f`, then run incremental and full. Expected: a `head` break for f, seq 1 to 4, one alert. Actual: `broken: []` from both runs, no alert, and the state row still says `intact = true, last_seq = 4`. `run()` loops only over `chainKeys()` (`checker.ts:62-64`), which are the keys still found in `audit_event`. A chain with a state row but no lines is never looked at. This is the simplest possible tamper: delete a firm's whole trail. ('platform' is partly protected because each run writes its own bypass line, which restarts the chain at seq 1, and the head check then catches it.)

**B2 (Major). The weekly full pass ignores the stored anchor, so it hides truncations and recomputed rewrites, including ones already alerted.** `check()` with mode `full` calls `verifyChain` from seq 1 and never compares the result with the stored `last_seq`/`last_hash` (`checker.ts:82`). When that pass is intact, `save` overwrites the state and clears `from_seq` and `alerted_from` (`checker.ts:108-113`).
- Lines 4 and 5 of 5 deleted, then the full pass runs before any incremental run. Expected: a `head` break. Actual: intact, `last_seq` moves back to 3, no alert ever.
- Lines 3 to 5 rewritten with recomputed hashes, then the full pass runs first. Expected: a `hash` break at the anchor (seq 5). Actual: intact, no alert ever.
- When the incremental run does come first, it alerts once (`head` 4-5 or `hash` 5). The next full pass then turns the chain back to intact: the break disappears from `aud_chain_check` and `audit.chain_verify_ok` goes back to 1.
- verify.ts says part 2 "keeps the last seq it verified per chain and reports a head that went back". The full pass undoes exactly that. The gap is the time between the last 30-minute run and 03:17 on Sunday, so it is short, but the clearing of an alerted break happens every week.

**B3 (Major). After a failed alert, the job's retry never raises it.** Repro: a break, then an incremental run whose AlertPort throws. The run throws and the claim is undone (`alerted_from = null`). Then two more incremental runs (the pg-boss retry runs the same incremental handler). Actual: 0 alerts. The state is already `intact = false`, so `checker.ts:66` skips the chain ("known") and never reaches `alertOnce`. The break is only paged at the weekly full pass, up to 7 days later. The test K8 hides this: its "retry" is `checker.run("full")` (`tests/check_aud1c_checker.ts:143`), not the incremental run the job would actually retry. The feature header says "throws, so pg-boss retries it", but that retry does nothing.

**B4 (Major). A full and an incremental run at the same time alert twice for one break, and the break vanishes in between.** Nothing serialises the two queues: there is no advisory lock, the runs do not use a snapshot, and the incremental run uses the states it read at its start. Repro: change seq 2 of a 4-line chain, then `Promise.all([full, incremental])`. In 19 of 20 tries, the full pass saves the break and alerts, and then the stale incremental run (anchor at seq 4 still good) saves intact, which clears `from_seq` and `alerted_from`. The chain then reads intact (metric 1) until the next Sunday, when the same break is alerted again (2 alerts for one break). This can happen in practice: the full queue's pg-boss expiry is 15 minutes (`pgboss-jobs.ts:48`), and a long full pass at 03:17 overlaps the 03:30 incremental run or its own retry. Two incremental runs at once held (one alert).

**B5 (Major). One malformed `chain_key` row makes every run throw, which blinds every chain after it.** Repro: change one line's `chain_key` to `0-poison` (or an uppercase uuid, or `zzzz-junk`). `save` hits `aud_chain_check_facts_set` (23514) and the run throws in the middle of the loop (`checker.ts:64`). Chains sorted after the bad key are never checked: a recomputed-free tamper on another firm's anchor got no alert from either the incremental or the full run. The unsealed check and the metric are never reached either. Every later run throws the same way. The only signal left is the absent metric, and its alarm (PF-23c, the cloud log alarms) is "not built" in BACKLOG. The trigger never writes such a key (firm_id and workspace_id are `uuid`, so the keys are always lowercase canonical), which means this needs an owner tamper. The tamper costs one row, though, and it switches off the checker for every chain.

**B6 (Minor). A false alert from the real demo reset racing the checker.** The checker reads the anchor and the new lines as separate statements, with no common snapshot. Repro: the checker query that reads the anchor was wrapped so that the reset ran right after it: the demo reset transaction (`set_config('app.audit_sample_reset','on',true)`, delete the demo workspace's lines, as in `demo.ts:565`) committed, then 15 new Sample lines were written. Actual: `sample:<ws>` broken with `link` at seq 14-15, and one `audit_chain_break` raised. Because incremental runs skip a known break, the metric stays 0 on every 30-minute run until Sunday's full pass. The same kind of race can happen across `verifyChain`'s 5000-line pages in the full pass. It needs a narrow timing window. A plain reset between runs, with a shorter or longer new chain, held.

**B7 (Minor). A seq above 2^53 stops every alert for that chain and every full pass after it.** Repro: set the head line's seq to 9007199254740993. `Number(o.toSeq)` (`checker.ts:129`) is not a safe integer, so zod's `.int()` refuses it ("Integers must be within the safe integer range"). `raise` throws and the claim is undone. The incremental retry then skips the chain (B3), and every full pass throws at that chain from then on (the same blinding as B5 for the chains sorted after it). This needs an owner tamper.

**B8 (Minor). A break that moves within 5 minutes is claimed but never paged.** With the real `LogAlerts`: an incremental run alerts seq 8. Then a full pass within `ALERT_REPEAT_MS` finds an earlier break at seq 2. `LogAlerts` returns `{ raised: false }` ("alert_repeat"), but `alertOnce` ignores that value and keeps `alerted_from = 2` (`checker.ts:123-134`). The earlier break is never paged on its own, so the page names the range 8-8, not 2.

**B9 (Minor). Any bypass use can rewrite the checker's state.** As `set role xr_staff_bypass`, this ran: `update aud_chain_check set intact = true, from_seq = null, reason = null, to_seq = null where not intact` and `update ... set last_seq = 0`. The schema comment says the table is "Written only by the checker", but the wall is the role, which every bypass use shares, not the checker's use. DELETE and TRUNCATE are refused (held).

**B10 (Minor, by design, noted). A Sample chain rewritten with recomputed hashes looks like a reset.** seq 2 of a 5-line `sample:` chain was changed and the hashes from there recomputed. Result: incremental and full both intact, no alert (`checker.ts:89`). This matches P-571 (1) (Sample chains restart after the demo reset). An unchanged anchor plus a longer chain could still be told apart from a reset if wanted.

## What held
- A change at the anchor (K5, and A5: the anchor deleted and a forged copy inserted with recomputed hashes) is a `hash` break with one alert. The anchor deleted with the head above it is a `gap` at that seq. The full pass reports the same seq (no second alert).
- A change to a line not yet verified, after the anchor, is a `hash` break with the right range (K3 shape). A line deleted before `last_seq` is missed by the incremental run (by design) and found by the full pass as a `gap` with one alert. A rewrite with recomputed hashes, or a deletion, of lines after the anchor that were never verified stays unseen. That is by design (verify.ts names AUD-2's export as the cover).
- Three incremental runs at once, and three full runs at once (K9), raise one alert between them.
- Walls through the real wiring: inside `asJob("platform.audit.chain_check"|"…chain_full")` the run works as xr_staff_bypass (it reads `audit_event` and runs `aud_event_canonical`). xr_app gets "permission denied for table aud_chain_check". `set role xr_data` is refused. PUBLIC has no grant. The bypass role cannot DELETE or TRUNCATE.
- The CHECK constraint accepts every key shape the trigger can write: `firm_id` and `workspace_id` are `uuid`, so `firm::text` and `'sample:'||ws::text` are always lowercase canonical, and every chain_key in the scratch trail matched. It refuses a broken row with no range.
- An alert's detail carries only rule, firmId (for a firm chain), entity, entityKey, fromSeq/toSeq or count. No summary text appeared in any alert or metric line. 'platform' and Sample chains carry no firmId.
- A plain demo reset between runs (the new chain shorter or longer) restarts the Sample chain with no alert. Unsealed lines alert once over several runs.

Breaker: Changes ec46ca44424151766e8b1134a7da7931db221612

## Round 2: `9e4cfc1de480b095aa542f9f42e9723a1b465cf6`

I ran the same scripts again, plus `/tmp/claude-0/breaker/f.mts`, on a new scratch database (`xr_breaker_aud1c2r2_*`, dropped at the end).

**Fixed and held**
- **B1:** a firm chain with every line deleted is now a `head` break from seq 1, with one alert. Moving a firm's lines under a gone `sample:<uuid>` key gives the same result, so the gone-workspace filter hides no firm chain.
- **B2, truncation:** a truncation reached first by the full pass is a `head` break with one alert, and it stays broken.
- **B2, rewrite:** a recomputed rewrite reached first by the full pass is a `hash` break at the anchor.
- **B3:** after a failed alert, the next incremental run raises it, once.
- **B4:** 20 out of 20 `full || incremental` races kept the break, with one alert.
- **B5:** a bad key is caught per chain, the run goes on, and the metric is 0.
- **B7:** a seq above 2^53 alerts once, capped.
- **B8:** with `LogAlerts` on a fake clock, the earlier break is paged after the 5-minute repeat window (pages for seq 8, then seq 2).

**R2-1 (Major). B4 is fixed in one direction only. A full pass still writes intact over an incremental run's newer break.** Only the incremental run's intact upsert is conditional; the full pass's intact upsert (`checker.ts:142-147`) is not.
- Repro: I hooked the full pass right after it read firm f whole. At that point I changed seq 5 (the anchor) and ran an incremental run. That run saved `hash` at 5 and alerted.
- The full pass then saved what it had read before: intact, with `from_seq` and `alerted_from` cleared. The metric went back to 1.
- The next incremental run found the anchor changed and alerted again. Result: 2 alerts for one break, and the break was hidden in between.
- This needs a tamper while the full pass is reading that chain, with an incremental run in that same window (the 03:17 full pass overlapping the 03:30 run).

**R2-2 (Major). A `head` break that never heals stops the rest of the chain being checked again.** Repro: delete the last line of a 6-line firm chain. The incremental run alerts `head` 6. Then:
- change seq 2,
- append 2 lines and change the new seq 7,
- run full, incremental, full.

Actual: still only `head` 6, with 1 alert. The incremental run skips a known break, and the full pass returns early at `checker.ts:109` without reading anything. So nothing written to, or changed in, that firm's chain after its first truncation is ever checked again. For the other reasons (`hash`, `gap`, `link`), the full pass still rereads from seq 1 and alerts a new break further back.

**R2-3 (Minor, rest of B2). An alerted `hash` break at the anchor still heals.** The full pass reads the anchor only when the row is intact (`checker.ts:115`). Repro: change seq 3, recompute the hashes through the head, and run incremental. It reports `hash` 5 with one alert. The next full pass then verifies the rewritten chain from seq 1 as intact, clears the break, and the metric goes back to 1. The later incremental runs accept the forged hash as their anchor. The page was sent once, but the stored record of it is gone.

**R2-4 (Minor). A chain that cannot be checked is never alerted.** A line re-keyed to `Poison` is counted broken and logs `audit_chain_check_failed`, but raises no `audit_chain_break`. The only signal is the metric at 0, and its alarm (PF-23c, the cloud log alarms) is not built.

**R2-5 (Minor). The unsealed alert is now claimed by its count, so a lower count pages again.** Unsealed counts of 2, then 1, then 2 raised 3 alerts (`checker.ts:98`). For example, the demo reset deleting one unsealed demo line pages again.

B6, B9 and B10 are unchanged; the Lead accepted them as known limits.

Breaker: Changes 9e4cfc1de480b095aa542f9f42e9723a1b465cf6
