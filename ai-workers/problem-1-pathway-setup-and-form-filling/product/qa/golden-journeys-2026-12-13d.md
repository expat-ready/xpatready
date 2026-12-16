# Golden-journey scorecard, 13 Dec 2026 (4): GJ re-walk (R1.GJ; previous `golden-journeys-2026-12-13c.md`, GJ11 only)

**qa milestone golden journeys, lane "GJ re-walk"** (from Lead 7's full-power plan of 13 Dec; P-1009: a journey counts only when proven). The goal is to prove GJ2 and GJ9 now, and then GJ12, GJ8, GJ14, GJ3 and GJ13 as each one's fix merges. This file is updated one batch at a time, with one records PR per proven batch. Batches 1 and 2 share PR #6815: it was not merged when batch 2 was proven, and this lane pushes to one branch only. Batch 3 has its own PR, #6912. Batch 4 is on #6912 too: it was still an unlabelled draft, and this lane pushes to one branch only.

The run used a cloud qa copy on main **1624c66b80** (#6660; main had not moved when the records were written, 08:32 UTC). Live AI was off, so the run cost US$0. Nothing in the app was changed. The one test change is qa's own check `tests/qa/check_qa_6409_ij1_after_merge.ts` (d), described under GJ9 below. Every walk and check ran on its own isolated copy, never on :4400, and headless, because a cloud copy has no display. The runners were the same as in 13b: `walk.mjs` for each walk, the pack's own run line for C9.5, `run-suites.sh --only` for the checks, and each qa check's own run line. Logs and recordings stay on the qa copy (`studio/var/walks/gj2-*`, `gj9-*`, `studio/var/suites/`).

**CI on main:** the pr-suites push run on f573c2568 (the IJ-3 merge) is green, run 49084494476. The runs on efcaa44c6 and 1624c66b8 were still running when this was written.

## Batch 1: GJ2 and GJ9 proven (GJ 6/15 in 13c, with GJ11 → **8/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ9, GJ11, GJ15)

| # | Journey | Result | Evidence on 1624c66b8 (walk or check · PASS/FAIL · exit) | Fix that closed it |
|---|---|---|---|---|
| GJ2 | **Sell and bill a firm** | **pass** | j_19 24/0. **j_20 66/0, 66/0, 66/0, three runs in a row** (196 s, 173 s, 163 s). j_21 17/0. j_22 12/0. check_sa4_taxnum 29/29. check_sa4_taxnum_browser 14/14. Every one exit 0. On GitHub: walks run [49087436915](https://github.com/expat-ready/xpatready/actions/runs/49087436915) on efcaa44c6 (the fix's merge), job "walk j_20": success. The keyed steps are unchanged from 13b: walks-stripe 49042630396, where j_91 and j_57 succeeded. | **QA-1085** fixed by QA1085-J20-RACE (#6753, merged efcaa44c6b, test only). The tech lead's bar on #6717 was "j_20 green twice in a row on main", and it is met: green 4 times in a row. **QA-1085 closed.** |
| GJ9 | **Change and recovery** | **pass** | gate-b: C9.5 49/49 exit 0 (fixture, accept :4440). j_72 31/0. j_61 20/0. j_97 12/0. j_64 27/0. j_5 41/0. check_ij2_firm_from_platform 32/0. check_fo7b_invoices 108/0. check_fo7c2b_card_event 53/0. check_ag11_deact 13/0. **check_ij3_no_actor_header 39/0** (try 2; see below). **check_qa_6409_ij1_after_merge 31/31** (after its (d) update). Every one exit 0. | **QA-622** fixed by IJ-3 (#6564, merged f573c2568c). In the browser, the deactivated Case officer's next click gets 401 with "Your sign-in is no longer valid", and they never read the case again with their session. Off local, `x-actor` alone gets 401 on every case and Studio route (in the test and production boots). **QA-622 closed.** |

### GJ9 step "staff removed": how it was proven (P-1009)

1. **First run of qa's own check, unchanged: 29/31, exit 1.** The two (d) FAIL lines were the check's own assumptions, not the product. They were written before IJ-3, when a refused session fell back to the simulated person.
   * *No reload:* the person's next requests are refused at the case list (`GET /api/runtime/cases 401`, `at-risk 401`), and the page says "Cases could not be loaded. Your sign-in is no longer valid…". So no case read ever happens, while the old line needed one to happen (`caseReads().length > 0`).
   * *Reload:* the web no longer sends the ended session (`GET /api/runtime/cases 200 actor=user-O session=false`). On a **local** copy a request with no session still meets the simulated person's door (Known gap Q2). IJ-3 keeps that door on Local only, in its merged body: "Local copies with no session header are unchanged". The page then acts as the Studio's simulated Configuration author, not as the person.
2. **The decision applies (P-70).** IJ-3's merged design puts the lock-out at "the next request with their session: 401 SESSION_ENDED, on every copy", plus "`x-actor` alone 401 off local". The (d) lines now test exactly that:
   * no reload: every request after the deactivation is refused, at least one with 401, none answers 200, and the words are on the page;
   * reload: the ended session is never sent again, and no read with a session answers 200. A note records the Local-only fallback.

   With the pre-IJ-3 code, an ended session read as none, and the case reads answered 200, so the new lines fail there too. They still catch QA-622.
3. **The off-local half:** check_ij3_no_actor_header boots one copy as local, then test, then production, and gave 39/0. Try 1 timed out at `POST /demo/load` while two other walks were using the machine; try 2 ran alone and passed.
4. **Not walked:** staging, which a cloud lane cannot reach, so the off-local door is proven on isolated test and production boots. The deactivation walk on staging is R15-C4 (QA-1090, #6782 and #6788, open).

## Batch 2: GJ12 and GJ8 proven (8/15 → **10/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ15)

The run was on main **efb0401cb5** (copy head 43f3ea60ef), after #6742 (d9280db6aa) and #6767 (12556dac26) merged. `lane.sh setup` was re-run first, so the copy ran the merged app. The same rules applied: isolated copies, headless, live AI off, US$0. Main later moved to 2ab258d30e; this batch's verdicts were not re-run there.

| # | Journey | Result | Evidence (walk or check · PASS/FAIL · exit) | Fix that closed it |
|---|---|---|---|---|
| GJ12 | **Document rejected and asked again** | **pass** | Reject: check_ag9_reject 17/17, **j_67 22/0 twice**. Asked again: check_ag9_request 23/23, check_ag9_request_browser 21/21. Received, and the missing-documents chase: **check_ag11_docchase 32/32**, check_pf20s_automatic_messages_browser 52/52 (the two Case rows, on), check_pf19r_every_sender 23/0. Every one exit 0. | AG11-DOCCHASE (#6742). No qa bug was open for it (the part was missing, P-606). |
| GJ8 | **Privacy and rights** | **pass** | j_28 48/0. j_34 19/0. **j_85 21/0 twice** (its W1 line now expects 4 types, by #6767, said there). j_105 22/0. j_86 27/0. j_88 26/0. **check_pf21b_human_review 22/0.** **qa's new check_qa_gj8_human_review_screens 10/10, twice** (by screens, below). Every one exit 0. | HUMAN-REVIEW-1 (#6767). **QA-1073 closed.** |

**GJ8's human review, by screens** (`tests/qa/check_qa_gj8_human_review_screens.ts`, new; our console's Platform Owner at 1440 px; copy qa_hr :4474):
* Log a request › Human review, sent empty: both fields say what is missing ("Choose what is to be reviewed…", "Give a reference to the result…"), and nothing is written.
* Logged: the request's own page opens ("Human review request from …", Pending, To review: "An assessment's result or score" and the reference). The list reads Human review, Pending.
* Start work, then Mark completed with no outcome: refused ("kept or changed"), and the request stays In progress.
* Changed, with What was done: the page shows Outcome Changed, and the row reads COMPLETED, CHANGED.
* No erasure is started. At 1024 and 1440 px there is no sideways scroll and axe finds 0 serious. There was no page error.
* The walk ends at R1.86's first step: Breaches › "Record a breach".

Try 1 gave 1/3: the check expected the list after Log the request, but the product opens the request's own page, which is the clearer next step. The check now follows what a person sees.

## Batch 3: GJ13 proven (10/15 → **11/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15)

The run was on main **9675287cec**, after AG1-LEAVER (#6764, merged 4303af91ce). `lane.sh setup` was re-run first. Each check ran on its own isolated copy, headless, with live AI off (US$0).

| # | Journey | Result | Evidence (walk or check · PASS/FAIL · exit) | Fix that closed it |
|---|---|---|---|---|
| GJ13 | **Staff off-boarding** | **pass** | The leaver's open work: **check_ag1_leaver_handover 95/0**; **check_ag1_leaver_dialog_browser 6/6** (the Deactivate dialog by keyboard only, axe at 1440, 1024 and 375 px); check_tk8_deactivate_handover_browser 9/9; check_pf6_staff_browser 93/93; **j_75 12/0 twice** (the tasks journey #6764 touched). Locked out: check_ag11_deact 13/0; check_ij2_firm_from_platform 32/0; check_ij3_no_actor_header 39/0; qa's check_qa_6409_ij1_after_merge 31/31. Every one exit 0. | AG1-LEAVER (#6764), on IJ-1, IJ-2, IJ-3 and AG11-DEACT. QA-622 was closed in batch 1, and no other open bug names GJ13. |

The deactivation walk on staging (R15-C4, staging-walk) is the tech lead's run and is not repeated here: a cloud lane cannot reach staging (Lead 7's answer 1).

## Batch 4: GJ14 is part, not a pass (11/15 unchanged)

The run was on main **4874715276** (#6741 SA1B-KEYDATES merged; copy head 27ef3069c1). `lane.sh setup` was re-run first. Each check ran on its own isolated copy, headless, with live AI off (US$0).

| # | Journey | Result | Evidence (walk or check · PASS/FAIL · exit) | What it still needs |
|---|---|---|---|---|
| GJ14 | **Renewal or extension** | **part** | Second case for the client: check_case_rq03_second_case 38/38; check_case_rq04_client_kind 17/17. Linked cases: check_case_rq07_case_links 27/27; check_case_rq07b_links_page 18/18; **check_case_rq07b_links_page_browser 24/24** (RQ-07-P2, #6769). Key dates: **check_sa1b_keydates 28/28** (API, in process: a date on an approved decision makes one step and four reminders; a past date 422; a refusal makes none; another firm 404); check_csdl3_milestones_browser 22/22; check_csw4_walls 65/0; **j_77 77/0**. Every one exit 0. | **QA-1182** (Gap · Major, new): no screen lets staff type the status expiry; only `POST …/milestones/status-expiry` takes it. No file under `web/src` sends that route, and #6741 changed only the Government steps panel's words. The journey cannot be walked by screens (gate A, P-348 (3)). The check `tests/qa/check_qa_1182_status_expiry_screen.ts` failed then (1/3; it passes 3/3 on main since GJ14-FIX, #7074) and passes once a screen sends the route. Then qa walks that screen as a person before GJ14 counts. |

## Still to prove in this lane (read 14 Dec 06:3x UTC; updated at the merge of main a7d022a62f, 15 Dec)

| # | Waits on | State |
|---|---|---|
| GJ3 | — | done on main since this scorecard: GJ3 passed in `golden-journeys-2026-12-14b.md` (batch 9, main 7199656611) |
| GJ14 | qa's by-screens re-walk of the status-expiry form | GJ14-FIX (#7074) merged the form (`web/src/runtime/milestones.tsx`); QA-1211 (main's row for this finding) stays open until qa walks it as a person |

## Bugs

* **Closed: QA-1085** (Bug · Minor, GJ2) and **QA-622** (Gap · Major, GJ9 and GJ13) in batch 1; **QA-1073** (Gap · Major, GJ8) in batch 2. Batch 3 (GJ13) closed none: no open bug named it. Their rows moved word for word to `history/qa-bugs-closed-2026-12-13-gj-rewalk.md`. **New in batch 4: QA-1182** (Gap · Major, GJ14). Merge of main, 15 Dec: main already holds this finding as **QA-1211** (Gap · Major, from the parallel GJ14 walk `golden-journeys-2026-12-14b.md` on the same main 4874715276), so QA-1182 is not added to `BUGS.md` as a second open row; QA-1211 is the row to track, and `check_qa_1182_status_expiry_screen.ts` stays as a guard for the screen (it passes on main since GJ14-FIX, #7074).
* **No new bug in batches 1 to 3.** Batch 4's one new finding is QA-1182 above (tracked on main as QA-1211).

## Questions for the tech lead

1. GJ9 (and QA-622) is proven on a local copy plus isolated test and production boots. On Local, after a reload, the signed-out person falls back to the Studio's simulated person, as IJ-3's body says. I updated qa's own check (d) to that design rather than leave it red. Do you agree that this closes QA-622, with staging left to R15-C4? I recommend yes, because the person's own session is refused at the next request on every copy.
   **Answered, tech lead (Answers Lead, for Lead 7), on #6815, 13 Dec:** yes. QA-622 closes on the local copy plus the isolated test and production boots. Falling back to the simulated person after a reload on Local is IJ-3's design, and updating qa's check (d) to it is right. The staging proof stays with R15-C4.

## Not tested, and why

* **Headed walk:** not possible, because a cloud lane has no display. These are scripted person walks, headless.
* **Shared demo (:4400) and staging:** not walked, because the demo is not served on this cloud copy and a cloud lane cannot reach staging.
* **Keyed steps (Stripe):** the lane has no keys, so they are read from GitHub runs on main.
* **Committed PNGs:** the walks rewrote six committed PNGs under `screens/CS-D1u/`. They were restored and not committed (the same as in 13b).

## Questions for the tech lead (batch 4)

2. GJ14: should the status-expiry screen be a new small row, or a follow-up to SA1B-KEYDATES? The row's type said "runtime + screens", but its Done when named only the API check. I recommend a small screens row: a "Record the status expiry" form on an approved decision, which also offers a past-date refusal in words. Until then GJ14 stays part (QA-1182).
   **Overtaken, 15 Dec (merge of main a7d022a62f):** GJ14-FIX (#7074) added the form on Government steps; `check_qa_1182_status_expiry_screen.ts` now passes 3/3. QA-1211 waits for qa's by-screens re-walk; no answer is needed.
