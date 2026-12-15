# qa findings closed on 15 Dec 2026 by MINOR-SWEEP-E1 batch 2 (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8; kept under qa/reports so the qa PR opener can open the records PR: the tech lead may move it to history/)

Batch 2 (records and checks only, from the tech lead): open Minor rows above QA-292 that no open PR names or edits (128), code-read on main 714c202ef; each row closed here passed its own check twice on isolated copies (AI_LIVE off, US$0). Report: `qa/reports/2026-12-15-capability-minor-sweep-e1-b2.md`.

## QA-388 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by PL-17: a part keeps its place and the total never moves (`web/src/runtime/questionnaire.tsx:709`, "Nothing to answer here for now" instead of dropping the part). Run on main 714c202ef: `tests/runtime/check_pl17_grouping.ts` (pure) 32/32 twice, exit 0 ("property 4 (QA-388)" and "caseView 4 (QA-388): … \"Part n of N\" keeps its N" PASS, N = 14 throughout); and its browser counterpart on the finished story, `tests/check_pl17_grouping_browser.ts`, 22/22 twice, exit 0 ("PL17-W 375px: "Part n of N" keeps N = 105 on every part opened" PASS both times), each on a fresh isolated copy.

Row as it stood:

| QA-388 | UX · Minor (qa walk BK-1 (bake baseline), main 8fc65d0b9, 10 Nov ~23:30 IST) | C6.2 · EXPERIENCE (feedback and state) | main 8fc65d0b9 | **The questionnaire's "Part n of N" total jumps while the client answers.** One family case (principal, spouse, child under 5), answered part by part with Save and continue: "Part 7 of 59" → "Part 8 of 58" → "Part 17 of 66" → "Part 42 of 72" → "Part 65 of 65". Parents and siblings parts appear as answers come in, so the client sees the end move away and back. **Walk 0 (main 68a7b59d1, 11 Nov):** seen again (59, 58, 66, 72, 65), and Save and continue then skips the parts inserted before the client's place: 5 parts (both adults' "Applicant", the spouse's "US PR card", the child's "Dependant(s)", one "National identity document") were Not started when the last part said done; the overview's "60 of 65 parts done" and "Continue where you left off" recover it. | screens: tech lead assigns | Open |

## QA-864 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed with QA-929 (closed 13 Dec, Majors retest C): `tests/check_pf22s_views_browser.ts:323-327` waits on the focus state (`waitForFunction`) instead of a same-tick read. Run on main 714c202ef, each on a fresh isolated copy (PLATFORM_IDENTITY=local): `check_pf22s_views_browser.ts` 50/50 twice, exit 0; the keyboard steps ("↓ on Views opens the menu …; Escape closes it and focus returns to Views" and the QA-929 late-focus fail case) PASS both times.

Row as it stood:

| QA-864 | Bug · Minor (test-only, flaky; qa after-merge nightly 47493440539, 5 Dec; for the flaky-fix lane, "Retry fix") | R1.95 · `check_pf22s_views_browser.ts` (red on main; 6 of 17 queue batches in 6 h) | main 1921de594 | **The keyboard step reads the focus before the menu returns it.** Step 324: after Escape, `close()` moves focus back to Views in `setTimeout(…, 0)` (views-menu.tsx:62), but the check evaluates `document.activeElement` at once; `opened` is also counted at once after ArrowDown. Product correct: local 49/49 on a fresh copy (e89286338). Fix: wait for the menu to detach and for focus (`waitForFunction(() => document.activeElement?.hasAttribute('data-views-open'))`), and `waitFor` the menu after ArrowDown. Evidence: `reports/2026-12-05-after-merge-nightly.md`. Owning lane: flaky-fix. **Sweep D, 14 Dec (main f383b08e10):** still failing: the fix is on main (check_pf22s_views_browser.ts:323-325, QA-929's wait on focus), but it is the same step as QA-929 (Major, open, BACKLOG row QA929-VIEWS-FOCUS): left to close with QA-929 (`qa/reports/2026-12-14-explore-close-by-evidence-d.md`). |

## QA-1161 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by MINOR-BATCH-S6 part 1 (34dc62f94d): `web/src/modules/client-money/trust/home.tsx:21-23` names why the page is refused ("This page reads your clients' invoices, so it needs that permission."); the heading stays "Money" by AG-6-59. Run on main 714c202ef, each on a fresh isolated copy (AI_LIVE off, PLATFORM_IDENTITY=local, the Sample firms): `tests/check_s6_refusal_states_browser.ts` 18/18 twice, exit 0, no FAIL line; its "S6 D QA-1161" lines PASS both times.

Row as it stood:

| QA-1161 | UX · Minor (qa milestone M3-UI scoring, 13 Dec; number self-assigned, a block clear of open qa PRs up to QA-1146) | ADOPT-19 NoAccess · BIC-18 (read-only says why), §5 plain words | main e57e8e959 (isolated copy qa_m3, Sample firms; configured checkpoint for the field) | **A Read-only person opening Money › Trust is told the page needs "Invoice: show", under the heading "Money".** The reason names a permission that does not match the page they opened, and the page does not say it is Trust. Expected: the page's name in the heading and the permission that page checks, in words the person can pass to the Owner. Actual: h1 "Money"; "It needs the \"Invoice: show\" permission." (Exports and Booking types read well: "Billing: export", "Booking event type: list".) Evidence: `ADOPT-19-no-access-trust-375.png`; check `studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs` (fails today) | screens | Open |

## QA-1162 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by MINOR-BATCH-S6 part 1: `web/src/components/ui/feature-off.tsx:28` adds "Go to your home". Run on main 714c202ef, each on a fresh isolated copy (AI_LIVE off, PLATFORM_IDENTITY=local, the Sample firms): `tests/check_s6_refusal_states_browser.ts` 18/18 twice, exit 0, no FAIL line; its "S6 C QA-1162" lines PASS both times.

Row as it stood:

| QA-1162 | UX · Minor (qa milestone M3-UI scoring, 13 Dec; number self-assigned, a block clear of open qa PRs up to QA-1146) | ADOPT-19 FeatureOff · BIC-18 (states drawn and teaching), EXPERIENCE §1 [M] clear empty states | main e57e8e959 (isolated copy qa_m3, Sample firms; configured checkpoint for the field) | **With trust off, Money › To move (and Trust, Monthly check) shows only "This page is not available for your firm." under the heading "Money".** No next step and no link in the state, and the heading does not name the page. AG-6-59 keeps the trust word out, so the fix is a way on ("Go to your home", as NoAccess has) and the page's own neutral name, not more words about trust. The side menus still work, so it is not a dead end. Evidence: `ADOPT-19-feature-off-to-move-375.png`; check `studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs` (fails today) | screens | Open |

## QA-1164 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by MINOR-BATCH-S6 part 1: `web/src/modules/platform/frame.tsx:119-124` NOT_FOUND_CRUMB, a page not found names no area in its trail. Run on main 714c202ef, each on a fresh isolated copy (AI_LIVE off, PLATFORM_IDENTITY=local, the Sample firms): `tests/check_s6_refusal_states_browser.ts` 18/18 twice, exit 0, no FAIL line; its "S6 E QA-1164" pass and fail-side lines PASS both times.

Row as it stood:

| QA-1164 | UX · Minor (qa milestone M3-UI scoring, 13 Dec; number self-assigned, a block clear of open qa PRs up to QA-1146) | ADOPT-03 not-found inside the staff shell · UXL-05 (where am I) | main e57e8e959 (isolated copy qa_m3, Sample firms; configured checkpoint for the field) | **A wrong address under Firm settings (/platform/no-such-page) shows the crumb "My account › Page not found".** The body and the menus are right (in the shell, "Back to Home"); only the crumb names the wrong area. Expected: "Firm settings › Page not found" (or no area). Evidence: `ADOPT-03-staff-not-found-1440.png`; check `studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs` (fails today) | screens | Open |

## QA-1180 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by MINOR-BATCH-S6 part 1: `web/src/modules/platform/automation/automatic-messages-page.tsx:126` shows the shared NoAccess state on a refusal; `tests/sweep/known-findings.json` no longer lists QA-1180. Run on main 714c202ef, each on a fresh isolated copy (AI_LIVE off, PLATFORM_IDENTITY=local, the Sample firms): `tests/check_s6_refusal_states_browser.ts` 18/18 twice, exit 0, no FAIL line; its A lines labelled QA-1180 PASS both times.

Row as it stood:

| QA-1180 | UX · Minor (evidence lane, ALL-SCREENS-SWEEP, 13 Dec; number self-assigned, a block clear of main) | R1.36 Automatic messages (PF-20s) · ADOPT-19 (one not-allowed state) | main e57e8e959 (isolated copy, Sample firm) | **A Case Officer opening Firm settings › Automatic messages gets the page's heading and "Could not load the automatic messages" with the 403's words, not the not-allowed state.** `GET /api/front-office/automation/recipes` answers 403 (agent/template:configure). Expected: the shared not-allowed state ([data-no-access], "You don't have access to this", ask the Owner or Admin), as Import and the money lists show. Check: `tests/check_all_screens_sweep_browser.ts` finding `access:no-not-allowed-state:/platform/automatic-messages:officer` (in `tests/sweep/known-findings.json` until fixed; FIXED is printed when it goes). | screens | Open |

## QA-1181 — closed 15 Dec 2026, sweep E1 batch 2

Proof: Fixed by MINOR-BATCH-S6 part 1: `web/src/modules/platform/automation/timings-page.tsx:110` shows NoAccess on a refusal. Run on main 714c202ef, each on a fresh isolated copy (AI_LIVE off, PLATFORM_IDENTITY=local, the Sample firms): `tests/check_s6_refusal_states_browser.ts` 18/18 twice, exit 0, no FAIL line; its A lines labelled QA-1181 PASS both times.

Row as it stood:

| QA-1181 | UX · Minor (evidence lane, ALL-SCREENS-SWEEP, 13 Dec; number self-assigned) | PF-20s Advanced › Timings · ADOPT-19 | main e57e8e959 (isolated copy, Sample firm) | **A Case Officer opening Firm settings › Advanced › Timings sees the page drawn while its data call (`GET /api/front-office/automation/recipes`) answers 403, with no not-allowed state.** Expected: the shared not-allowed state, as QA-1180. Check: the same suite, finding `access:no-not-allowed-state:/platform/advanced/timings:officer`. | screens | Open |

