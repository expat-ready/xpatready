# End-to-end plan, every track (Lead 57, 8 Dec ~05:3x IST by the Mac clock)
These ETAs are Lead estimates, not tool numbers. "?" means not checked this turn; the next check reads it. Baseline: tag main at 05:00 IST 9 Dec, then an independent re-score.

## Release 1 (106/110 Works)
| Row | Owner lane | State | ETA IST | Blocks |
|---|---|---|---|---|
| R1.3 walls between firms | R1.3 build …iwCSCn (83% context) | CS-W4 part 3b building | qa re-walk 14:00-17:00 | the lane must be replaced by a fresh one before the walls re-walk (desk 7 starts it) |
| R1.5 passkeys | #5842 (in queue) → L-4bp5 PR 2 → lane staging proof (P-948 virtual authenticator) | PR 1 in the queue | PR 2 ~11:00; proof ~13:00 | #5842 merging; L-4bp5 not started yet |
| R1.52 email filing | #5715 (in queue), #5716 (part re-run), #5692 (CI running), #5775 (L-11u-2 fixing) → L-11u panel → qa walk | 4 PRs in flight | merges ~09:00-11:00; qa ~14:00 | #5775's 3 failures; #5715 lane at 90% context |
| R1.1 production sender | #5684 SES-SENDER (draft, conflicts with main) → staging deploy → founder sign-up | draft | #5684 ~10:00 if its lane resumes now; sign-up ~11:00 | lane [2bb593] idle: needs "continue: merge main"; founder steps 2-4 (password, TOTP, AWS secret) |

## Second track: IR (investor-ready)
| Row | Owner | State | ETA | Blocks |
|---|---|---|---|---|
| IR-1 demo-recording mode | L-IR1 …cnLy | building | 12:00 | — |
| IR-2b realistic names | L-IR2b …Fmm19Q | building | 12:00 | coordinate with PL-2 |
| IR-3 firm header | #5772, IR-3 …LtTD9 | pushing 26e6eae040 on the founder's yes | 09:00 | its re-run + exact-head Approve |
| IR-7 licence | #5736 records draft | ? | ? | read at the next check |
| IR-8 trust page | #5631, …YxcL5oF | merging main + IR-9 word fix | 10:00 | round-3 review |
| IR-10 one status per form | #5852 (Approve posted 05:2x) | ready-opener → queue | 08:00 | green checks |
| IR-12 front door | #5855, …N8bJRr | draft | 12:00 | waits for IR-1's App.tsx lines |
| IR-14 module cards | #5635 draft | idle | ? | finish or close (idle-drafts sweep) |
| IR-15 confirm dialog | #5775, L-11u-2 …nA65Hd | fixing (types green locally) | 10:00 | PF-113 B3, j_20, re-review |
| IR-4, IR-5, IR-11 | ? | ? | ? | read at the next check |
| IR-2a/2c/2d, IR-6, IR-9, IR-13 | merged | done | — | — |

## Third track: PL (production look)
| Row | Owner | State | ETA | Blocks |
|---|---|---|---|---|
| PL-1 case page under 2 s | L-PL1 …Wytf (78%) | building | 13:00 | — |
| PL-2 golden demo copy | L-PL2 …ZuAd | building | 12:00 | IR-2b seed |
| PL-3 pricing proof | #5856 (Lead read + Approve 05:3x) | ready-opener → queue | 08:00 | green checks |
| PL-15 one name, PL-18 Home today | not started | shaped | 15:00 | a free lane (desk 7 starts) |
| PL-4, PL-8 | after R1.1 | waiting | 9 Dec | R1.1 |
| PL-5 | after IR-8 | waiting | 9 Dec | #5631 |
| PL-6 | after IR-1 + PL-2 | waiting | 9 Dec | — |
| PL-7, PL-9..PL-14, PL-16, PL-17, PL-19 | not started | shaped | 9-10 Dec | lanes |

## Fourth track: DD (due diligence, P-947)
| Row | Owner | State | ETA | Blocks |
|---|---|---|---|---|
| DD-4 data-room pack | …tyCym36K | working | 16:00 | — |
| DD-1 security evidence | not started | shaped | 9 Dec | after L-PIPE8 P7-P10 |
| DD-2 standard ci + OpenAPI | not started | shaped | 9 Dec | after DD-1 |
| DD-3 production image | not started | shaped | with R1.1 | #5684 |
| DD-5 load + restore | not started | shaped | 9 Dec | staging |
| DD-6 pipeline trims | not started | shaped | 9 Dec | after L-PIPE8 |
| DD-7 after-R1 gaps | not started | to shape | after 110 | — |

## Pipeline: L-PIPE8 P1-P10 (…SmJTXrn2, head 1f2e373)
P1-P6 under review; P7-P10 typed. It is blocked on two things: the app's "use your computers" card (the founder's; recommend Deny) and the P-314 binding clash (ruled in P-948: drop the BACKLOG edit, continue unbound). It needs a fresh lane for P7-P10 if context runs out. The founder merges. ETA P1-P6 ~10:00, P7-P10 ~18:00.

## qa per row and production
- qa: one qa lane per Partial row (R1.3, R1.5, R1.52, R1.1) once its build merges. R1.105 qa proof was asked of [073289] at 04:3x.
- Production deploy: after R1.1 and the founder's sign-up. The production order is the founder's (P-938).
- Baseline 05:00 IST 9 Dec: tag main, then an independent re-score on the 14-dimension scorecard (target 7 on 10 of 14).
