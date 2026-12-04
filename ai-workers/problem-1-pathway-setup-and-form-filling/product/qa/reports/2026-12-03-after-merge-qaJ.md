# qa after-merge J — 3 Dec 2026, ~20:xx IST (re-walks for tonight)

**Run.** Cloud qa, Opus 5.5 medium (P-788), for Lead 9. Main **df6bc0902**. Live AI off, US$0 (P-175). Each journey ran through `tests/journeys/walk.mjs` on its own fresh isolated copy (`isolated.sh`, never :4400). Per-step lines are in `2026-12-03-after-merge-qaJ/`. The recorded walks on GitHub are the runs that `walks.yml` started on each PR's merge to main; their artifacts cannot be downloaded from this cloud copy (blocked by the proxy), so the tallies come from the job logs.

**Verdict.** R1.61 moves to **Works** (step 1, after #4798 merged). No other row moves to Works, and no row regressed. Every other row in this list except R1.6 still has a part missing, so none of them can be scored (P-606). R1.6 stays held on QA-820. **Four bugs closed:** QA-819, QA-831, QA-833 and QA-836. **No new bugs.**

## Rows (in the order asked)

| Row | Merged since qa's last verdict | Evidence (run) | Result | Still missing |
|---|---|---|---|---|
| R1.61 | #4798 FO-7c2b part 2 (merged d467ca637, after this report's first batch) | walks 47131290366 j_61 20/20 (d467ca637); local 20/20 twice on 3fb87f34e | **Works** (was Partial); QA-836 closed | — |
| R1.64 | #4741 CS-D1 part 1 | walks 47115257481 j_64 20/20 (3ff27ea55); local 20/20 | Partial | CS-D1 part 3 (checklist and link-page screens resumable, DW9) |
| R1.5 | #4754 PF-4bs 3b | walks 47071930033 j_5 28/28 (acc5e8ac4); local j_5 28/28; qa I walk 24/24 twice | Partial, 4/5 clauses | PF-4bs part 4 + 3b web half, PF-4br, real pool (QA-643) |
| R1.58 | #4739 FO-7s3b 1d | walks 47096656222 j_58 24/24 (9f090ab46); local 24/24 | Partial | FO-7s3b part 2 (To move), part 3, FO-7m |
| R1.91 | #4781 R1.91-2 | local j_90 34/34 (the merge's walks run 47123386950 walked none) | Partial, 1/3 | R1.91-3 emails, R1.91-4 j_91, card, cancel and invoices on our screens |
| R1.66 | #4741, #4764 PF-F3 part 4 | qa check_qa818 4/4 twice; ci 47079118352 check_pff3_quarantine_notice 23/23 | Partial, c1 now confirmed | PF-F3 part 5, part 6, real scan adapter, j_66 |
| R1.107 | #4746 AS-2d2 | walks 47110699376 j_107 22/23 (7304b90d9); local 22/23 | Partial, c1 now confirmed | FO-15a, FO-15b, AS-2c, AS-2cs (W5, the client copy) |
| R1.113 | #4740 PF-113 part 1b | ci 47061866566 check_pf113_maintenance 36/36 | Partial (was Not built) | PF-113 part 2 (screens) |
| R1.115 | #4744 PF-115 part 1 | ci 47090972126 check_pf115_registry 26/26 | Partial (was Not built) | PF-115 part 2 (screens) |
| R1.1 | PF-8c, PF-8cf part 2 (#4758) | deploy 47123775939: staging green, smoke 7 PASS 1 SKIP | Partial | signed-in smoke step (R1.5 chain), cloud reads committed, production deploy |
| R1.6 | #4840 (QA-820 test fix, merged 19059c68c) | walks 47154866084 j_6 63/63 (19059c68c); local 63/63 twice on 44ad507fb | **Works**, hold lifted on walks 47260652826 j_6 63/63 on main's head 0d7984712; QA-820 closed | — |
| R1.60 | — (FO-7s3r part 1 #4804 open, part 2 no PR) | local j_60 22/23 (W4) | Partial | FO-7s3r (QA-835) |

## What works (new since qa's last verdicts)
* **R1.5:** six wrong passwords and then the right one, all from one address, all get the same neutral answer: "That didn't work. If you're sure of your password, wait 15 minutes and try again." None of them reaches the code step or opens a session. The same person from another address still reaches the code step. A refused code now writes an audit line in words. Also clean: reload and Back mid-sign-in, two tabs, 640 px (200% zoom) and axe.
* **R1.66:** a case document whose file is still SCANNING answers 409 "Still being checked". Once the EICAR test file is QUARANTINED it answers 410 "Removed: unsafe file". This was 2/4 at qa H.
* **R1.107:** Alberta (AAIP Opportunity Stream) and Manitoba (MPNP Skilled Worker Overseas) now behave like Ontario, BC and Saskatchewan. Each is listed as assessment only. The eligible profile reads Likely eligible, with each rule's official page, quote and date. The "not" profile names the rule it failed.
* **R1.1:** the deploy from CI works. Run 47123775939 put xr-staging on digest sha256:c88cda12… in 153 s. `deploy-smoke.sh` passed against https://app.staging.lab.expatready.com: HTTPS, HTTP answers 301, ready 200, environment test, the stand-in refused, first page 200. The firm address check is SKIP (no domain on staging, R1.24). The production job was skipped.
* **R1.113 and R1.115:** both work through the API only (see the ci counts above). They have no screen yet, so their clauses stay `not`.

## Bugs
0 Blocker · 0 Critical · 0 Major new · 0 Minor new. **Closed:** QA-819 (Major), QA-831 (Major), QA-833 (Minor), QA-836 (Major), moved to `history/qa-bugs-closed-2026-12-03-qaJ.md`. Still open on these rows: QA-820, QA-832, QA-835 and QA-643.

**qa's own check corrected:** `tests/qa/check_qa_r1_5_signin_walk.ts` W5 still expected separate "too many tries" words after the door's first refusal. Lead 6's ruling on #4738, built by #4754, is one neutral answer for every refused password, and our decision applies (P-70). The check now expects the ruled words on all six tries: 23/24 before the change, 24/24 twice after. Copilot on #4842: the right password while slowed now must show the same neutral words too (it accepted any text).

**Housekeeping:** the j_64 walk rewrites the committed screenshots in `screens/CS-D1u/` when it runs locally. They were restored here, not committed.

## Underneath
* Suites: ci on each merge was green (merge-queue runs above). `run-suites.sh` was not rerun on df6bc0902.
* Coverage (c8) and graph: not run this round (re-score round only).

## What I could not test
* Headed walks: this cloud copy has no display. Every walk ran headless once on df6bc0902 (twice for the R1.5 walk and the QA-819 check).
* Recorded walk artifacts (video, trace): the download is blocked by the proxy, so verdicts come from the job logs.
* R1.6: waiting on QA-820's test fix. R1.60: waiting on FO-7s3r part 2.

## Questions for the Lead
1. QA-820 (R1.6 held, j_6 red on main): no test-fix PR is open. Who owns it, and when is it due?
2. R1.91: `walks.yml` walked no journey on #4781's merge, because j_91 does not exist yet (R1.91-4). Is j_90 the right walk for this row until then?

## Suggestions
* *Later · Scaffolding:* make `tests/journeys/j_64.ts` write its screenshots under `var/`, not `screens/CS-D1u/`, so a local walk leaves the tree clean.

## Step 3 (4 Dec ~05:3x IST, main 44ad507fb)
* **R1.6 Works, still held (corrected after Copilot on #4855):** #4840 merged; j_6 63/63 on GitHub on its merge 19059c68c (walks 47154866084) and 63/63 twice locally on the head 44ad507fb. P-339 needs the GitHub run on main's head, so the hold stays until walks.yml runs j_6 on main (a Lead's dispatch). QA-820 closed; the `qa/REGRESSION-HELD.md` line now names only that run.
* **R1.64:** #4841 (CS-D1 part 3) still open; re-walk when it merges. **R1.60:** FO-7s3r part 2 not merged.

## Step 4 (4 Dec ~06:xx IST, main 44ad507fb; Lead 12's ask via the Founder desk)
| Row | Proof walk (twice, fresh copies) | Result | Still missing (no PR open or merged) |
|---|---|---|---|
| R1.58 | j_58 24/24 twice | Partial, unchanged | FO-7s3b part 2 (To move), part 3, FO-7m |
| R1.34 | qa_r175_r134_probe 19/19 twice (export still 503 by design) | Partial, unchanged | PF-26s, CS-X1, two exporters (QA-838) |
| R1.107 | j_107 22/23 twice (W5 fails) | Partial, unchanged | FO-15a, FO-15b, AS-2c, AS-2cs |

**Question for the tech lead:** the ask said R1.58 and R1.34 "need only a proof walk". On main 44ad507fb none of their missing parts has merged, and no PR for them is open, so neither row can be scored (P-606). Is a part merged somewhere I haven't seen, or should these rows wait for their parts?

## Step 5 (4 Dec ~09:xx IST, main 0d7984712; Lead 14's ask)
* **R1.6 Works, hold lifted (P-339):** walks 47260652826 (push on #4855's merge) ran j_6 on main's head 0d7984712: 63 PASS 0 FAIL. Its line is removed from `qa/REGRESSION-HELD.md`. The same run: j_58 24/24, j_107 22/23 (W5, parts missing), as in step 4.

## Step 6 (4 Dec ~19:xx IST, main e3d34d723)
* **R1.64 Works** (was Partial): CS-D1 part 3 #4841 merged (c87f579eb); walks 47340034220 j_64 27/27 on its merge; no app file changed since; local j_64 27/27 twice on e3d34d723. Checklist line and link page now resume by screens. QA-803 and QA-817 closed.
