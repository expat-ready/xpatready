**What and why.** One shard of `ci` (`parts (22)`) is red on every PR whose suites include `tests/check_demo_script.ts`. Its mutation "a Partial capability (R1.5) on scene 6" now passes instead of failing, because R1.5 became **Works** on main when https://github.com/expat-ready/xpatready/pull/6852 merged (13 Dec). The mutation depended on that capability's status today.

**Seen on:**
* https://github.com/expat-ready/xpatready/pull/6665's queue batch (run 49140205139, job `shard (22)`: "FAIL DEMO-SCRIPT mutation: a Partial capability (R1.5) on scene 6 fails the check — it passed"), which dequeued it;
* https://github.com/expat-ready/xpatready/pull/6741's head (`parts (22)`, the same line).

**Fix (test only):** the Partial mutation now judges against a copy of the statuses with R1.5 set to Partial (`new Map(caps).set("R1.5", "Partial")`). It never depends on a capability's status on main again. The script and the other five mutations are unchanged.

**Runs** (Node with tsx's loader, `prototype/studio`):
* this copy: **7 passed, 0 failed**;
* main 9675287ce's copy: **6 passed, 1 failed**, the same FAIL line as CI (the fail step).

It unblocks the queue (P-214). After it merges, https://github.com/expat-ready/xpatready/pull/6665 needs a requeue, because it left the queue on this failure. US$0.
