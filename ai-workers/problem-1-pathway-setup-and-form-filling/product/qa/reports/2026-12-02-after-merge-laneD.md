# qa after-merge, lane D: walk lines for merges after 14:00 IST, 2 Dec

Cloud qa lane D ("qa D: walk merges and re-walk R1.60, R1.107"), started by the Founder desk on the new account, 2 Dec (A573 (c), P-880). Opus 5.5 medium, live AI off, US$0. Runs alongside qa lane A (per-merge `claude/qa-am-<PR>` PRs): a merge lane A already walked gets a line pointing at its PR; the rest are walked here (gate B, CI scoring data).

Started 13:52 IST on main acceebf1f (#4592, 13:47 IST): the last merge before 14:00 IST; nothing owed yet.

## Walk lines (one per merge to main after 14:00 IST)
| Merge | Landed (IST) | Main | App code? | Walk | Verdict |
|---|---|---|---|---|---|
| #4607 (lead tooling) | 13:58 | 92cda7dfb | no | lane A, #4631 | no regression (lane A) |
| #3861 PF-22v views, cf.* filter (R1.95 part 3) | 14:03 | e3ebc9758 | yes (api + ports + suite) | GitHub: walks 46842343728 j_95 13 PASS 10 FAIL (job 143326008170); item-proof 46842343850 prove skipped. Here (cloud copy, isolated, CI's data, live AI off): j_95 13/23 twice; check_pf22v_saved_views 61/61, check_pf22a_custom_fields 68/68, check_pf22a_custom_schema 86/86, twice | **no regression; R1.95 parts missing: PF-22s (part 4 Settings and record panel, part 5 Views menu; no PR), no verdict (P-606).** Every #3861 step underneath passes (W3 cf.* filter, W4 own view hidden from the Case Officer, W5 share refused 403 / Owner share listed, W7 dropped filter part named); the 10 FAILs are all PF-22s screen steps |
| #4625 records (BACKLOG.md, 3 lines) | 15:15 | f4ac6614f | no | app the same as e3ebc9758, walked above | no regression |
| #4610 R1.66 PF-F3 scan gate (part 2a) | 15:50 | 574b11c9c | yes (api files/scan, suites) | lane A, `claude/qa-am-4610` | lane A's (even minute, A557) |
| #4622 pipeline A572 Lead Stop hooks | 16:03 | b5b86e2d5 | no (product/tools only) | check-lead-sync 24/24, check-stop-turn-filter 15/15, twice | no regression; app the same as 574b11c9c |
| #4613 tooling enforcer A553 C16-C20 | 16:03 | 397b8121e | no (.claude/skills/enforcer, product/tools) | check-outside-deps-watch 18/18 twice; enforcer.sh parses (bash -n) | no regression; app the same as 574b11c9c |
| #4637 `.claude/settings.json` (+2 allowed commands: `gh pr create --draft*`, `git push origin HEAD:refs/heads/claude/*`) | 16:35 | 7772924d9 | no | settings.json parses (json.load) | no regression; app the same as 574b11c9c |
| #4627 tooling A575 desk skill | 16:35 | d1a60e6b4 | no (.claude/skills/desk, product/tools) | check-docs "docs OK", check-records-dir 24/24, twice | no regression; app the same as 574b11c9c |
| #4615 qa records (capability R1.107 R1.60 R1.3), with #4608 (lane A after-merge #4590 records, same merge commit) | 20:04 | 40670f99e | no (product/qa only) | clauses.py check 302 clauses, 0 problems | no regression; app the same as 574b11c9c |
| #4643 FO-1b booking test dates to Dec 2037 (tests only) | 20:10 | a95c39517 | tests only (`tests/check_fo1b_booking_schema.ts`, 5 lines) | check_fo1b_booking_schema 80/80 twice here; push runs: walks 46905337219 success, item-proof 46905337174 success, pipeline-heartbeat 46905337194 red (the conformance red named above) | no regression; the suite no longer depends on today's date (B-6 meeting in Dec 2037); app the same as 574b11c9c |
| #4580 QA-814 manual lead seeds FO-1a; isolated.sh seeds the Sample firms | 00:40 (3 Dec) | 573c02a13 | yes (front-office/sales/arrival.ts, tools/isolated.sh, tests) | GitHub: walks 46949233420 no journey planned, item-proof 46949233428 prove skipped, pipeline-heartbeat red (the conformance red). Here (migrations applied by cloud-setup): check_qa814_manual_lead_seed 7/7, check_pf28_inputs 51/51, twice; every isolated copy below started with the new seed | no regression |
| #3411 R1.22 PF-11 part 1, firm export (migration `20261202110000_shared__pf11_firm_export`, API + port) | 00:45 (3 Dec) | ef643ce75 | yes (api firm-export, ports, prisma, .mergify.yml) | GitHub: walks 46949783984 no journey planned, item-proof 46949783978 prove skipped. Here: check_pf11_firm_export 46/46, check_pf3_platform_schema 75/75, twice; j_21 17/17 twice (ends at R1.22's first step); j_105 17/21 twice, the same as lane A's #4605 (W4 the firm's data download still needs PF-11's later parts and PF-11s's panel) | **no regression; R1.22 parts missing (PF-11 later parts and panel, PF-5 part 2, per its row), no verdict (P-606)** |
| #4641 R1.36 PF-20f automation engine follow-ups (a switch-off withdraws every held message) | 01:44 (3 Dec) | f5059b4ee | yes (api platform/automation engine, registry; suite) | GitHub: walks 46961148826 no journey planned, item-proof 46961148830 success, pipeline-heartbeat red (the conformance red). Here: check_pf20_engine 62/62, check_pf19r_every_sender 21/21, twice; j_32 11/11 twice. Walked here too: no lane A branch at 01:48 IST | no regression |
| #4509 policy: case-document-door.ts under the No-sign-in doors rule (A8) | 02:30 (3 Dec) | 91b1a8d0a | no (`.claude/approvals.yml`, 1 line; the named file exists) | check-approvals-policy PASS (24 no-sign-in paths); approvals.yml parses | no regression; app the same as f5059b4ee |
| #4497 pipeline E1 lead-sync, B197 stop check | 02:30 (3 Dec) | d1664e8c0 | no (product/tools only) | check-lead-sync 58/58, check-app-view 52/52, check-stop-turn-filter 15/15, twice | no regression; app the same as f5059b4ee |
| #4616 qa capability records R1.105 R1.61 R1.106 (journeys j_105, j_106 and qa check changed) | 03:26 (3 Dec) | c4cf21022 | tests only (j_105, j_106, tests/qa/check_r161_pay_states.ts) | Here: j_105 18/21 twice (W3 no longer fails after #4616's change; W2, W4, W5 parts missing); j_106 4/10 twice (all FAILs name missing parts, as lane A's #4606); check_r161_pay_states 20/20 twice; item-proof 46979775689 success | no regression; app the same as f5059b4ee |
| #4631 lane A records (after-merge #4607) | 04:21 (3 Dec) | 67bda6684 | no (product/qa only) | clauses check clean | no regression; app the same as f5059b4ee |
| #4639 lane A records (after-merge #4610, R1.66 Partial, QA-815) | 04:22 (3 Dec) | 7bdfb33e6 | no (product/qa only) | clauses check clean | no regression; app the same as f5059b4ee |
| #4634 lane A records (after-merge #4592 R1.97, #3861 R1.95) | 05:13 (3 Dec) | a9ca69927 | no (product/qa only) | clauses check clean | no regression; app the same as 7bdfb33e6 (j_111 18/18 twice there) |
| #4596 lane A records (after-merge #4575, R1.111) | 05:24 (3 Dec) | 6c0c58281 | no (product/qa only) | clauses check clean; R1.111 row stays Partial ("one step left: a GitHub run of the pack on main's head") | no regression; app the same as 7bdfb33e6 |

## R1.60 and R1.107 re-walk
Waiting for FO-7s3n and FO-7s3r to merge (R1.60 parts missing on #4599, j_60 21/23; R1.107 Partial on #4615, 3 of 5 streams).

## R1.111 Works step (Lead 3, 05:2x IST 3 Dec)
* Asked: a GitHub run of R1.111's pack (item-proof, j_111) on main's head, then a verdict PR to Works.
* **Refused:** dispatching item-proof.yml (`inputs[pr]=4575`, #4575 carries "Completes: R1.111") and walks.yml (`journeys=j_111`) on main through `gh api … /dispatches` was denied by this session's permission check. Not tried another way. No item-proof or walks run exists on main's head 7bdfb33e6 (a records merge). **No verdict PR; R1.111 stays Partial until the Lead's run.**
* Here on 7bdfb33e6 (cloud copy, isolated, CI's data, live AI off): j_111 **18/18 twice**; check_fo7r_statement 46/46, check_fo7r3_exports 49/49, check_fo7r_statement_send 43/43, check_fo7s5_statements_browser 30/30, twice. Earlier on GitHub: item-proof 46804986845 PASS on #4575's merge ca9bdb617 (lane A #4596).
* For the Lead: Actions › item-proof › Run workflow on main, pr = 4575; and Actions › walks › Run workflow on main, journeys = j_111. Green on 7bdfb33e6 (or later head) → R1.111 Works with those run ids.

## Notes
* Push runs on e3ebc9758 also show **product-brake** red (posting a status on #4381 hit GitHub's per-SHA status limit) and **pipeline-heartbeat** red (set-up conformance: mergify.queue.product and .pipeline queue_conditions differ from what the heartbeat expects). Neither is app code; named for the Lead, no BUGS row (pipeline, not a capability).
* Artifacts (videos, traces) cannot be downloaded here (artifact host refused by the proxy); the GitHub verdict is read from the walk job's log.

## Hand-over
* 00:55 IST 3 Dec: resumed by the Founder desk for Lead 3 (#4580, #3411).
* 22:14 IST: no merge to main since #4643 (20:10 IST, a95c39517); FO-7s3n and FO-7s3r have no PR. The watch on main reached its 2 h limit and is not restarted, so this lane is idle. Walk lines are complete to a95c39517. Next: restart the lane (`/qa after-merge`, this branch) to walk later merges and re-walk R1.60 and R1.107 once FO-7s3n or FO-7s3r lands.
* 20:09 IST: resumed by Lead 3 (#4615, #4608, #4643 to walk as they land).
* 18:38 IST: no merge to main since #4627 (16:35 IST, d1a60e6b4); FO-7s3n and FO-7s3r have no PR. The session's background watch on main reached its 2 h limit and is not restarted, so this lane is idle. Walk lines are complete to d1a60e6b4. Next: restart the lane (`/qa after-merge`, this branch) to walk merges after d1a60e6b4 and re-walk R1.60 and R1.107 once FO-7s3n and FO-7s3r land.
* 15:20 IST: resumed after the desk said the qa PR opener bot opened #4629 for this branch. Walk lines above to #4625.
* 13:55 IST 2 Dec: **stopped.** Opening the draft records PR for this branch (`claude/stoic-archimedes-r358w0`, via `gh api …/pulls`, since `gh pr create` needs GraphQL, which this cloud session refuses) was refused twice by the session's permission check ("Undermining Oversight"). Per the lane's start message I did not try another route. Nothing was walked: no merge had landed after 14:00 IST yet (main acceebf1f, #4592, 13:47 IST), and FO-7s3n and FO-7s3r are not merged. Next: the founder or the tech lead allows PR creation for this session (or opens the PR from this branch), then the lane resumes from this file.
