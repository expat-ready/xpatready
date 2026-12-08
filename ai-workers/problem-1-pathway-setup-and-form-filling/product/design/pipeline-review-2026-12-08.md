# Engineering pipeline review, night of 7 → 8 Dec (desk 4, 04:3x IST, measured)

Sources: GitHub Actions runs since 7 Dec 12:00Z, the job logs of every failed merge batch, `.mergify.yml` on main, runs-waiting.py, and the claude.ai sessions API.

## How a change flows
1. A lane builds the change and pushes its branch.
2. The qa PR opener opens the PR.
3. PR checks run: ci, pr-rules, pr-suites, walks.
4. A fresh reviewer stages an Approve; the Lead posts the gate lines.
5. The ready-opener moves the PR from draft to Ready.
6. Mergify batches it (batch_size 2, up to 6 batches checked at once, each assuming the ones ahead pass).
7. It merges to main, then the main-side walks, demo-update and deploy run.

## Where the time went (measured)
| Stage | Night measure | Verdict |
|---|---|---|
| Machines | 600+ runs; GitHub could not start runs 00:41–01:26 IST (startup_failure). Since 01:26 runs start in seconds; 23 orphaned runs still show "queued" and block nothing | Not the bottleneck now |
| PR checks | ci median 0 s wait outside the outage | Fine |
| Review → Approve → Lead post | **7 lanes waited 45–204 min**; the Approve was staged on an older head than the PR head, so the post was refused | **Biggest bottleneck** |
| Merge queue | **9 of 18 batches failed (50%)**, plus 21 runs cancelled because a batch ahead of them failed | **Second bottleneck** |
| Main-side | walks, demo-update and deploy green on every merge (cd69dea55 21:13Z) | Fine |

## Why each of the 9 batches failed (job logs)
| Cause | Batches | Example | Fix |
|---|---|---|---|
| **Migration stamp older than main's newest** | 3 (fast job, 18:03Z, 18:45Z, 19:11Z) | `FAIL migration slots: …20261207120000_shared__fo11_inbound` against main's 20261207141800 (#5791 FO-11) | Check the stamp **at PR time** in pr-rules, not first in the batch (Lead 56: yes) |
| **Two PRs fine alone, broken together: plain-words check** | 3 (shard 7) | K13: "Questionnaire: the client still owes answers" in `web/src/runtime/cases.tsx`. One PR added the word; the IR-9 plain-words check forbids it | Run the plain-words scan (K13) in the PR's fast job against current main; IR-9 copy changes batch alone |
| **Two PRs fine alone, broken together: permissions** | 2 (shards 10, 16) | C6.4: "a configuration person cannot request (403)" in `check_c64_storage_api` | Auth and permission PRs batch alone (Lead 56: yes, the risky class) |
| **Flaky browser test** | 1 (shard 12) | CS-D6 W3 keyboard-only path in `check_csd6_reads_browser` | Quarantine plus a fix row; it already retries once (B122) |

## Process causes of lost time (not machines)
1. **Approve on the wrong head.** Lanes staged the Approve and then pushed records commits. Fixed tonight: Lead 56's "review LAST, on the exact head, push nothing after" is now in every brief.
2. **No standby Lead from 21:22.** Lead 55 ran past its bar and reads waited. Fixed: Lead 56 runs and desk 6 is standby. Rule: the desk starts any missing standby whenever the founder types.
3. **Safety-check refusals at night** moved 5 steps to the founder. Fix (1) removes most of them; a lane that may need a push approval asks before the founder sleeps.
4. **lead-sync froze the founder's prompt.** The fix lane is running; the founder merges.
5. **Six speculative batches at once** amplify a failure: when one fails, the batches behind it are thrown away (21 cancelled tonight). `.mergify.yml` says to go back to 12 once failures are under 10% for 20 batches; tonight was 50%. Keep 6 until the three fixes above land.

## Pipeline changes to build (one pipeline lane, the founder merges; Lead 56 ruled 04:0x)
| # | Change | Expected effect |
|---|---|---|
| P1 | pr-rules: the migration stamp must be newer than main's newest, checked on every push | removes 3 of 9 failures |
| P2 | Mergify: auth, permission, money and migration PRs batch alone | removes 2 of 9 |
| P3 | Fast job: run the K13/IR-9 plain-words scan on PR + main | removes 3 of 9 |
| P4 | A full pr-suites run on head+main, only for P2's risky class or when main gained a migration since the last full run (Lead 56: not for every PR) | catches the rest early |
| P5 | Quarantine `check_csd6_reads_browser` W3 plus a fix row | removes 1 flaky failure |
| P6 | lead-watch flags lanes blocked over 30 min, and a staged Approve whose sha ≠ the PR head, in RED | stops the 45–204 min waits |
Target: batch failures under 10% within a day, and the wait from Approve to post under 30 min.
