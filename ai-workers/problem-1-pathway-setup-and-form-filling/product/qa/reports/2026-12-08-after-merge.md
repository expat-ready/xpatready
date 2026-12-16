# qa after-merge 8 Dec 2026 (cloud qa, Opus 5.5 medium; main 8dcbd8138; live AI off, US$0)

Started by: the tech lead's ask, "/qa after-merge", scope origin/main from 434951a0cf to its head: the app-code merges
#5715, #5791, #5724, #5606, #5721, #5767, #5690, #5638, newest first. Isolated copies only (qa_* databases, ports
+16000 for suites, the walks' own copies); never the Mac :4400. Mark nothing Works for R1.3, R1.5, R1.52 (their
last PRs are still open).

## Verdict
**Main is ready for these eight merges: none of them broke a Works row.** Every check the eight PRs added or changed is
green on main's head, except two steps of the IR-6 check that fail only at night, UTC time (a dating mistake in the
test, QA-920). Two Works walks are red on main, R1.100 (j_100 W4) and R1.77 (j_77 W3). In both, the app is right and
the journey is stale: it still expects words that IR-9 (#5590) and IR-2a changed on purpose on 7 Dec, before this
scope (QA-921, Major because push walks do not gate, so nobody saw it). New: 0 Blocker · 0 Critical · 1 Major ·
2 Minor.

## Scored line per merged PR (journey-test scale /10; P-606: no row verdict while a part is missing)
| PR | What | Checks on main 8dcbd8138 (local) | Score | Row |
|---|---|---|---|---|
| #5715 | FO-11 (d) WhatsApp inbound webhook, STOP opt-out | check_fo11_whatsapp_inbound 61/61; touched: pf21d_fo_eraser 85/85, pf24_secrets 84/84, pf28_inputs 52/52, pf26 19/19, fo1a 124/124, b164 68/68; j_3 33/34 (QA-897 only) | **9/10** (API only: no screen to walk yet) | R1.52 parts missing |
| #5791 | FO-11 (b)(c) firm connects its WhatsApp account; templates; opt-in/out | check_fo11_whatsapp 95/95, check_fo11_contact 34/34 | **9/10** (API only; 6 routes no page uses yet, graph G3) | R1.52 parts missing |
| #5724 | IR-6 case page Overview, readiness ring, "On this page" index | check_ir6_case_overview_browser 44/46 (2 FAIL = QA-920, a test clock fault; the app shows "due today" correctly for Toronto); csnt1d panel 56/56, qa427 client card 17/17, bk4c 16/16; walks j_76 29/29, j_72 31/31 | **8/10** (−1 the night-time red check, −1 axe/zoom covered by the check only, no headed walk here) | no R1 row moves |
| #5606 | CS-W4 part 3a: party and evidence tables walled | csw4_walls 53/53, pf12_walls 111/111, csw1_part2 17/17, c64_storage_api 48/48; j_3 33/34 (W4 still QA-897) | **8/10** (the case-side read still leaks, QA-897, by its own "not yet run") | R1.3 Partial |
| #5721 | records: CS-W4 part 3c PR body, module card | no app code | not scored (records) | — |
| #5767 | PF-4bp part 3: Sign in with a passkey; Add a passkey | pf4bp_passkey_page_browser 42/42, pf4bs_signin_page_browser 32/32, pf4b_session_reads 57/57; j_5 41/41 | **9/10** (passkey ceremony on the local stand-in only; Cognito refresh is part 4) | R1.5 Partial |
| #5690 | PF-19mc Microsoft 365 mailbox adapter (Graph) | pf19mc_graph 62/62, pf19mc_connect 85/85, pf19mi_inbound 96/96 | **9/10** (recorded Graph answers; no live tenant, by design) | R1.52 parts missing |
| #5638 | records: IR-2d PR body draft | no app code | not scored (records) | — |

#5767's own PR walks (run 47856431240) were red on j_100, j_77, j_57, j_10 and j_3. None of them is caused by #5767:
j_100 and j_77 are QA-921 (stale since 7 Dec), j_57's 14 FAIL need Stripe test mode (R1.57's known run condition),
j_10's 2 FAIL are QA-863, j_3's is QA-897. Main's push walk after #5767 (run 47887903790) shows the same counts for j_10, j_57 and j_3; it did not walk j_100 or j_77, which I walked locally.

## Regressions first (Works rows)
| Row | Walk on main 8dcbd8138 | Finding |
|---|---|---|
| R1.100 | j_100 26/27 local; same on #5767's PR walk | W4 wants the raw version id; the page shows it as a date since IR-9. Step shot 020: Sample ribbon on the page, all three acceptances with who, document, version (date) and time. **App right; journey stale (QA-921).** Also QA-922 (the time is an all-number date). |
| R1.77 | j_77 76/77 local; same on #5767's PR walk | W3 wants "(Sample)" after each outcome; IR-2a put one Sample ribbon on the page instead. **App right; journey stale (QA-921).** |
| R1.76 | j_76 29/29 | IR-6 moved the panels into the Overview's order; nothing lost. |
| R1.72 | j_72 31/31 | the case page still opens from the handover. |
| R1.10, R1.57 | GitHub push walk 47887903790: j_10 19/21, j_57 12/26 | unchanged known causes (QA-863; Stripe test mode). |
| Other Works walks on main's push runs since #5767 | 20 journeys, counts unchanged | no new FAIL. |

I did not demote R1.100 or R1.77: their behaviour meets the row (P-70, the newer decisions IR-9 and IR-2a). That
choice is the Lead's to confirm (question 1).

## Bugs (new)
* **QA-920** Bug (test) · Minor · IR-6: the check dates "yesterday" in UTC; red 00:00–05:00 UTC. Lane: screens.
* **QA-921** Bug (test) · Major · R1.100, R1.77: two Works journeys stale after IR-9 and IR-2a; red on main unseen. Lane: screens.
* **QA-922** UX · Minor · R1.100: Settings → Terms "Accepted" is "12/8/2026, 1:34:57 AM" (bare toLocaleString()). Lane: screens.
Replayable: `tests/qa/check_qa920_922_clock_words.ts` (0/2 today); QA-921's are the journeys themselves.
Unchanged and still seen: QA-897 (j_3 W4), QA-863 (j_10).

## Underneath
* Suites: `run-suites.sh --only` with the 23 suites the eight PRs added or touched: 22 PASS, 1 FAIL (IR-6, QA-920).
* API: WhatsApp webhook signature, delivery states, STOP; mailbox connect and Graph errors; passkey start and finish
  with a foreign-site passkey; walls between firms on party and evidence tables. All probed by the checks above (valid,
  invalid, wrong firm, replay), all green; I read their results, not each response's shape by hand.
* Graph (P-86, `qa/GRAPH.md` on 8dcbd8138): G1 0 · G2 0 · G3 415 (was 371) · G4 0 · G5 0 · G6 23. The new G3 lines
  from this scope (6 WhatsApp routes, 4 passkey routes, mailbox connect/check/disconnect/callback, fake-mailbox consent)
  are reached by the PRs' checks through `post()`/`fetch` helpers that graph.mjs does not parse (it reads only
  `call("METHOD", …)`). The WhatsApp routes are API-only for now. No BUGS row; suggestion below.
* Coverage (c8): not run this round.

## Not tested
* The full Works smoke on GitHub: the walks dispatch is refused to this cloud lane (it must ask the Lead). I used main's
  push walks after #5767 (20 journeys) plus 6 local walks instead (question 2).
* Headed walks (no browser pane here); the 400/1024/1440 px, 200% zoom and axe checks ran inside the browser checks
  (IR-6 at 375 px and 200% zoom, axe clean), once each, not twice.
* The shared demo (:4400): none in a cloud container.
* The IR-6 check after 05:00 UTC (it should go green then; not waited for).

## Questions for the tech lead
1. R1.100 and R1.77: their walks are red on main only because the journeys are stale (QA-921). Do they stay Works
   until the journeys are updated, or go into `qa/REGRESSION-HELD.md`?
2. Please dispatch walks on main 8dcbd8138 for the whole Works set (90 journeys plus j_3, j_5); this lane cannot.

## Suggestions
* graph.mjs: also read `post(`/`get(`/`fetch(` calls in tests, so G3 shows only routes nothing reaches. *Later · Scaffolding.*
* Make a push walk with a new FAIL on a Works row post a line to the Lead (QA-921 went unseen for a day). *Needed for the proof · Scaffolding.*
