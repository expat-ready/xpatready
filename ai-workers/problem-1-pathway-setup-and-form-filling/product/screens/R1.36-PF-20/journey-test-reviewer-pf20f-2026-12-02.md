# Journey test: R1.36 / PF-20f, the automation engine's part-1 follow-ups (reviewer, 2 Dec)

Commit `0073ec6a3663a8d86d113e79af97924836dc1f53`. This is engine code only: no screen and no route in the diff, so there was no browser or HTTP walk. As in #3646's round 2, the journeys are the engine's scripted ones, run on scratch databases with a fake clock and fake jobs:
* `check_pf20_engine.ts`, 57/0.
* One probe block, added to a scratchpad copy of that suite.
* Two lock mutations.

## Journeys
| # | Persona and goal | Result |
|---|---|---|
| 1 | Owner switches a follow-up off while step 1 of 2 is being sent and the daily limit holds it (n1) | Held: the message is SUPPRESSED "CANCELLED: recipe switched off"; 1 run ended, 2 cancelled |
| 2 | Same, but the step being sent is the recipe's **last** (one-step recipe) | **Failed**: `endedRuns 0, cancelledSteps 0`; the message stays QUEUED and is SENT once the limit lifts (review I1). Also fails without a race |
| 3 | A switch-off and a person unsubscribing at the same moment, 50 times (n2) | Held: no deadlock, each run ended once with one reason, the held message withdrawn. Remove either run lock and you get `40P01 deadlock detected` |
| 4 | A step's job arrives 30 min early (n3) | Held: step stays QUEUED, one `:due` job is queued at its time, and it sends then. A `:due` job that is early again throws so the runner retries it. Ending the run cancels the `:due` job |
| 5 | A step the module now marks marketing, and a recipe with no steps (n4) | Held: SKIPPED "NO_CONSENT: MARKETING"; "no steps", no run |
| 6 | Staff add a quiet ("Not started") person to a marketing and to a service follow-up (n6, AG-2-59) | Held: refused with "quiet" both times, one audit line each, no run |
| 7 | A person paused after being added, at the step's time | Held: SKIPPED "QUIET: not started", one skip line, nothing sent |
| 8 | A kind of person with no quiet check (case party) | Held: refused "quiet state unknown" (fail closed) |
| 9 | The engine running as the app's database role (xr_app) under the firm walls (PF-12) | Held: switches on, adds, sends, switches off. A call with no firm is refused by the row rule; firm B sees none of firm A's runs |
| 10 | Audit trail: an addition, a skip, a run's end (off, unsubscribed, last step done) | Held: one line each, with actor and before/after; none for a refused addition or a run still going |

## Data underneath
* Each run exists once.
* Step reasons are the gate's own or the engine's plain words.
* Audit lines pass `AuditEntry` (`check_aud_values` 14/0).
* Journey 2 leaves the wrong state: a message sent after its recipe was switched off.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 3-10 |
| Next step obvious | 1 | Each refusal names its reason (`quiet`, `quiet state unknown`, `no steps`) |
| Plain words | 1 | "QUIET: not started", "recipe switched off", run-end summaries. The final screen words are FO-12s's (n5) |
| Feedback and state | 1 | Every step ends in a named state; every addition, skip and end is logged |
| Correct data | ½ | Journey 2 (I1) |
| Error recovery | ½ | The early job is now retried, but the lost-job sweep is still deferred, and skew over about 3.5 min dead-letters a QUEUED step |
| Accessibility and screen sizes | N/A | No screen |
| Speed | 1 | The suite takes 71 s including 50 race repeats; no lock wait beyond the deliberate holds |
| Visual quality | N/A | No screen |
| Trust and sources | 1 | Sample labels on test recipes; a sent row names its consent |

**6 of 8 applicable = 7.5/10: below the pass line (8), no criterion at 0.** To raise it: fix I1, which makes correct data 1 (8.75/10); then the part-2 sweep for QUEUED steps past their time (error recovery).

**Not tested:**
* pg-boss's real retries and dead-letter list.
* Any HTTP route or screen (FO-12b, part 5).
* An intended user's walk (D17 and D20 stay with the founder).
