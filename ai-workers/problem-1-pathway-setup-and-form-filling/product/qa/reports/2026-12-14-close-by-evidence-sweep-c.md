# qa explore CLOSE-BY-EVIDENCE-C — 14 Dec 2026 (records only, no app code)

**Asked by:** the tech lead (Lead 2), started by the Founder desk, 14 Dec. **Main:** f383b08e1 (the rows were read on 73bbde9bc; main moved during the sweep, and none of the files cited below changed between the two: `git diff --stat 73bbde9bc f383b08e1` over them is empty). **Where:** cloud qa copy, branch `claude/dazzling-heisenberg-0vdpsj`. **Cost:** US$0, live AI off.

**Merged with main d85cec838 (14 Dec ~22:1x UTC, after #7006, the tech lead's order):** all 24 rows were word for word the same on that main, and none of the six had been closed elsewhere; main's `qa/BUGS.md` and `BUGS-CLOSED.md` kept, only this sweep's changes added.

## Verdict
24 rows checked: **5 closed with proof**, **1 narrowed** (QA-425: the hint is fixed; the merge of the near-twin types stays open with the forms lane, at the diff-only reviewer's Important finding), **18 still happen** (each re-dated in its row with what main shows). Short of the aim of 50: every other open Minor row in scope is named or edited by an open PR (below).

## Scope and selection
* Table of `qa/BUGS.md` on main 73bbde9bc: lines 31 to 382 (352 rows); the middle line is line 206. Top half: lines 31-206.
* Open rows with "Minor" in the type cell in the top half: **173**.
* Named (QA-n in title or body) by one of the 100 open PRs, read 14 Dec: **79**. Skipped.
* Of the other 94, **70** are edited (a `| QA-n |` line changed) by an open PR's diff of `qa/BUGS.md`; most by sweep B2 #7084 (re-dated), the rest by the minor-batch and capability PRs. Skipped so as not to redo B2's rows or collide with its edits.
* Left: **24**, all checked.

## Method
For each row: `git log origin/main --grep 'QA-n'` for a merged PR naming it, the PR's body read (`gh api`), and main's code read at the lines the row names. Closed only where a merged PR names the row **and** main's code shows the fix. Then the checks those PRs added or changed were run on this commit (table below).

## Closed (5) and narrowed (1)
| # | Fixed by | Proof on main |
|---|---|---|
| QA-423 | #6932 MINOR-BATCH-S4 (merge 564b5ee59) | `contracts/status-words.ts:16` "… approved library change(s) wait(s) for a release on Review and release"; `tests/check_uxa3_words_rules.ts` 6/6, exit 0 |
| QA-424 | #6932 | `web/src/lib/document-lines.ts` `savedLineWords`; `tests/check_qa424_425_document_lines.ts` 12/12, exit 0; browser check: `check_qa424_425_documents_browser.cjs` 12/12, exit 0 |
| QA-425 (narrowed, stays open) | #6932, the hint part only; the merge of the twins is still open (forms, with the expert) | `document-lines.ts:27` `typeChoiceWords` "· used in N combination(s)" / "· not used yet"; same two checks |
| QA-501 | #6997 TEST-FLAKES-B (merge e625dda21) | `tests/check_fo4sf_source_filter.ts` hands the Referral leads back after DW3, and any a stopped run left; 35/35 twice on one copy, exit 0, the QA-501 cleanup line PASS both times |
| QA-503 | #6886 TEST-FLAKES-17 (merge 3bc0a01d7) | `tests/check_bk3_links_browser.cjs` waits for the dialog to detach and the address to drop ?open before judging; `check_bk3_links_browser.cjs` 56/56, exit 0 (375 and 1440 px; one run: the code change removes the race) |
| QA-797 | #6997 (merge e625dda21) | `tests/journeys/j_96.ts` W7's planted row has its own `created_by` and is removed when W7 ends and before it starts; j_96 27/27 twice on one copy, exit 0, the QA-797 cleanup line PASS both times |

## Still happen (18), code read on main
QA-422 (`pages/review.tsx:144-147`), QA-433 (`runtime/filing-changes.tsx:74`), QA-434 (`runtime/employer.tsx:43-47`), QA-436 (`runtime/representative-review.tsx`, no next step), QA-512 (no route declares a LICENCE-class key), QA-513 (Ambiguity unanswered; `tests/qa/check_r16_deny_sweep.ts` run by nothing in CI), QA-571 (moved mail to the current host only, `booking/service.ts:723`; the connected-calendar sync now covers the old host's calendar, line 726), QA-609 (`firm-scope.ts` `asBypass` checks no line was written), QA-615 (`invoices/drafts.ts` transactions have no `maxWait`/`timeout`), QA-623 (`cognito.ts:58` `secondStep: true` from the setting), QA-625 (sweep reads only `api/src/**/*.ts`), QA-626 (`consent-store.ts:145-155` through `msg_outbox`), QA-627 (`unsubscribe.ts:57-60` headers on service mail), QA-755 (needs the shared demo read on the Mac), QA-796 (no preview on `retainers/templates-page.tsx`), QA-810 (`sales/arrival.ts:165` queues the arrival merge for web-form arrivals), QA-811 (only the daily-cap alert, `messages.ts:425`), QA-812 (`sales/arrival-port.ts:38` attaches to an open prospect only). The line in each row says the same.

## Checks run (f383b08e1, cloud, AI_LIVE=off)
Pure checks: `check_uxa3_words_rules.ts` 6/6 exit 0; `check_qa424_425_document_lines.ts` 12/12 exit 0. Isolated copy qa_sc :4471 (fresh database, started and stopped in the same command):
| Check | Rows | Result |
|---|---|---|
| `node tests/check_qa424_425_documents_browser.cjs 4471 xr_studio_qa_sc` | QA-424, QA-425 | 12/12, exit 0 |
| `node tests/check_bk3_links_browser.cjs 4471` | QA-503 | 56/56, exit 0 |
| `npx tsx tests/check_fo4sf_source_filter.ts 4471 xr_studio_qa_sc`, twice | QA-501 | 35/35 and 35/35, exit 0 |
| `npx tsx tests/journeys/j_96.ts qa_sc 4471`, twice | QA-797 | 27/27 and 27/27, exit 0 |

First try of fo4sf and j_96 stopped at setup (exit 2, "local sign-in stand-in is off": the copy was started without `PLATFORM_IDENTITY=local`); the second try, with it, is the result above.

## What I could not test
QA-755 (shared demo on the Mac). The 18 still-failing rows were read in code, not walked on screens: no fix has merged for any of them, so a walk would only repeat the row's own evidence.

## Questions for the tech lead
1. 149 of the 173 top-half Minor rows are named or edited by open PRs (79 named, 70 edited, mostly sweep B2 #7084). Recommendation: once #7084 and the minor-batch PRs merge, a sweep C2 over the rows they leave open.
2. QA-513 (Ambiguity) has had no answer since 19 Nov. Recommendation: add `tests/qa/check_r16_deny_sweep.ts` to CI and keep R1.6's line as written.

## Suggestions
* *Later · Scaffolding:* `lane.sh bind qa` on a cloud copy checks out the qa lane's newest branch, which was another session's open PR branch (#7051, `claude/qa-golden-journeys-20261214b`); this copy moved back to its own branch before any commit. Binding should not adopt a branch with an open PR.
