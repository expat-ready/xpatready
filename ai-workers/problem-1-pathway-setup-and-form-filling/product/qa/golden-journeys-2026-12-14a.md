# Golden-journey scorecard, 14 Dec 2026 (a): GJ re-walk (R1.GJ; previous `golden-journeys-2026-12-13d.md`, 10/15)

**qa milestone golden journeys, lane "GJ re-walk", next batch** (P-1009: a journey counts only when proven). The plan: GJ13 now, because AG1-LEAVER (#6764) merged on 13 Dec as 4303af91ce. Then GJ3 once AG18-CASE (#6661) merges, and GJ14 once SA1B-KEYDATES (#6741) merges. RQ-07-P2 (#6769) has already merged, as 741799ac66. The open PRs' state is polled every 20 min.

The run used a cloud qa copy on main **9675287cec** (#6892). `lane.sh setup` ran on that head first, so the copy ran the merged app. Live AI was off, so the run cost US$0. Nothing in the app was changed. The one test change is qa's own new check, `tests/qa/check_qa_gj13_offboarding_screens.ts`. Every walk and check ran on its own isolated copy, never on :4400. All runs were headless, because a cloud copy has no display. Logs and recordings stay on the qa copy (`studio/var/walks/gj13-j_5`, the scratch logs).

## Batch 3: GJ13 proven (10/15 → **11/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, **GJ13**, GJ15)

| # | Journey | Result | Evidence on 9675287ce (walk or check · PASS/FAIL · exit) | What closed it |
|---|---|---|---|---|
| GJ13 | **Staff off-boarding** | **pass** | **qa's new check_qa_gj13_offboarding_screens 10/10, twice** (by screens, below). check_ag1_leaver_handover 95/0. check_ag1_leaver_dialog_browser 6/6. check_tk8_deactivate_handover_browser 9/9. check_ag11_deact 13/0. check_ij2_firm_from_platform 32/0 (these five through `run-suites.sh --only`). **check_qa_6409_ij1_after_merge 31/31** (the deactivated person, by the sign-in page). **j_5 41/0** (`walk.mjs`: sign-in with two steps, then deactivate, then the next click shows the sign-in card, then signing in again is refused in words). Every one exit 0. | AG1-LEAVER (#6764, merged 4303af91ce), the last missing part. IJ-1, IJ-2, IJ-3 and AG11-DEACT were already on main. The parts' bugs (QA-622, QA-1075) were closed earlier. |

**GJ13 by screens** (`tests/qa/check_qa_gj13_offboarding_screens.ts`, new; the Sample firm's Owner at 1440 px; copy qa_gj13 :4475). The leaver's own browser was open on My tasks, and the colleague had their own browser. A real Visitor visa case was opened through the API (case opening is not under test here), and the leaver and the colleague were put on its team:
* **o1** Team › the leaver's row › Deactivate. The dialog lists the leaver's open work (tasks 2, leads 1, cases 1) and pre-selects a colleague on their case, with "Suggested: already on 1 of …'s 1 open case." The leaver and a Billing person are not offered. The Owner then picks the colleague.
* **o2** "Hand over and deactivate" with no reason → "Give a deactivation reason (1 to 200 characters)." appears in the dialog. The leaver stays ACTIVE and keeps both tasks.
* **o3** A reason, then a **double click** → "… is deactivated. 4 open items moved to <colleague>." Underneath: DEACTIVATED, with **one** `platform.staff.deactivated` audit line. Both tasks and the lead are the colleague's, and the leaver has no case slot left.
* **o4** The leaver's open tab: their next click (Cases) is refused. `GET /api/runtime/cases` returns 401, `at-risk` returns 401, nothing returns 200, and the page says "Your sign-in is no longer valid". Their platform session (`/api/platform/me`) returns 401.
* **o5** The colleague's My tasks lists both handed tasks. The leaver's case opens for them: every case call returns 200, and there is no "could not be opened".
* **o6** Team › Inactive lists the leaver. Deactivating another person does not offer the leaver. After Cancel, that person stays active.
* **o7** The Team page with the leaver's panel at 1024 and 1440 px has no sideways scroll, and axe finds 0 serious. There was no page error.
* **o8** The walk ends at the next capability's first step (R1.5, a replacement): "Invite people" opens its panel with an email field.

How the check got to 10/10 (every fix was to the check's own setup; nothing in the product changed):
* **Try 1, 5/7.** The case seeded by SQL had no release pin, so the case page said "No such case" (409 underneath, for the Owner too). Also, the Team page's Inactive person was looked for on Active.
* **Try 2, 7/10.** On a real case, the Owner's own case opening also puts a Sample officer on the team. Two people then share the leaver's one case, and the suggestion picked the other one. The check now asserts that the suggestion is someone on the case, and the Owner chooses the colleague. Separately, the case page reads `/cases/:id/…` sub-routes, so the check now counts all of them.
* **Tries 3 and 4: 10/10 each.**

**The off-local half of "locked out on leaving" (IJ-3):** check_ij3_no_actor_header **timed out twice on this copy**: once next to j_5, and once alone. Both times its 120 s client limit ran out at `POST /demo/load {sample: configured}`, before any assertion about the product. In 13d it passed 39/0 on its second try. Neither `api/src/features/case-firm-door.ts` nor the check has changed since then (`git diff 1624c66b80 origin/main` on both: empty), and AG1-LEAVER does not touch them. So the 13d proof stands. On GitHub, the pr-suites push run on AG1-LEAVER's merge (4303af91ce, run 49140492410) was still in progress when this was written. GJ13's lock-out step itself is proven above on the local copy (o4, check_qa_6409 (d), j_5 W3).

## Still to prove in this lane (polled with gh every 20 min)

| # | Waits on | State |
|---|---|---|
| GJ3 | AG18-CASE, #6661 (QA-1069) | open (13 Dec 18:3x UTC) |
| GJ14 | SA1B-KEYDATES, #6741 (RQ-07-P2 #6769 merged 741799ac66) | open (13 Dec 18:3x UTC) |

Out of this lane: GJ7 and GJ10 (STATE: "GJ7 and GJ10 out").

## Bugs

* **No new bug.** No bug was open for GJ13: AG1-LEAVER was a missing part (P-606).
* **Noted, no row:** AG1-LEAVER-LOCK (#6796, open) hardens the later hand-over (`POST …/hand-over`) against a sender who is deactivated mid-request. It is not a step of GJ13's walk, so it does not hold the verdict.

## Questions for the tech lead

1. GJ13's off-local lock-out rests on IJ-3's 13d proof (39/0 on 1624c66b8; door and check unchanged since), because check_ij3 times out at sample loading on this cloud copy. Is that enough with the local proof, or should the pr-suites run on 4303af91ce be read first? I recommend that it is enough: AG1-LEAVER changes neither file.

## Not tested, and why

* **Headed walk:** not possible, because a cloud lane has no display. These are scripted person walks, headless.
* **400 px:** the new walk checks 1024 and 1440 px. At 375 px, the dialog itself is covered by check_ag1_leaver_dialog_browser (AG1D-4).
* **Shared demo (:4400) and staging:** not walked, because the demo is not served on this cloud copy and a cloud lane cannot reach staging.
