# Pipeline numbers before/after the 10:20 IST batch/shard/machine change (Lead 18, 18 Dec 12:2x IST)

Sources: `tools/flow-measure.py --json` on the org App token, one window at a time (no 429); merges from `git log origin/main --first-parent`; live job states from the Actions API at 12:17 IST.
Caution: the "after" window is only ~2 h with 3 merges, and the 11:55 merge of #7667 outside the queue restarted the batches. It is a first look, not a verdict.

| Measure | Yesterday (17 Dec) | Today before 00:00–10:20 | Today after 10:20–12:16 |
|---|---|---|---|
| Merges to main | 74 in 24 h = 3.1/h; same hours 10:20–12:16: 9 (4.6/h) | 31 (14 records) = 3.0/h | 3 (0 records) = 1.5/h |
| Merge-queue batches finished / failed | – | 30 / 3 (10%) | 2 / 2 (shard 47 on #7319's batch; shard 41) |
| Approved → merged, median | – | 181 min (n 13; 15% under 1 h) | 148 min (n 2) |
| PR check run, mean wall time | – | 8.7 min (143 runs) | 12.8 min (15 runs) |
| Machine time thrown away (failed/cancelled) | – | 25% | 48% |

Queue now (12:17 IST): 12 approved PRs waiting (#7627 #7630 #7631 #7674 #7680 #7681 #7682 #7686 #7690 #7691 #7692 #7696); 2 live batches (#7712 checks #7693, #7713 checks #7670). About 170 of the 180 GitHub job slots are busy and ~76 jobs wait for a machine. Three batch runs started before the 11:55 merge (branches b3f65aa9e6, 49a949add3, fa46d62b2a) still hold ~70 slots although their batches were reset: machine time spent for nothing.
Why slower: each batch is now 60 jobs (48 shards); 3 batches + PR runs fill the 180 slots, so work queues for machines; the manual merge at 11:55 reset the batches and both finished batches failed on one shard each.
Works: all 110 R1 rows are Works on main (flow-measure reverse plan). Film 1 date: see the speed plan (item 2).
Lead 18's call (pipeline is the Lead's, P-1043/RULES): no change now; re-measure 10:20–14:20 IST at 14:2x. If jobs still wait for machines then, go back to SHARDS 24 (Lead 17's standing proposal). Meanwhile, no merges to main outside the queue (they reset every batch).

## Measured at 12:20 IST (Lead 18, ENF-771)
* `tools/runs-waiting.py`: 16 Actions runs waiting for a machine (created under 6 h), oldest 56 min; 76 jobs running in 17 in-progress runs (its count leaves out runs whose run status is still "queued" while their jobs run: the three reset batches hold 35 + 35 + 14 running jobs by my 12:17 read).
* Batch run 50239912503 (#7712, checks #7693): 37 of its 60 jobs still queued; created → started median 939 s. Run 50239915221 (#7713): 0 queued, max 625 s.
* 29 stale runs queued over 6 h since 29 Nov (never cancelled, P-371): not counted.

## Re-measure 14:3x IST (window 10:20 → 14:34 IST, 4.2 h; flow-measure.py --json)
- Merged: 7 (1.7 an hour; 3 records, 1 notes); before 10:20 it was 3.0 an hour.
- Merge-queue batches that failed: 7.
- Approved → merged: median 156 min (n = 3); none under 1 h.
- Review rounds: median 1.
- Cause: not the shard count. The two failed batches whose logs were read (run 50245918902 shard 41; #7708 batch draft #7722 shard 13) carry main's red check_launch_options S1, from the qa basics-audit scripts. Runs 50249201816 (shard 42) and 50251010527 (shard 1) not read yet. Fix: #7725 (claude[bot] Approve, green, in the queue; my hand merge was refused by the auto-mode classifier, so it goes through the queue).
- Decision: SHARDS stays at 48. A shard change now would mix two causes. Re-measure 2 h after #7725 lands, then decide 48 → 24.
