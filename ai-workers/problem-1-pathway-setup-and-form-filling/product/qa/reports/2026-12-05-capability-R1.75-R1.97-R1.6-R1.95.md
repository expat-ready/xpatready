# qa capability R1.75 · R1.97 · R1.6 · R1.95 — 5 Dec 2026, ~07:3x IST

Cloud qa (new account), Opus 5.5 medium, Founder desk's ask for Lead 23 (founder's three-day plan, bucket 1: rows with every part merged, waiting only for a score). Main **7b671f0ae** (#5025, records; a4d2ec285 when the ask was written). Isolated copies :4475 (qa175) and :4476 (qa197), started and stopped in the same command; live AI off; US$0; :4400 not touched.

## Update, 5 Dec ~08:0x IST (Founder desk for Lead 24)
R1.75 **Works**: walks.yml run [47467969769](https://github.com/expat-ready/xpatready/actions/runs/47467969769) (dispatch on main 5a8e2fd52) job "walk j_75" 12 PASS, 0 FAIL; the P-339 hold below is lifted. R1.95 stays Works: same run, j_95 24 PASS, 0 FAIL. No app code changed from 5a8e2fd52 to main 537215608.

## Verdict
| Row | Was | Now | Run on GitHub's runners (P-339) |
|---|---|---|---|
| R1.6 Permissions | Works (held, P-339) | **Works, hold lifted** | walks [47462150107](https://github.com/expat-ready/xpatready/actions/runs/47462150107) job "walk j_6": 63 PASS, 0 FAIL on a4d2ec285 |
| R1.95 Custom fields, saved views | Partial (no part missing) | **Works** | same run, job "walk j_95": 24 PASS, 0 FAIL on a4d2ec285 |
| R1.75 Tasks, Unassigned, hand-over | Partial (PF-29f missing) | **Partial, no part missing; Works held for a j_75 walks run on main's head** | walks [47409882514](https://github.com/expat-ready/xpatready/actions/runs/47409882514) (push, #5008's merge 5bbd1b522) job "walk j_75": 12 PASS, 0 FAIL |
| R1.97 Tamper-evident audit chain | Not built | **Partial** (clauses 1-2 confirmed, 3 not) | — |

Board effect: +1 Works row (R1.95); R1.6 no longer held; R1.75 waits only on its run.

Run 47462150107 (dispatch, 07:03 IST): conclusion success, head a4d2ec285 = main's head when dispatched; the self-tests j_0_fails and j_0_throws behaved (green as "fails on purpose"). From a4d2ec285 to 7b671f0ae main changed only records (#5025); from 5bbd1b522 to 7b671f0ae the only app code is the audit chain checker (`platform/audit/chain/checker.ts`, `observability/metrics.ts`, #4768): nothing under tasks, home, staff, custom fields, views or permissions. Run 47462150107 is on main's head for R1.6 and R1.95. R1.75's run 47409882514 is not on main's head: Lead 23 on #5034 rules P-339 needs one, so R1.75 is held (answers below).

## R1.75 — Partial, no part missing (Works held, P-339)
**Parts:** PF-29f p4 #4799 (the Tasks page: My Tasks, Unassigned tasks, Unassigned cases; the menu badge; Home's My Tasks), p5a #4815 (the Tasks panel on lead, prospect, client and case pages), p5b #5008 (Deactivate hands over the leaver's open tasks, BR-13; j_75). API parts p1-p3 earlier. **No part left.**
**The home section (Lead 23's ask; BACKLOG PF-29f, P-806):** on main. `web/src/modules/platform/tasks/home-section.tsx` (`MyTasksSection`) is mounted by `home/home-page.tsx` (`HomeTasks`); "see all" opens My Tasks with "Due today or overdue" on, so the numbers match. Walked in j_75 W3 (homeN 1 = listN 1, url `/tasks?d…`). Not a missing part.
**Like a person (j_75 by screens, 1440 px, isolated copy :4475, twice): 12/12 and 12/12.** W1 Case Officer adds "Call about the job offer" on a lead, due today, to Me → on the lead; W2 Tasks in the menu → My Tasks, Today window, day and time; W3 Home's My Tasks = My Tasks with Due today or overdue; W4 Done → off the list, COMPLETED in the database; W5 Case Manager adds an unowned task on a prospect → the Tasks entry names unassigned tasks in words; W6 Take it → "You have this task now."; the second Take it reads "<name> already has this task"; W7 Unassigned cases → "You are now the case officer on C-2026-…"; W8 Owner deactivates a colleague with 3 open tasks → "Give their open tasks to" the Case Manager → toast "3 open tasks moved to …" → the 3 in the Case Manager's My Tasks; W9 axe 0 serious on My Tasks and the dialog; no page error; ends on the lead's page, R1.76's first step (gate A rule: next capability's first step).
**Breadth checks on the same copy, each twice:** `check_tk6_tasks_browser` 19/19 (axe and no sideways scroll at 375, 820, 1024, 1440 px; failed list says so with Try again; tabs by permission), `check_tk7_record_tasks_browser` 11/11 (record panels: add, complete, reopen, cancel with reason), `check_tk8_deactivate_handover_browser` 9/9 (hand-over dialog, leave unassigned, wrong role).
**Underneath:** j_75 reads the database under W1, W4, W5, W6, W7, W8 (assignee, status COMPLETED, host on the lead's person with the lead as context, case officer row). Earlier API proofs stand (qa H: qa_r175_r134_probe 19/19 twice).
**Clause:** R1.75 clause 1 "My Tasks, Unassigned and handover on screen and API" → confirmed. **QA-837 closed** (`history/qa-bugs-closed-2026-12-05-r175.md`).

## R1.6 — Works, hold lifted
REGRESSION-HELD's line ("Held only until walks.yml runs j_6 green on main's head on GitHub's runners (P-339)") removed: run 47462150107 job "walk j_6" 63 PASS, 0 FAIL (log tail: "63/63 passed"; "J-6 P1-A4: PF-6b's check exits 0"). Clauses 1-4 confirmed since 19 Nov. Open Minors QA-480, QA-504, QA-505, QA-512, QA-513 unchanged (none blocks Works).

## R1.95 — Works
Run 47462150107 job "walk j_95" 24 PASS, 0 FAIL ("W7 … Completes: R1.95 … 1 filter part no longer applies"). Clauses 1-3 confirmed 4 Dec (`2026-12-04-capability-R1.95.md`: j_95 24/24 twice, break 15/15 twice). Nothing in its area changed since 0d0e87c12.

## R1.97 — Partial (what is left, exactly)
**Merged:** AUD-1c part 1 #4592 (chain: `seq`, `prev_hash`, `entry_hash`, trigger), AUD-1c part 2 #4768 (checker every 30 min from each chain's last verified seq, weekly full pass, one alert per break, metric `audit.chain_verify_ok`), AUD-2c #4882 (the archive bucket, CDK, synth only).
**Underneath, twice each:** `check_aud1c_chain` 43/43 (copy :4476; the `audit_write_failed` lines in its log are its own fail half), `check_aud1c_checker` 44/44 (K1-K11 pass and fail: changed line, removed line, head gone back, walled pool), `check_aud2c_retention_parity` 7/7. CDK assertion tests: CI `deploy-synth` green on 7b671f0ae ([job](https://github.com/expat-ready/xpatready/actions/runs/47462737894/job/145491982667), `npm test`); not rerun here (no CDK dependencies in this copy).
**AUD-2c's CDK read (Lead 23's ask), `deploy/cdk/lib/audit-archive.ts`:** Object Lock on at creation (`objectLockEnabled: true`); default retention **COMPLIANCE**, production 7 years, staging and proof 1 day (`config/audit-archive.json`, parity check with AUD-5); **versioned: true**; **own KMS key** (`encryption: KMS`, `encryptionKey`, bucket key on), rotation on, retained, key policy denies `kms:DisableKey` and `kms:ScheduleKeyDeletion`; public access blocked; TLS only; bucket owner enforced; retained on stack delete; bucket policy denies `s3:PutBucketObjectLockConfiguration`, `s3:BypassGovernanceRetention`, `s3:PutObjectLegalHold` and every `s3:DeleteObject*`; lifecycle removes a version only after its lock can have ended (366-day year + 1 day); stacks pinned to ca-central-1 (DW2). Tests have a pass and a fail for each (COMPLIANCE → other mode, versioning Suspended, rotation off). Matches the BACKLOG row.
**Clauses:** 1 "Each line holds the hash of the one before" → confirmed; 2 "a changed or removed line is detected by the check" → confirmed (by API/database checks; R1.97 has no screen and no journey, `r1-source-map`: "journey test: no"); 3 "the daily export lands in S3 Object Lock in ca-central-1" → **not**.
**Left before Works:**
1. **QA-844 (Gap, Major, new):** nothing anchors the chain head in the archive. SA-11-5: the head is anchored to the WORM store whenever it has advanced past the last anchor (the requirement's words win over the row's "daily export", Lead 23, AGENTS.md rule 2). The only caller of `AuditArchivePort` is PF-11c's firm closure. No BACKLOG row plans it. Needs a row (runtime) and a part.
2. **Live proof: waits on AWS, 6 Dec window** (booked 14:00-17:00, plan-3day-2026-12-04 line 76): deleting a test object version before its 1-day retention ends is refused, in the founder's account. Does not block the rest; it alone does not make clause 3 confirmed either (the bucket existing is not the export landing).
No Works verdict until 1 and 2 are done; then a check that an advanced head lands in the bucket under COMPLIANCE and the checker compares the chain with it.

## Bugs
0 Blocker · 0 Critical · 1 Major (**QA-844**, new, R1.97: head anchor) · 0 Minor new. Closed: QA-837.

## Coverage, suites, graph
Not rerun in this capability round (c8, run-suites, graph.mjs): the four rows are proved by their walks and checks above; the last after-merge round's figures stand. Said here rather than skipped silently.

## What I could not test
* The headed walk as a person in a visible browser (cloud, no display): j_75 is the screens-only walk, replayed twice; its trace and 22 step shots are in run 47409882514's artifact `walk-j_75-5bbd1b522…`.
* The shared demo :4400 read-only walk (QA-13): not reachable from this cloud copy.
* R1.97's live AWS proof (6 Dec window).
* 200% zoom by hand (tk6 covers 375-1440 px and axe).

## Questions for the Lead (answered by Lead 23 on #5034)
1. Is the push run on 5bbd1b522 enough for R1.75? **No:** P-339 needs a walks run on main's head. R1.75 is Partial, no part missing, Works held; the founder is asked to dispatch `walks.yml` j_75 on main (the Lead's dispatch was refused).
2. Daily export or head anchor for clause 3? **Anchor the chain head whenever it advances (SA-11-5)**; QA-844 is written that way, for the runtime lane.

## Suggestions
* A `check_aud_anchor` (put the head, read it back under COMPLIANCE with the fake archive; S3 on the 6 Dec window): *Needed for the proof* · *Capability*.
* walks.yml dispatch after a records-only merge is not needed for a Works move when the code paths did not change; a one-line rule in P-339 would save GitHub minutes: *Later* · *Scaffolding*.

## Hand-over
Round finished; no step needed a retry. Next: R1.75 to Works once a walks.yml j_75 run on main's head is green (the founder dispatches; qa reads it and moves the row); runtime takes QA-844 (head anchor, SA-11-5); R1.97 re-scored after that part and the 6 Dec AWS proof.
