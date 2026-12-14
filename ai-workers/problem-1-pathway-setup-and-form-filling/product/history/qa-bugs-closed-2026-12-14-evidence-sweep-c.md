# qa findings closed on 14 Dec 2026 by close-by-evidence sweep C (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8)

Sweep C (records only, from the tech lead): the open Minor rows in the top half of `qa/BUGS.md`'s table that no open PR names or edits, re-checked on main f383b08e1 by the merged PR that names each and by reading main's code. Report: `qa/reports/2026-12-14-close-by-evidence-sweep-c.md`.

## QA-423 — closed 14 Dec 2026, sweep C

Proof: Fixed by #6932 MINOR-BATCH-S4 (merged 14 Dec, merge commit 564b5ee59, names QA-423 in its title). On main f383b08e1, `contracts/status-words.ts` line 16: with only library changes waiting the bar reads `${library} approved library change(s) wait(s) for a release on Review and release`; the old words "released with the next release" are gone. The row's check `tests/check_uxa3_words_rules.ts` (its QA-423 line) is on main. Run on main f383b08e1: `check_uxa3_words_rules.ts` 6/6, exit 0.

Row as it stood in `qa/BUGS.md`:

| QA-423 | UX · Minor (qa explore, A25 sweep; main 3ea36a0d3) | C5.1 · EXPERIENCE (true words) | main 3ea36a0d3 | **Screen: the Studio's draft banner.** Before and after Visitor visa's "Approve and release" made Release 7, the banner reads "73 changes in the shared library, released with the next release": Release 7 left them out, and the shared page now offers "Release 73 library changes as Release 8". Simplest fix (words): "73 approved library changes wait for a release on Review and release". Value low · cost S. Evidence: `shots/19`, `20` | screens | Fixed (MINOR-BATCH-S4, branch claude/peaceful-franklin-7cghov: with only library changes the bar reads "73 approved library changes wait for a release on Review and release", never "released with the next release"; `contracts/status-words.ts`; check `tests/check_uxa3_words_rules.ts` line QA-423, fails on main 9f1516ae9); qa retest |

## QA-424 — closed 14 Dec 2026, sweep C

Proof: Fixed by #6932 MINOR-BATCH-S4 (merged 14 Dec, merge commit 564b5ee59, names QA-424 in its title). On main f383b08e1, `web/src/lib/document-lines.ts` `savedLineWords` names the saved line and whose it is, and `pages/workspace/documents.tsx` moves the list to that person; checks `tests/check_qa424_425_document_lines.ts` and `tests/check_qa424_425_documents_browser.cjs` are on main (the browser one failed on main 9f1516ae9 before the fix, per #6932's mutation note). Run on main f383b08e1 (isolated copy, AI_LIVE=off): `check_qa424_425_document_lines.ts` 12/12 and `check_qa424_425_documents_browser.cjs` 12/12, exit 0.

Row as it stood in `qa/BUGS.md`:

| QA-424 | UX · Minor (qa explore, A25 sweep; main 3ea36a0d3) | C4.9 (Documents tab) · EXPERIENCE (feedback; a save never silently does nothing) | main 3ea36a0d3 | **Screen: Visitor visa › Documents › Add a document.** Saving "Marriage certificate copy" for the Spouse or partner closes the dialog with no message, and the list stays on its "Principal applicant · 9" filter, so the new line is not in sight (only the spouse's count moves 10 → 11 and the banner's count). Simplest fix: a toast naming the line, and the list switches to the line's person. Value medium · cost S (QA-419 M1 is the empty Save on the same dialog). Evidence: `shots/11` | screens | Fixed (MINOR-BATCH-S4, branch claude/peaceful-franklin-7cghov: Save shows the toast `"Marriage certificate copy" added to the draft for the spouse or partner` and the list moves to the Spouse or partner, filters cleared, the new line in sight; checks `tests/check_qa424_425_document_lines.ts` and `tests/check_qa424_425_documents_browser.cjs`, the browser one fails on main 9f1516ae9); qa retest |

## QA-425 — closed 14 Dec 2026, sweep C

Proof: Fixed, the hint part, by #6932 MINOR-BATCH-S4 (merged 14 Dec, merge commit 564b5ee59, names QA-425 in its title). On main f383b08e1, `web/src/lib/document-lines.ts` line 27 `typeChoiceWords` reads "<name> · used in N combination(s)" or "<name> · not used yet" for each Document type and alternative. Merging the near-twin library types stays with the forms lane and the expert (not part of this row's fix; data work). Run on main f383b08e1 (isolated copy, AI_LIVE=off): `check_qa424_425_document_lines.ts` 12/12 and `check_qa424_425_documents_browser.cjs` 12/12, exit 0.

Row as it stood in `qa/BUGS.md`:

| QA-425 | UX · Minor (qa explore, A25 sweep; main 3ea36a0d3) | C4.9, C3.x shared library · P-120 (near duplicates) | main 3ea36a0d3 | **Screen: Add a document requirement › Document type.** The library offers near-twins with no hint which to pick: "Marriage certificate copy" / "Marriage certificate or licence (photocopy)"; "Fee payment receipt" / "Proof of fee payment (processing fee and other applicable fees receipt)"; "Passport information page copy" / "Passport or travel document information page photocopy". Simplest fix: show "used in N combinations" beside each choice now; merging the twins is data work for the forms lane with the expert. Value medium · cost S (hint) / M (merge). Evidence: `shots/10` | screens (hint), forms (merge) | Fixed, the hint part (MINOR-BATCH-S4, branch claude/peaceful-franklin-7cghov: each type in Document type and Add an alternative reads "Marriage certificate copy · used in 1 combination" or "… · not used yet"; same two checks, fail on main 9f1516ae9). The merge of the twins stays with the forms lane and the expert; qa retest |

## QA-501 — closed 14 Dec 2026, sweep C

Proof: Fixed by #6997 TEST-FLAKES-B (merged 14 Dec, merge commit e625dda21, names QA-501 in its title; commit 8f01308a1). On main f383b08e1, `tests/check_fo4sf_source_filter.ts` first hands back any Referral lead an earlier run left with the Case Officer, then moves the Case Manager's Referral leads for DW3 and hands each back right after the step, with an ok line "FO-4sf cleanup (QA-501)"; the pack no longer leaks its owner change into a second run. Run on main f383b08e1: 35/35 twice on one isolated copy, exit 0, the cleanup line PASS both times.

Row as it stood in `qa/BUGS.md`:

| QA-501 | Bug · Minor (qa after-merge, 16 Nov; rated by a fresh reader on Opus) | R1.27 (nearest) · the FO-4sf pack | main d66bcfd2d | **The FO-4sf pack cannot run twice on one database.** `tests/check_fo4sf_source_filter.ts` line 177 moves lead tBook (source "Referral") to the Case Officer and never restores it; on a second run against the same database the officer owns that Referral lead, so DW2's line 85 ("another person's source is never named") fails: `[["Phone call","Referral","WEBSITE"],400]`. Fresh copies pass 34/34 twice, so the product is right; the pack's own data leaks between runs. Expected: restore the owner at the end, or check the officer's choices against this run's leads only. Evidence: `reports/2026-11-16-after-merge-r127-qa484/run1-same-copy-lines.txt` | front office (FO-4sf's lane) | Open |

## QA-503 — closed 14 Dec 2026, sweep C

Proof: Fixed by #6886 TEST-FLAKES-17 (merged 14 Dec, merge commit 3bc0a01d7, names QA-503 in its title; commit 6e6cb6ae1). On main f383b08e1, `tests/check_bk3_links_browser.cjs` waits, bounded, for both the dialog to detach and the address to drop ?open (waitForURL) before judging "Cancel closes the dialog and drops ?open from the address", instead of reading the address the moment the dialog detaches (the race the row names). Run on main f383b08e1: `check_bk3_links_browser.cjs` 56/56 on an isolated copy, exit 0.

Row as it stood in `qa/BUGS.md`:

| QA-503 | Bug · Minor (CI retry only, B122 F5; rated by qa 17 Nov, unreproduced) | BK-3 case-list links (C6.1 nearest) · P-376 (8), F5 | CI run 43970175916 (merge-queue batch #2047 holding #2013), commit bdf4914b0, 16 Nov 23:25Z | `check_bk3_links_browser.cjs` failed its 1st try at 375 px: "Cancel closes the dialog and drops ?open from the address" FAIL (the address still read /cases?open=8bea…), then "a reload after Cancel does not reopen the dialog" FAIL; it passed on retry, and the same steps pass at 1440 px. An order or timing fault until shown otherwise (Cancel's address change racing the assertion). The 1st try's log is artifact `suite-retries-5` of that run | screens | Open |

## QA-797 — closed 14 Dec 2026, sweep C

Proof: Fixed by #6997 TEST-FLAKES-B (merged 14 Dec, merge commit e625dda21, names QA-797 in its title; commit 8f01308a1). On main f383b08e1, `tests/journeys/j_96.ts` W7 writes its planted imbalance with its own `created_by` ("seed:J-96-W7-plant"), removes any one a stopped run left before it starts, removes its own when W7 ends, and proves the ledger balanced again ("J-96 W7 cleanup (QA-797)"), so a second run on one copy starts from a balanced ledger. Run on main f383b08e1: j_96 27/27 twice on one isolated copy, exit 0, the cleanup line PASS both times.

Row as it stood in `qa/BUGS.md`:

| QA-797 | Bug · Minor (qa 1b after-merge R1.96, 26 Nov; number self-assigned; test, not app) | R1.96 · j_96 W7 | main 220f82567 (`reports/2026-11-26-qa1b/j96_2_samecopy.txt`) | **j_96 cannot run twice on one copy.** W7 plants an L1 imbalance (a trust entry written with `session_replication_role = replica`) and never removes it, so a second run on the same copy fails all six "ledger balanced after …" checks (20/26) naming that entry. On a fresh copy it passes 26/26 (twice, `j96_1.txt`, `j96_2_fresh.txt`), and on GitHub. Expected: W7 removes its planted row (or plants it on its own firm) so the journey is re-runnable, as qa's twice-on-one-copy rule asks. | runtime | Open |
