# Golden-journey scorecard, 14 Dec 2026 (b): GJ re-walk (R1.GJ; previous `golden-journeys-2026-12-14a.md`, 11/15)

**qa milestone golden journeys, lane "GJ re-walk", next batch** (P-1009: a journey counts only when proven by this lane's walk). This lane replaces the qa lane of the same title from the old account (account switch, 14 Dec). The plan: GJ14 now, on main **4874715276** (SA1B-KEYDATES #6741 merged). Then GJ3 once AG18-CASE (#6661) merges, and GJ10 once CP1-PORTAL-Q (#6805) merges; both PRs are polled.

The run used a cloud qa copy on main **4874715276** (`cloud-setup.sh`, then `lane.sh setup`). Live AI was off, so the run cost US$0. Nothing in the app was changed. The one test change is qa's own new check, `tests/qa/check_qa_gj14_renewal_screens.ts`. Every walk ran on its own isolated copy (qa_gj14 :4476), never on :4400. All runs were headless, because a cloud copy has no display. Screenshots stay on the qa copy's scratch folder.

## Batch 4: GJ14 walked, **fail** (score stays **11/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15)

| # | Journey | Result | Evidence on 4874715276 | What holds it |
|---|---|---|---|---|
| GJ14 | **Renewal or extension** | **fail** (every part merged, P-606, so scored) | **check_qa_gj14_renewal_screens 25/27, twice** (same two lines both runs; exit 1). Builder check `check_sa1b_keydates.ts` 28/28 exit 0 (scratch database). | **QA-1210** (Bug · Critical): the status expiry step is refused `409 DECISION_SUPERSEDED` on every decision recorded through the app. **QA-1211** (Gap · Major): no screen records the status expiry. |

**GJ14 by screens** (the Sample firm's Owner at 1440 px; a client the firm won with a clear conflict check, its Visitor visa case opened from the offer and filed through the API: opening and filing are GJ1/GJ5's, not under test):
* **k1 pass.** Case page › Decision and closing › Record a decision… with nothing chosen → "Choose the outcome." in the dialog, nothing written. Approved, the letter's date, a note → the filing reads "Approved · decided 11 Dec 2026"; one DECISION row underneath.
* **k2 FAIL, two ways.**
  * *By screens:* the case page has no control to type the status expiry. Government steps › Record a step lists only the generic steps (no status expiry), and `web/src` calls no `…/milestones/status-expiry`. → **QA-1211**.
  * *Underneath:* the API door itself refuses the case's only decision: `409 DECISION_SUPERSEDED`, "This decision was corrected since", with 1 decision on the filing. The database stamps `recorded_at` with microseconds (`now()`, e.g. 01:50:35.948193); `case-status-expiry.ts:55` compares it with the millisecond Date Prisma read back, so the decision is "later" than itself. With that test row's stamp truncated to milliseconds, the same call gives 201 (line "k2 cause" PASS). The builder's check misses it because its fixture decisions carry whole-second times. → **QA-1210**.
  * To walk the rest, the check records the step through the API after that truncation (test data only, named in the check).
* **k3 pass.** A second record with a past date → 422 `DATE_PAST`, nothing more written. Government steps shows "Status expiry (from the decision letter) · Letter of 11 Dec 2026 · Due Tue 18 Jan 2028 · in 400 days · Ref. SAMPLE-LETTER-GJ14" and "Reminders planned: Fri 17 Dec 2027 (30 days before, moved to the open day before), Mon 3 Jan 2028 (15 days before), Tue 11 Jan 2028 (7 days before), Fri 14 Jan 2028 (2 days before, moved to the open day before)". Underneath: one open `status_expiry` line tied to the decision, due on the typed date. The reminder's delivery to the lead representative and officer on its day is check_sa1b_keydates K2 (fake clock), 28/28.
* **k4 pass.** "New case from this case" on the decided case → the client's page, New case panel, "Linked to C-2026-00002", kind preset **Re-application of**. Open the case (double click) → the new case's page; underneath **one** new case for the same client and **one** ACTIVE `REAPPLICATION_OF` link from it to the earlier case.
* **k5 pass.** New case: "Linked: C-2026-00002 (re-application of)", a link. Earlier case: "Linked: C-2026-00003 (re-applied as)", a link, and its status expiry still open.
* **k6 pass.** axe 0 WCAG 2.2 A/AA violations on the decided case page with its step, the panel and the new case page. No sideways scroll at 400, 1024 and 1440 px. No page error.
* **k7 pass.** The walk ends at the next capability's first step: the new case opens as a working case (Overview, Readiness 0%, its team), with no "could not be opened".

How the check got to 25/27 (fixes to the check's own setup only, nothing in the product): the first runs waited on the decision dialog's body for a footer button; used a client with no conflict check, which RQ-03's door rightly refuses ("Record a conflict-of-interest check for this client first"); and read the earlier case's steps before they loaded. The last two runs: 25/27 each, the same two k2 lines.

## Still to prove in this lane (polled with gh)

| # | Waits on | State |
|---|---|---|
| GJ3 | AG18-CASE, #6661 (QA-1069) | open (14 Dec ~01:55 UTC) |
| GJ10 | CP1-PORTAL-Q, #6805 | open (14 Dec ~01:55 UTC) |
| GJ14 | QA-1210 and QA-1211 fixed | re-walk with the same check |

## Bugs

* **New: QA-1210** (Bug · Critical, runtime) and **QA-1211** (Gap · Major, screens). Both rows in `qa/BUGS.md`; one replayable check, `tests/qa/check_qa_gj14_renewal_screens.ts`, whose k2 lines fail today and pass when fixed.

## Questions for the tech lead

1. QA-1211: SA1B-KEYDATES' row says "runtime + screens", and #6741 merged API only. Does GJ14 need the screen to pass (my reading: yes, a journey is walked by screens, P-1009), and which lane takes a SA1B-KEYDATES-UI row? I recommend the case-page Government steps section: an "Add status expiry" act shown on an approved decision.

## Not tested, and why

* **Headed walk:** not possible, because a cloud lane has no display. These are scripted person walks, headless.
* **Shared demo (:4400) and staging:** not walked, because the demo is not served on this cloud copy and a cloud lane cannot reach staging.
* **The reminder arriving on its day** in a browser: it is 30 days away on a live copy; proven with a fake clock in check_sa1b_keydates K2.

## Hand-over (the PR comment was refused in this session, so it is kept here)

Hand-over: done GJ14 walked by screens on main 4874715276 — fail (11/15 stays), QA-1210 Critical + QA-1211 Major, check_qa_gj14_renewal_screens 25/27 twice / next GJ3 when #6661 merges, GJ10 when #6805 merges (both open), GJ14 re-walk after QA-1210 and QA-1211 / head: the commit that adds this line / restart yes
