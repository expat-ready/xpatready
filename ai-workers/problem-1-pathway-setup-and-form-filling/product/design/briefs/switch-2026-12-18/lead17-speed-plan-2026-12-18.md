# Speed plan: Film 1 with every shell part, Film 2 with LMIA, bugs in batches (Lead 17 helper draft, Fri 18 Dec 2026, 12:1x IST)

For the Lead to check and send to the desk. Read-only from origin/main (tip 042b3d41de, 11:55 IST) and origin/lead/2026-12-17 (3e7e26b3a1). The GitHub API was not called (abuse limit), so open-PR states below come from branch names and the records, not from GitHub: **Unconfirmed** where it matters. Decisions: P-1107, P-1108, P-1109 (DECISIONS.md on lead/2026-12-17, last three rows).

## 1. The answer in one line
**Film 1's final take fits Mon 21 Dec, not Sun 20, and only if the five conditions in §2 hold.** Sun 20 carries the practice take and Parts 1-3 on the screens merged by then (P-1098, P-1084). If any shell part misses the Sun 20 14:00 IST cut-off, the final take moves to Tue 22 Dec. **Film 2 (with LMIA, P-1108) stays planned Mon 4 Jan 2027, earliest Tue 29 Dec** (`evidence/scope-and-films-2026-12-18.md` §2 "Dated plan"). Its long pole is R1.98: 21 of 23 employer Must items are missing (BACKLOG R1.98-REOPEN, lead branch line 2415). Starting its data, script and gate row now takes days off the tail, but not that build.

## 2. Conditions for Mon 21 (each is a yes/no the desk can check)
1. **Film-path WIP raised:** P-1093 caps build lanes at 5 and open product PRs at 8 (DECISIONS P-1093). This plan runs 8 new film-path lanes on top of the ones in flight. P-1107 names "film-path WIP" as a technique, but no number is recorded. **Proposal:** film-path lanes sit outside the 5-lane cap until Film 1 is recorded, with up to 14 open product PRs. The Lead records it as one row, and the WIP-cap enforcer (branch `claude/runtime-wip-cap`, **Unconfirmed** state) reads it.
2. **Main green and MAIN-GREEN-3 merged at the founder's 20:00 slot** (lead branch BACKLOG line 2192; P-1099). Batch failures of 33-41% come "mostly on main's own reds" (P-1103).
3. **The serial files clear in this order by Fri 18 night:** `components/frame.tsx`: #7631 (UI-1a) → #7572 (SETTINGS-NO-TAB) → #7630 (STRAY-PICKER-SESSION). `runtime/cases.tsx`: #7627 (QA-1343 part) → #7634 (UI-6, the desk's Ready) → #7679 (UI-8). Measured file lists come from the branch diffs: `claude/ui-shell-a-ui1a-tokens`, `claude/settings-no-tab`, `claude/film-majors-qa1342-picker-session` all touch `components/frame.tsx`; `claude/film-majors-qa1343-clients-notfound`, `claude/ui6-case-header` and `claude/ui8-open-case-panel` all touch `runtime/cases.tsx`.
4. **The last shell merge lands by Sun 20 14:00 IST.** After it come a staging deploy, a green nightly (FILM-1-READY line 6) and the sweeps (lines 9 and 17, about one working day, scope-and-films §2).
5. **The founder's look (P-1052) on the built shell** happens Sun 20 evening, from the shots in each PR (FILM-1-READY line 21: "UI-SHELL-POLISH merged and the founder's look OK").

## 3. Timeline (IST)
| When | What merges or starts | Waits on |
|---|---|---|
| **Fri 18, by 14:00** | #7631 UI-1a merges (approved, queued: Lead 17 hand-over). **Start 8 lanes (§9)**: UI-9, UI-1b (test helpers first), UI-4 (part a), UI-7, CORP-GOLDEN, BB-B now; UI-10 when #7572 merges; UI-3 when #7677 merges | the account switch (§8 risk 3) |
| Fri 18, evening | #7677 UI-2, #7572, #7630, #7627, #7634 UI-6, #7679 UI-8, #7693 BB-A, #7708, #7678 | reviews, queue |
| Fri 18, 20:00 | founder's pipeline slot: MAIN-GREEN-3, #7700 | founder |
| **Sat 19, by 12:00** | UI-SHELL-TESTS (helpers), UI-5, UI-7, UI-4a, UI-1b | #7631, #7572, #7630 |
| Sat 19, by 18:00 | UI-10, UI-3b, UI-4b, UI-A2, BB-B, CORP-GOLDEN; starter video (P-1098) | UI-1b + UI-2 for UI-4b |
| **Sun 20, by 14:00 (cut-off)** | UI-3a (after UI-4b), UI-9 (after #7679), UI-8b (after #7679) | as listed |
| Sun 20, afternoon | staging deploy; nightly dispatched; practice take and Parts 1-3 (P-1098) | main green |
| Sun 20, evening | founder's look on the built shell (desk shows shots); bug batches C, D, G, I start | look |
| **Mon 21** | sweeps 08:00-12:00 (investor-eyes, staging, scenes dry run); **Film 1 final take** | FILM-1-READY all 30 lines |
| Mon 21-Thu 24 | bug batches (§5); Film 2 golden data, IR-2e, script; R1.98 lanes | §6 |

## 4. UI-SHELL split by file (concept §8, §12; remaining: UI-3, UI-4, UI-1b, UI-9, UI-10, UI-5, UI-7, UI-A2, plus UI-8b)
No two lanes hold the same file at the same time. A lane that must wait builds in its own new files first and wires into the shared file last.
| Lane | Parts (one PR each, in order) | Files it owns (`web/src/…`) | Starts |
|---|---|---|---|
| A (session of #7631/#7677) | UI-2 #7677, then **ends** (its later parts move to lanes E and F so each starts at once) | `modules/platform/frame.tsx`, `nav-config.ts`, `settings-menu.tsx` until #7677 merges | in flight |
| D (new, brief UI-1b) | **UI-SHELL-TESTS** (helpers, tests only) → **UI-1b** | `tests/lib/` helpers + the 63 `Sign out`/menu and 21 `data-where` test files (78 in all, `git grep` on main; concept §8 said 65); then `components/frame.tsx` WhereLine/useWhere/PageScaffold crumbs, `design/TEAM-PATTERNS.md` B1 | helpers now; UI-1b after #7631, #7572, #7630 |
| E (new, brief UI-4) | **UI-4a** (colour in the branding header read, API only) → **UI-4b** (header look) | `api/…/branding` header read + its test; then `components/frame.tsx` header part and `modules/platform/frame.tsx` | 4a now; 4b after UI-1b + UI-2 merge |
| F (new, brief UI-3) | **UI-3b** (Leads in the one shell) → **UI-3a** (user menu, collapsible groups) | `sales-frame.tsx`, `modules/front-office/routes.tsx`, `nav-config.ts` (3b); `account-sections.ts`, `home/release-one-menu.ts`, a new user-menu file, `modules/platform/frame.tsx`, the helper body in `tests/lib` (3a) | 3b after #7677; 3a after UI-4b |
| B (UI-SHELL-B, in flight) | **UI-5** only (Home + Leads) | `home-page.tsx`, `leads-page.tsx` | after #7631 |
| G (new, brief UI-7) | **UI-7** (billing) → **UI-A2** (Tasks pill) | `saas/billing-page.tsx`; `tasks/badge.tsx` | after #7631 |
| C1 (new, brief UI-9) | **UI-9** (case tabs with addresses, scroll-spy) | new files first (tab routes, section scroll-spy); then `runtime/cases.tsx`, `case-index.tsx`, `App.tsx` case routes | build now; wire after #7679 |
| C2 (new, brief UI-10) | **UI-10** (tab row: records only) | `components/workspace.tsx`, `workspace-tabs.ts`, `tests/check_tab_row.ts` | after #7572 |
| C3 (lane of #7679; Lead message, no new brief) | **UI-8b** (other panels) | `sales/add-lead-panel.tsx`, `saas/address-panel.tsx`, `saas/plan-change-panel.tsx`, `staff/invite-panel.tsx`, upload panel | after #7679 |

**Truly serial, and why:** (1) `components/frame.tsx`: UI-1a → #7572 → #7630 → UI-1b → UI-4b. All five edit the same frame, and P-1078 says one lane per file. (2) `modules/platform/frame.tsx`: UI-2 → UI-4b → UI-3a (menu, header, user menu); `nav-config.ts`: UI-2 → UI-3b. (3) `runtime/cases.tsx`: #7627 → UI-6 → UI-8 → UI-9. **The techniques that make it fit:** the test helpers come first, so UI-1b and UI-3 shrink to small PRs (78 test files are the bulk of their work). UI-4 splits into an API part that starts now and a frame part. UI-3 splits into 3a and 3b, as concept §8 allows. UI-B splits into two lanes. UI-9 and UI-10 build in new files while they wait. Not counted: UI-COUNTS (BACKLOG line 2378, "after UI-5"; new reads) is a follow-up row by P-1078 Q1, and **Unconfirmed** as part of line 21. UI-FONT is parked (P-1081). UI-ACTION-ORDER is after Sunday (lead branch line 2198).

## 5. Bugs (qa/BUGS.md on origin/main, 222 open rows: parsed from the table, lines 67-287)
**Open: 7 Major, 215 Minor, 0 Blocker, 0 Critical.**
**Majors first (qa, outside the build cap, P-214):**
* QA-1363 (line 72): row "Re-opened (16 Dec retest)", while its fix #7473 merged 17 Dec 06:21 UTC. **Retest now.**
* QA-1340 and QA-1341 (lines 278, 279): #7491 merged 17 Dec, and Lead 17 found STRAY-SIGNIN-GATE "already on main". **Retest now.**
* QA-1342 (line 280): retest after #7630 merges.
* QA-1343 (line 281): retest after #7627 merges.
* QA-1059 (line 242): the passkey on the staging Cognito pool. One qa staging proof, after Sunday unless a filmed sign-in needs it.
* QA-1072 (line 247): GJ7, the LMIA path. Film 2: #7659 (CS-98s1a), then R1.98-REOPEN.
* Expected: 3 Majors closed Fri 18, 2 more Sat 19, then 2 left (Film 2 and staging).

**Minor batches.** Each batch is one PR. The app files named in the rows are disjoint across batches. Note that `contract.ts` and `service.ts` are per-module names: each batch touches only its own module's copy, and the lane checks full paths.

| Batch | Area | Rows (QA-) | Files the rows name | Start → merged |
|---|---|---|---|---|
| BB-A #7693 | in flight | 358 360 407 | privacy.tsx, questionnaire.tsx, readiness.tsx, representative-review.tsx | → Fri 18 |
| **BB-B** | film path (non-shell) | 1305 1306 1309 1313 1290 1344 1346 1347 1431 847 1163 (11) | copy.ts, firms-page.tsx, find box, fact-sources.ts, detail-panel.tsx, templates-page.tsx, public contract.ts, link-page.tsx, client-words-panel.tsx | Fri 18 → Sat 19 |
| BB-C | client questionnaire + person link | 1304 357 368 369 387 319 1141 1320 1144 405 406 442 443 444 1142 1143 1366 298 389 (19) | questionnaire.tsx, privacy.tsx/.ts, person-link.ts, engine case.ts | after #7693: Sun 20 → Mon 21 |
| BB-D | readiness + review | 447 436 346 365 311 377 378 422 279 1087 1243 385 1364 394 (14) | readiness.tsx/.ts, representative-review.tsx, review*.ts(x), findings.ts, out-of-date.ts, review-items.tsx | after #7693: Sun 20 → Mon 21 |
| BB-E | filings, Forms tab, stages | 433 413 313 412 171 320 324 288 386 438 371 374 382 (13) | filing-changes.tsx, forms.tsx, submission.tsx, answer-sheet.tsx, case-prepare.ts, sign-steps.tsx, stages.tsx, case-stages.ts | after #7634: Mon 21 → Tue 22 |
| BB-F | checklist + documents | 428 155 333 334 292 254 253 82 353 380 1212 168 429 437 521 435 (16) | case-checklist.ts, checklist.tsx, fact-name.ts, providers-panel.tsx, case-documents.ts, documents.tsx, file-type.ts | Mon 21 → Tue 22 |
| BB-G | configurator: library, proposals, supplies | 1367 217 1368 264 258 220 259 232 277 230 190 236 238 425 432 (15) | proposals.ts(x), library-*.ts(x), who-fills.ts, forms.ts, document-supplies.ts, supplies-panel.tsx, field-map-rounds.ts, job.tsx, pqr-picks.ts | Sun 20 → Mon 21 |
| BB-H | configurator: programs, release, preview | 1115 243 224 185 175 130 187 213 266 257 260 272 321 335 351 281 282 273 188 (19) | form-progress.ts, core.ts, programs.ts, answer-key-gate.ts, studio.ts, validate.ts, checkpoint-words.ts, employer.ts(x), preview.tsx, main.ts, case-feed.ts | Mon 21 → Tue 22 |
| BB-I | front office | 804 812 810 475 541 571 618 697 800 845 852 853 854 880 889 915 1160 1264 523 (19) | arrival*.ts, lead-page.tsx, find.ts, booking service.ts, retainer-page.tsx, declined.tsx, availability-page.tsx, case-notes.tsx, door.ts | Sun 20 → Mon 21 |
| BB-J | sign-in, messages, consent (breaker: sign-in, permissions) | 811 603 695 696 626 627 1061 759 623 832 840 609 (12) | messages.ts, consent-store.ts, unsubscribe.ts, sign-in.ts, cognito.ts, firm-scope.ts, templates.ts | Mon 21 → Tue 22 |
| BB-K | settings, console, help | 1365 922 744 775 802 869 873 1088 1089 1128 1122 1129 1251 (13) | acceptances-page.tsx, team-page.tsx, pricing-page.tsx, banner-page.tsx, activity-log-page.tsx, help-page.tsx | Tue 22 → Wed 23 |
| BB-L | client money (breaker: money) | 813 615 512 912 913 914 923 (7) | pay.ts, pay-page.tsx, exports.ts, send-statement.tsx, trust detail/list | Tue 22 → Wed 23 |
| QA-T | tests and tools only (qa) | 420 326 841 1086 1280 1292 625 755 614 607 (10) | tests, run-suites, item-proof.mjs | Fri 18 → Sat 19 |
| LEAD-R | records rulings, no code (the Lead) | 592 480 500 513 1145 381 1083 1084 1064 1065 656 657 (12) | records only | Fri 18 → Sat 19 |
| HOLD-1 | shell files: after lanes A/D/C2 | 1303 426 1130 393 1111 874 280 1351 1345 1291 1330 1331 1314 1460 (14) | frame.tsx, controls.tsx, workspace.tsx, App.tsx | Wed 23 → Thu 24 |
| HOLD-2 | case page: after UI-9, BB-D, BB-E | 431 434 408 411 248 310 509 1114 284 330 (10) | cases.tsx, filing-changes.tsx, forms.tsx | Wed 23 → Thu 24 |
| HOLD-3 | golden data, panels, leads, misc | 1116 1190 1348 613 796 419 505 1310 (8) | finished-story.ts, demo-golden.sh (after CORP-GOLDEN), plan-change-panel.tsx (after UI-8b), leads-page.tsx (after UI-5) | Wed 23 → Thu 24 |

Area grouping comes from the file names and capability codes in each row (a script over the table). It is **Unconfirmed** for rows that name no app file. Each lane runs a duplicate check of full paths first, and moves a clashing row to HOLD. **P-1102 vs P-1109:** P-1102 put off-film batches after Sunday, while P-1109 (newer) asks for parallel lanes. The plan starts the off-film batches on Sun 20 evening, after the films' merges, because the film lanes hold the WIP until then. Starting them Sat 19 needs the cap in §2 (1) set higher still: the founder's call through the desk.
**Bugs closed per day (closed = qa retest passes, P-1090 within 2 h):** Fri 18: 3 Minor (BB-A) + 12 rulings + 3 Major. Sat 19: 21 (BB-B, QA-T) + 2 Major. Sun 20: 0. Mon 21: 67 (C, D, G, I). Tue 22: 60 (E, F, H, J). Wed 23: 20 (K, L). Thu 24: 32 (HOLD 1-3). **Open Minors reach 0 on Thu 24 Dec at about 40-67 a day**, not counting new rows from the sweeps (the 16 Dec stray-address sweep alone added 10). Every report carries "open / closed today" (P-1109).

## 6. Film 2 (P-1108: LMIA kept): start now
* **CORP-GOLDEN → FILM-2-FIRM** (main BACKLOG lines 2251, 2304): one lane, two PRs. Both use the golden files (`samples/finished-story.json`, `demo-golden.sh`). #7351 and GOLDEN-PRIYA-WON are done (QA-1362 closed, BUGS header), so it can start now. **Brief: CORP-GOLDEN.**
* **IR-2e** (line 2164) after FILM-2-FIRM: the same golden files, plus `samples/employer-cases.json`. Mon 21.
* **Film 2 script and the FILM-2-READY gate row:** records/evidence, the Lead's (scope-and-films §2: "no scene script and no gate row today"). Mon 21, no app files.
* **R1.98 / GJ7:** #7659 needs a fresh Approve (scope-and-films row 13), then the qa GJ7 walk; R1.98-REOPEN's 21 missing items go to wave-2 employer lanes (target Wed 23 by the row; **Unconfirmed**: not shaped into lanes yet). This is Film 2's critical path.

## 7. Flaky tests: what the records say
* The 33-41% batch failures are "mostly on main's own reds" (P-1103, Lead 15 from `.mergify.yml` and the queue). The fix is MAIN-GREEN-3 (P-1099), which is in flight. Earlier evidence agrees: on 16 Nov, 5 of 24 failed batches were flaky and the rest were real breaks or cascades (`design/merge-queue-causes-2026-11-16.md`). From 7 Dec, 9 of 21 dequeues "failed alone on main, so they were real" (LAB-AUTONOMY row).
* Named flaky suites with open fix rows: `check_minor_batch_s1.ts` QA-123 focus (QA123-FOCUS-RACE, main line 2285; it dequeued #6879 and failed #7278, #7272, #6897), plus `check_qa860_find_slash_tabs.ts`; SCAN-ON-STORE (line 2024: csd1 part 3, csd5 BR-1, ag9); FORMS-LAUNCH-RACE (line 2038).
* **One fix lane is supported: QA123-FOCUS-RACE (tests only).** It starts **after #7679 merges**, because #7679 edits `check_minor_batch_s1.ts`. It is not in the 8 briefs, because it is not film path; it gets the next free slot.
* **Missing evidence:** no per-cause split of the batches that failed since 16 Dec. Run `python3 -I product/tools/merge-queue-causes.py --failed 30` once the GitHub API limit clears, one window at a time (Lead 17 hand-over item 3). Until then, "33-41%" cannot be split into main reds, real breaks and flakes.

## 8. Risks
1. **Queue capacity:** max_parallel_checks 2 (`.mergify.yml` line 19). SHARDS 48 makes a batch 60 jobs, so 2 × 60 + 56 = 176 of the 180-job cap (P-1104, P-1106; the founder's SHARDS change at about 10:20 IST is **Unconfirmed** in the records). Today's pace: 34 PR merges from 00:00 to 12:00 IST, 72 on 17 Dec (`git log --first-parent`), but only 1 merge between 10:50 and 11:55. The plan needs about 30 product merges by Sun 14:00, which fits 17 Dec's pace only if main stays green.
2. **Reviewer load:** about 30 fresh-reviewer Approves plus rounds by Sun. Reviews sit outside the cap (P-214), but each is a session and tokens. Shell PRs are style-only (no breaker), except UI-3, UI-9 and UI-10 (logic).
3. **Account switch (~17:30 IST, weekly 86% at 12:0x, about 1%/h; Lead 17 hand-over item 2):** 8 new Opus lanes will raise the burn, so 98% (P-1068) may arrive before 17:30 (**Unconfirmed**: no per-lane rate in the records). **Proposal:** switch first (about 13:30-14:00), then start the 8 lanes on the new account. Every lane pushes each step (P-557), so it can resume.
4. **GitHub API budget:** the abuse limit was hit at 12:0x (`flow-measure.py`, 429). Briefs tell lanes to check PR state at most every 10 minutes, to prefer `git fetch` over API reads, and never to poll in loops.
5. **cases.tsx and components/frame.tsx chains:** any rework round on #7627, #7634, #7679, #7572 or #7630 delays UI-9 or UI-1b one for one. This is the main risk to the Sun 14:00 cut-off.
6. **Holidays:** the Charter shades 21 Dec-1 Jan (scope-and-films §2). The desk's "full lanes over the holidays" keeps the Mon 21-Thu 24 bug dates.

## 9. Briefs to start now (in order of film-path value)
1. `lead17-speed-brief-UI-9.md`: case tabs (longest chain)
2. `lead17-speed-brief-UI-1b.md`: test helpers, then crumbs
3. `lead17-speed-brief-UI-4.md`: header (API colour now, frame after UI-1b and UI-2)
4. `lead17-speed-brief-UI-10.md`: tab row (after #7572)
5. `lead17-speed-brief-UI-7.md`: billing, then the Tasks pill
6. `lead17-speed-brief-UI-3.md`: Leads in the one shell, then the user menu
7. `lead17-speed-brief-CORP-GOLDEN.md`: Film 2 golden employer, then FILM-2-FIRM
8. `lead17-speed-brief-BB-B.md`: film-path Minor batch

All are in this folder: /Users/ranjansingh/Library/Application Support/Claude/side-session-notes/local_5bdb515f-d5a2-460a-97de-e46ddeeedbf0/. **Lead messages, no brief:** UI-SHELL-B does UI-5 only (UI-7 moves to its own lane). The #7679 lane takes UI-8b next. qa retests QA-1363, QA-1340 and QA-1341 now. The Lead rules on the 12 LEAD-R rows.
