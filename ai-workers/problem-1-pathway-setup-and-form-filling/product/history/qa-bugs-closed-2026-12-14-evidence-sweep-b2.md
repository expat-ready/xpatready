# qa findings closed on 14 Dec 2026 by close-by-evidence sweep B2 (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8)

Sweep B2 (R1.80, records only): the open rows QA-100 to QA-499 that no open PR names, re-checked on main 71280c0cf on isolated copies (cloud session, live AI off, US$0). Report: `qa/reports/2026-12-14-close-by-evidence-sweep-b2.md`.

## QA-177 — closed 14 Dec 2026, sweep B2

Proof: Fixed by MINOR-BATCH-S2 (merged): `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; its QA-177 lines pass (the words field starts empty when the item's quote does not state the number, with "Copy the words from the page that state 18"; a quote that states it is filled in).

Row as it stood in `qa/BUGS.md`:

| QA-177 | UX · Minor | C5.4 · P-240, P-279 | 8893b4a2 (after-merge) | The Source panel prefills the source words with the item's own quote, which for some numbers does not contain the number ("Passport issue date: before 2019-06-07"), so Save is refused with "These words do not state 2019-06-07" and the author must type the words. The hint says so. Expected: prefill only words that state the number, or leave the field empty with the hint | screens (G1 follow-ups) | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: the Source panel fills in the item's own quote only when it states the number (engine `statesValue`, the server's own test); otherwise the words start empty with "Copy the words from the page that state 18."; check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-178 — closed 14 Dec 2026, sweep B2

Proof: Not reproduced: `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; "QA-178 (proof)": after Approve and release the header reads "In Release 8 · draft matches the release" without a reload.

Row as it stood in `qa/BUGS.md`:

| QA-178 | Bug · Minor (timing, not reproduced) | C5.4, C11.10 · EXPERIENCE (one clear state) | 8893b4a2 (after-merge) | Right after Approve and release, the combination header still read "In Release 1 · 17 draft changes" and "Forms 2 to do"; after a reload it was right (Release 2, "draft matches the release"). Expected: the header updates when the release lands | screens | Not reproduced, provisional close, no code (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody, 13 Dec): on main e57e8e959, Approve and release on the Visitor visa Review and release tab turns the header to "In Release 8 · draft matches the release" without a reload; proof line "QA-178 (proof)" in `tests/check_minor_batch_s2.ts`, PASS on main and the branch. qa confirms |

## QA-179 — closed 14 Dec 2026, sweep B2

Proof: Fixed by MINOR-BATCH-S2 (merged): `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; Programs reads "Needs you 5 combinations" and To review "Needs you · 10 items" (each label names its unit).

Row as it stood in `qa/BUGS.md`:

| QA-179 | UX · Minor | C11.10 · P-273, P-287 (Needs you must match for every role) | dfa0daf4 (after-merge) | Programs' "Needs you" counts combinations (5), and To review's "Needs you" counts rows (16 for the author, 17 for the approver and expert): the same label carries two different numbers. The 2 held files (no combination) count on To review only. The combinations flagged now agree for every role. Expected: one number per label, or each label names its unit ("5 combinations need you" / "17 items need you"), with held files shown on both or named apart | screens (UX-A) | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: each label names its unit: Programs "Needs you 5 combinations", To review "Needs you · 10 items" (every view's count says items); check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-186 — closed 14 Dec 2026, sweep B2

Proof: Fixed by MINOR-BATCH-S2 (merged): `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; Review and release reads "3 draft changes across 1 combination and 73 library changes" (the server's total 76 is not repeated), and "73 library changes" alone when only the library changed.

Row as it stood in `qa/BUGS.md`:

| QA-186 | Bug · Minor (seen by a qa helper, screenshot) | C5.x Review and release · EXPERIENCE | 762dbae6 (explore) | Review and release (/release) says "177 draft changes across 2 combinations and 86 library changes": 177 = 91 + 86, so the library changes are counted twice; the bar above says correctly "91 changes across 2 combinations · 86 in the shared library". Evidence `qa/reports/2026-11-03-explore/x-release-177-wording.png`. Expected: "91 … and 86 library changes" | screens | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: Review and release counts the combinations' own draft changes, "3 draft changes across 1 combination and 73 library changes", not the server's total 76 that already adds the library's; check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-204 — closed 14 Dec 2026, sweep B2

Proof: No longer happens: `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; "QA-204 (proof)": Reset to the six took 23.4 s, inside "about half a minute" (under 45 s).

Row as it stood in `qa/BUGS.md`:

| QA-204 | UX · Minor | C11.7 · STANDARDS §9 (timings), EXPERIENCE (honest words) | main eaa7d6f4f (after-merge 4 Nov) | Demo › Reset to the six says "This takes about half a minute", but on a fresh isolated copy it took 177.1 s (the done dialog's own figure) with the dialog locked and only "Drafting field maps · step n of 16" in the header. Expected: the dialog states the real time (about 3 minutes) or shows the step count inside the dialog. Evidence `qa/reports/2026-11-04-after-merge/reset-six-done-1440.png` | screens | No longer happens, provisional close, no code (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody, 13 Dec): Reset to the six took 17.0 s and 19.6 s on fresh isolated copies of main e57e8e959 and the branch (the dialog says about half a minute); proof line "QA-204 (proof)" (under 45 s) in `tests/check_minor_batch_s2.ts`. qa confirms |

## QA-205 — closed 14 Dec 2026, sweep B2

Proof: No longer happens: `npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4478 xr_studio_qa_b2r` on a second fresh isolated copy of main 71280c0cf (10/14, exit 1 for the other rows' FAIL lines): QA-205's three lines PASS: IMM 5475 reads only "IMM 5475 (05-2021)" and IRM 0002 only "IRM 0002 (03-2021)" (the printed editions) in all 3 tables that store an edition label, and no library file carries two labels.

Row as it stood in `qa/BUGS.md`:

| QA-205 | UX · Minor (was Major; corrected by Builder 8 through the tech lead, 4 Nov ~09:10 IST) | Form library and form lines, wherever an edition is named (holds no capability) · P-32 (the printed edition decides) | main 0932558ff | One file, two edition labels. The library says "IMM 5475 (05-2021)", the label the file itself prints, while Visitor visa's form line and the official-sources manifest say "IMM 5475 (12-2022)", taken from the canada.ca URL folder. Both are the same file, sha256 938af318…4b83, `official-sources/ircc/forms/imm5475e.pdf`, so the saved map fits what a case fills: no return risk. IRM 0002 is the same (URL 16-12-2022, printed 03-2021). Known since 21 Oct (`history/screen01-build-notes-before-finish-2026-10-21.md` item 2). Expected: one edition label per file, the printed one, wherever it is shown. The engine's silent drop of an empty-map edition (`engine/snapshot.ts:165`) is covered by QA-180's rule (#794): retest there. Holds no capability | forms | Open |

## QA-216 — closed 14 Dec 2026, sweep B2

Proof: No longer happens: `npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4476 xr_studio_qa_b2q` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0; 8/12, exit 1 for the other rows' FAIL lines): the QA-216 line PASS: after Reset to the six (201), none of the 6 combinations' finder reads (GET /combinations/:id/forms/find/latest) carries "No saved AI answer for these exact pages yet" while forms are attached. Again PASS in `npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4478 xr_studio_qa_b2r` on a second fresh isolated copy of main 71280c0cf (10/14, exit 1 for the other rows' FAIL lines).

Row as it stood in `qa/BUGS.md`:

| QA-216 | Bug · Minor (qa tester 2, C11.7 verdict, #851; kept Minor: the attached forms are right and a paid run shows its cost first) | C11.7, C2.12 · P-226, P-108 (the rest as replayed AI proposals), EXPERIENCE (honest words) | main 22891367f (qa tester 2) | Demo › Reset to the six, then each Retail combination › Forms. On 4 of 5 (Study permit › Outside Canada, With an LMIA – inside Canada, Provincial nominee › Express Entry stream, Spouse or common-law partner) the finder line reads "AI found 0 forms for this combination" above a red "A step failed: No saved AI answer for these exact pages yet. Run it live once (its cost is shown first) or use rules only.", while 6, 5, 8 and 9 forms are attached. Only Visitor visa reads "AI found 7 forms … 1 to decide". Expected, as the Reset dialog says ("Form finder and saved AI answers replayed"): the line reads as replayed, or says no finder run is saved, with no error and no invitation to a paid run. Evidence: `qa/reports/2026-11-04-qa2-C11.7/finder-lines-six.txt`, `walk-3-pn-forms.png` (PR #851) | forms | Open |

## QA-222 — closed 14 Dec 2026, sweep B2

Proof: No longer happens: `npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4476 xr_studio_qa_b2q` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0; 8/12, exit 1 for the other rows' FAIL lines): the QA-222 line PASS: the configured checkpoint's row 10 lists its problems in whole words (no piece ends in a cut word or form number); `api/src/checkpoint-words.ts:33-34` keeps each problem's own words, at most three, then "and n more". Again PASS in `npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4478 xr_studio_qa_b2r` on a second fresh isolated copy of main 71280c0cf (10/14, exit 1 for the other rows' FAIL lines).

Row as it stood in `qa/BUGS.md`:

| QA-222 | UX · Minor (qa tester 3, C10.1 verdict, #917) | C10.1 · PRODUCT §4 | main 0e5f86308 (qa3, after #798) | Demo › Load the configured checkpoint… › "Configured checkpoint loaded", row 10: each combination's problem list is cut at a fixed length in the middle of a word or a form number ("Map each one … on To review › F ·", "IMM 0008: ·", "· IM ·"). Expected: whole sentences, e.g. the first problem and "and n more". Evidence: `verdicts/2026-11-04-C10.1/q144-checkpoint-row10-vv-one-block.jpg` | runtime (demo.ts) | Open |

## QA-290 — closed 14 Dec 2026, sweep B2

Proof: Fixed: `npx tsx studio/tests/qa/check_sweep_b2_probes.ts` pure lines, main 71280c0cf: QA-290 (1) and (2) PASS (exit 0 with no copy): the three Sample firm e-mails now end `.example.com` and pass the e-mail rule (`engine/field-format.ts:49`); the office country "canada" reaches a case as "Canada" (`engine/runtime/team.ts:104` `countryName`, B107; the library's country question has no list). Same two lines PASS in the copy runs.

Row as it stood in `qa/BUGS.md`:

| QA-290 | Bug · Minor (B117's lane on #1148; qa confirmed in data and code on main 5b3507134, 6 Nov; hardening) | C7.7, C6.11 · STANDARDS (Sample data passes the product's own rules) | main 5b3507134 | The Sample firm record breaks the product's own rules: (1) the representatives' e-mails end in `.example` (`representative@sample-firm.example`, `second.representative@…`, `representative@sample-solo.example`), and the e-mail rule (`engine/field-format.ts`: "2 to 6 letters after the last dot") rejects 7; (2) `office.country` is lower-case `"canada"`, not the country list's value. Both reach `person.email_address` and `person.mailing_address_country` through `representativeContact`. Not seen by screens on the checkpoint (as QA-289). Expected: Sample values that pass the e-mail rule (e.g. `.test` is 4 letters, still reserved) and the country list's code | runtime (B117's lane): tech lead assigns | Open |

## QA-304 — closed 14 Dec 2026, sweep B2

Proof: No longer happens: `tsx studio/tests/check_minor_batch_s2.ts 4471 xr_studio_b2s` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 21/21, exit 0; "QA-304 (proof)": the case check's link to an answer not yet confirmed puts focus on that answer in the Agent view (DIV#…-person-passport_number).

Row as it stood in `qa/BUGS.md`:

| QA-304 | UX · Minor (qa gate A of C6.9's page, 7 Nov; the tech lead ruled it a Minor, 23:55 IST) | C6.9 · P-393, WCAG 2.4.3 (focus order) | main 8395c0ce1 | On the case check, a link to an answer not yet confirmed ("Open Passport number in the Agent view, where its section is confirmed") opens the case page at the answer, but focus stays on the page body, not on the answer. Expected: focus on the answer it opens. Does not change Works | screens (UX lane's next C6.9 pass, P-414; no new row) | No longer happens, provisional close, no code (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody, 13 Dec): on main e57e8e959 the case check's link "Passport number" opens the Agent view with focus on the answer (`DIV#a-<person>-person-passport_number`); proof line "QA-304 (proof)" in `tests/check_minor_batch_s2.ts`, PASS on main and the branch. qa confirms |

## QA-347 — closed 14 Dec 2026, sweep B2

Proof: Fixed by MINOR-BATCH-S3 (merged): `tsx studio/tests/check_minor_batch_s3.ts 4475 xr_studio_b2s3` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 22/22, exit 0; its QA-347 lines pass in the API and on the page ("Ticked, but 0 of 3 required documents were verified when the filing was sent.", "Ticked, but 6 critical warnings are open now."; the rounds read "Round 1, sent back · Round 2, under review").

Row as it stood in `qa/BUGS.md`:

| QA-347 | UX · Minor (qa lane, C8.3 gate A walk on main cfaa199f4, 9 Nov; fresh reader on Opus) | C8.3 · BR-2, BR-4 | main cfaa199f4 | The checklist's live items can be ticked against their own live state, and each tick is recorded as the representative's word. "All required documents verified (when sent: 0 of 3)" and "No open critical warnings (live: 6)" were both ticked, with "Ticked by Representative (Sample)". Ready to file still guards the filing (C7.6). Expected: a tick against a live state that says otherwise asks once, or is shown as contradicting it. Also: the round history reads "Rounds of this filing: 1 approved · 2 approved", which is unclear (round numbers that look like counts). Evidence: `qa/reports/2026-11-09-c83/` shots 09, 30 | screens | Fixed (MINOR-BATCH-S3, branch claude/fervent-pasteur-nzd8db: a ticked "documents verified" or "no open critical warnings" item whose own live state says otherwise reads "Ticked, but 0 of 3 required documents were verified when the filing was sent." / "Ticked, but 6 critical warnings are open now."; the rounds read "Round 1, approved · Round 2, sent back"; check `tests/check_minor_batch_s3.ts`, fails on main 9675287ce); qa retest |

## QA-356 — closed 14 Dec 2026, sweep B2

Proof: Fixed by MINOR-BATCH-S3 (merged): `tsx studio/tests/check_minor_batch_s3.ts 4475 xr_studio_b2s3` on a fresh isolated copy of main 71280c0cf (cloud, AI_LIVE=off, US$0): 22/22, exit 0; its QA-356 lines pass: Prepare marks IMM 0008 as added by the case officer, and "How each form is filed" reads "Added by the case officer on 14 Dec 2026, as PDF upload (chosen when it was added). Not part of the combination."

Row as it stood in `qa/BUGS.md`:

| QA-356 | UX · Minor (qa lane, C7.8 capability, main 8d00b2a65, 9 Nov; fresh reader on Opus) | C7.8 · EXPERIENCE (plain, true words) | main 8d00b2a65 | **An added form reads "The combination's default."** Under "How each form is filed", IMM 0008 and IMM 0008 DEP, both added by the case officer, each say "The combination's default.", though neither is part of the combination. Expected: say it was added by the case officer, with the channel chosen when adding. Evidence: `qa/reports/2026-11-09-c78/walk/13` | screens | Fixed (MINOR-BATCH-S3, branch claude/fervent-pasteur-nzd8db: "Added by the case officer on 13 Dec 2026, as PDF upload (chosen when it was added). Not part of the combination."; check `tests/check_minor_batch_s3.ts`, fails on main 9675287ce); qa retest |

## QA-376 — closed 14 Dec 2026, sweep B2

Proof: Not reproduced in 40 tries: `node studio/tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs 4474 xr_studio_qa376` (the row's own check) on a fresh isolated copy of main 71280c0cf: 2/2, exit 0 (every Tab onto "Approval withdrawn" opened its tooltip, 40 of 40).

Row as it stood in `qa/BUGS.md`:

| QA-376 | Bug · Minor (qa lane, C8.3 capability after #1440, main 7e32ee210, 9 Nov; fresh reader on Opus) | C8.3 · concept `screens/B144/concept.md` review m5 / BIC-14 (the chip's tooltip opens on keyboard focus); WCAG 2.1.1, 1.4.13 | main 7e32ee210 | **A Tab onto the "Approval withdrawn" chip sometimes opens no tooltip.** On the Review page, focus the withdrawn form's button and press Tab: focus lands on the chip, but now and then the chip has no tooltip wiring (`aria-describedby` absent) and no tooltip appears in 4 s. The builder's walk check `tests/check_c83_review_browser.cjs` stopped at its line 141 on this in 2 of 4 runs on configured-checkpoint copies (#1440's builder saw it once too); qa's probe missed 1 of 12 Tabs there. qa's check missed 2 of 40 Tabs on a fresh checkpoint copy. On a fresh blank copy it did not happen (0 of 40 Tabs; the builder's check 23/23). The form panel shows the same words, so nothing is hidden, but a keyboard user cannot count on the explanation, and the builder's check is not a dependable regression check until this is fixed. Expected: every keyboard focus opens the tooltip. Evidence: `qa/reports/2026-11-09-c83b/logs/replay-browser-run1..3.txt`, `logs/probe-tooltip.txt`, `logs/check_qa376-checkpoint-7e32ee210.txt`; check `prototype/studio/tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs` (40 Tabs): exit 1 on a fresh checkpoint copy (Tabs 25 and 38 missed), exit 0 on a fresh blank copy, so run it on the checkpoint | screens | Open |

## QA-388 — closed 14 Dec 2026, sweep B2

Proof: Fixed by PL-17 (R1.80, merged): `npx tsx studio/tests/runtime/check_pl17_grouping.ts` on main 71280c0cf: 32/32, exit 0 (property 4 and caseView 4 (QA-388): answering part by part, the parts keep their place and "Part n of N" keeps its N, so no part is inserted before the client's place); and `npx tsx studio/tests/check_pl17_grouping_browser.ts 4477` on a fresh isolated copy (finished story, US$0): 22 passed, 0 failed, exit 0 ("Part n of N" keeps N = 105 on every part opened at 375, 1024 and 1440 px).

Row as it stood in `qa/BUGS.md`:

| QA-388 | UX · Minor (qa walk BK-1 (bake baseline), main 8fc65d0b9, 10 Nov ~23:30 IST) | C6.2 · EXPERIENCE (feedback and state) | main 8fc65d0b9 | **The questionnaire's "Part n of N" total jumps while the client answers.** One family case (principal, spouse, child under 5), answered part by part with Save and continue: "Part 7 of 59" → "Part 8 of 58" → "Part 17 of 66" → "Part 42 of 72" → "Part 65 of 65". Parents and siblings parts appear as answers come in, so the client sees the end move away and back. **Walk 0 (main 68a7b59d1, 11 Nov):** seen again (59, 58, 66, 72, 65), and Save and continue then skips the parts inserted before the client's place: 5 parts (both adults' "Applicant", the spouse's "US PR card", the child's "Dependant(s)", one "National identity document") were Not started when the last part said done; the overview's "60 of 65 parts done" and "Continue where you left off" recover it. | screens: tech lead assigns | Open |

## QA-451 — closed 14 Dec 2026, sweep B2

Proof: Superseded: PF-1 is done and its row left BACKLOG (now `history/BACKLOG-done-2026-11-28.md`); on main 71280c0cf `grep -rn 'stops \`vite build\`'` over `product/*.md` outside history and reviews finds only the design draft and PF-1's own review, which records the tech lead's choice (a) (load-time stop, red in CI); no ready row a builder reads still says it (grep exit 1 on `BACKLOG.md`).

Row as it stood in `qa/BUGS.md`:

| QA-451 | Ambiguity · Minor (qa, capability R1, 14 Nov) | R1.12 · BACKLOG PF-1 Done when | main 549b9cfbb · re-seen main 2b7fe0060 15 Nov (qa R1 Platform) · re-seen main e593acccc 16 Nov (does not hold R1.12: Minor, P-305) | **PF-1's BACKLOG row says a route clash "stops `vite build`"; on main the build passes and the app stops at load with an on-page message** (red in CI). The tech lead accepted that on PF-1's PR (re-review a415ddab2), but the row was never amended, so a builder reading it expects a build error. Which is the rule? If the accepted behaviour stands, amend the row (records only). Evidence: `reports/2026-11-14-capability-R1/verdicts.md` (R1.12) | tech lead (records) | Open |
