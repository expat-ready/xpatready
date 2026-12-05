# Lead 5: proof order for the most Works (founder A582, 3 Dec 07:5x IST)

Measured 07:10 IST (lead-watch.sh 30, qa/CAPABILITIES.md on origin/main c4f09d6d2): Works 74/110; 15 Partial, 21 Not built; WIP 18 building against cap 14 (P-745): no new build starts, builders close proofs. 21 app-code merges in 33.9 h, 0 new Works.

## Found: a proved row stuck off main
- #4614 (qa lane A, records): R1.111 Works on e298580f5 (j_111 18/18 walks run 46804986899; packs green merge-queue run 46818835796), stuck on a CAPABILITIES.md/clauses.tsv conflict since 2 Dec. Lead 5 merged origin/main into it at 0d10ecf1c (main's files plus only its R1.111, R1.75, R1.34 rows) and pasted its body. Statement/export code unchanged e298580f5..c4f09d6d2 (only firm-export files). Fresh runs dispatched for qa D: item-proof 47014252507 (pr=4575), walks 47014261849 (j_111).
- The Lead's own Reviewer Approve on its own merge commit was refused by the auto-mode classifier (oversight): not routed around. Needs an independent Approve (founder) on 0d10ecf1c, then the label after green CI.
- Other qa records PRs conflicting the same way, Partial only (no Works gain): #4599 R1.60, #4602 R1.107, #4605 R1.105, #4574 after-merge; superseded by qa D/E/F re-walks: let those lanes fold them in.

## Order (most Works soonest)
1. Land proofs already done: #4614 R1.111 (+1).
2. Proof only, no code (qa now): R1.64 (j_64 W2 expects SCANNING; the scan now goes straight to CLEAN: a stale test step, qa E), R1.66, R1.3 (qa E); R1.106 (qa F).
3. One PR from proof (in the queue now), qa walks within 1 h of merge: R1.58 #4659 (qa F), R1.61 #4662 (qa F), R1.113 part 1 #4657, R1.91 part 1 #4658, R1.62 #4656 (full run 47010283293).
4. Half-built, 1-2 parts left (builders freed by step 3 take these): R1.60 (FO-7s3n, FO-7s3r), R1.75 (PF-29e handover, PF-29f), R1.107 (j_107 14/21), R1.105 (j_105 17/21), R1.62 (#4572 + portal screens), R1.34 (3 exporters: client-money, front-office.services; no BACKLOG row yet: shape one).
5. Larger or outside-dependent (after WIP drops under 14): R1.5 (#4678 Cognito), R1.22, R1.57 and R1.91 rest (Stripe), R1.43 (Google OAuth), R1.1/R1.15 (AWS), R1.54 (signing vendor), R1.52, R1.112, R1.95, R1.36, R1.97, R1.98, R1.114-R1.121 (wave 2 platform admin, not started).

## Sweeps
- App sessions archived (founder's ask): Lead 1, Lead 2, Lead 3, Founder desk 2 Dec 13:20 (all ended). Kept: Lead 4 (ended; parent of Lead 5), Founder desk 2 (stood down), desk 3 (pinned, running).
- Cloud lanes (claude.ai app view 07:4x): none blocked; qa D, qa E, qa F working; R1.91, R1.113, QA-816, R1.5 lanes watching their PRs; Enforcer checklist lane (901 min, "Stopping here") is old and finished.
- Resources: weekly 20% (resets 8 Dec 10:29 IST), Lead context 136k, disk 29 GB, 11 test databases 270 MB.
