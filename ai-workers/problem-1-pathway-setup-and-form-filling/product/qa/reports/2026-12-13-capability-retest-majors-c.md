# qa capability retest — Majors C (QA-497, 314, 885, 928, 929, 930, 931, 1091, 1124) and Fixed Minors, 13 Dec

Run: `/qa capability retest`, on the founder's typed ask. Main **e57e8e959a** (#6861), cloud copy, branch
`claude/fervent-babbage-m0qfwa`. Live AI off, US$0. Each check ran through `product/tools/run-suites.sh --only` (its own
isolated copy and CI's command, no `--retry`, so every pass is a first try), twice. The demo (:4400) was not touched.

## Verdict
**Open Majors in this batch: 9 → 0.** All nine pass on main and are closed. QA-808's row moves (closed 1 Dec). QA-1123 is
closed as a duplicate of QA-1110. Minors: 5 closed (fix on main, check green), 2 closed as not-a-defect. **None reopened.**
New bugs: 0.

## Majors
| Bug | Fix on main | Here (2 runs, first try) | CI since the fix | Verdict |
|---|---|---|---|---|
| QA-497 | #6754 QA497-LIST-STABLE | held 24/24 ×2; with `QA497_RUNS=4` 27/27 ×2: 10 of 10 builds → `vv.single-ae2133b8a398`, 185/154 | no retry-only pass in PR comments since 07:24Z | closed |
| QA-314 | #6757 (joins read held 1.5 s) | qa206_name_browser 16/0 ×2, B78 join message PASS | no retry-only pass | closed |
| QA-885 | stripe-rail card only + #5507 | not runnable here (no Stripe key) | keyed walks-stripe [49121378790](https://github.com/expat-ready/xpatready/actions/runs/49121378790) on main 91de3f7edc (14:26Z, ancestor of e57e8e959a; no client-money or j_57 change since): j_57 27/0 (W4 pays, W5 Paid into OPERATING, W6 declines with reason, W9 reaches R1.58) | closed |
| QA-928 | #6771 QA928-PF28-LEAK | pf28_inputs 55/55 ×2, QA-928 writer line PASS | first-try PASS in 6 pr-suites runs (below); last retry-only pass 12 Dec 23:00Z (#6639), before the fix | closed |
| QA-929 | #6759 | pf22s_views_browser 50/50 ×2 | first-try PASS in 6 runs; retry-only passes 12 Dec 22:59Z (#6634), 13 Dec 06:45Z (#6632), both before the fix (07:39Z) | closed |
| QA-930 | #6762 QA930-CARD-FOCUS | fo7s2_card_browser 56/56 ×2 | first-try PASS in 6 runs | closed |
| QA-931 | #6687 NIGHTLY-RED-1211 | c212_progress 55/0 ×2 | 4 first-try records (Majors B report) + 2 here + 2 earlier local = 8 first tries, 0 retries since the fix. No pr-suites run between 04:40Z and 16:15Z ran it | closed (the owed 5th first-try record is met here) |
| QA-1091 | #6798 (line 77 waits for focus) | c69_page_browser 55/55 ×2, line 77 PASS (`#result`) | first-try PASS in 6 runs | closed |
| QA-1124 | #6835 PL16C1-FIELD-ERROR | pl16c1_field_error 10/10 ×2 | first-try PASS in 6 runs | closed; **PL-16c-1 still needs its M3 re-score (P-1012)** |

CI first-try records read (pr-suites job logs, `| <suite> | PASS |`, no retry line): runs 49120747229, 49120755021,
49121378880, 49126076115, 49126431213, 49126456412. Retry watch: every repo comment since 12 Dec 20:00Z with "passed on
retry" or "failed twice" (18): none names any of these suites after its fix merged.

## Records-only moves
* **QA-808**: closed 1 Dec (fixed by #4529, `check_qa808_survivor_box.ts` 5/5 twice, walks 46648712341); row moved to `BUGS-CLOSED.md`.
* **QA-1123**: duplicate of QA-1110 (P-1012 (1): off-scale type counted once, app-wide, under PL-22b/c). QA-1110 stays open and now names it.

## Minors
| Bug | Fix on main | Check here (×2) | Verdict |
|---|---|---|---|
| QA-210 | #936: `Sources.apply` under `QUEUE_TX` (`api/src/sources.ts:935`) | check_qa144_place_step 23/23 (slowed Apply → 503 in words, nothing applied), run beside other suites | closed |
| QA-861 | `ClientNotesController` uses `idParam` (`api/src/case-notes/routes.ts`) | check_csnt1_notes 59/0, three QA-861 lines PASS | closed |
| QA-862 | `idParam(id, "firm")` first (`api/src/platform/audit/access/report.ts:185,189`) | check_aud3_access 68/0, QA-862 line PASS | closed |
| QA-876 | `find-box.tsx` late focus guard (row file `web/src/MODULE.rows/QA-876.md`) | check_qa876_narrow_slash 3/3, check_qa860_find_slash_tabs 6/6 (T4 PASS) | closed |
| QA-917 | j_77 fixture hardened (product was right) | nightly [49088756853](https://github.com/expat-ready/xpatready/actions/runs/49088756853) on 1624c66b80: j_77 77/0 exit 0 | closed |
| QA-211 | n/a | n/a | **not-a-defect**: the behaviour meets P-120 as written (the row says so); a founder preference for a stricter reading, so a backlog row if wanted |
| QA-525 | n/a | n/a | **not-a-defect**: a test gap; the code refuses on `/steps` and `/response-sent` through the same `change()` check H4 proves; R1.109 stays Works |

**Minors named by a main commit** (`git log origin/main --grep QA-<n>` for every open Minor): the only hits are qa or
records commits that log or re-rate a row (QA-181, QA-326, QA-1079, QA-1086, QA-1126, QA-1129, QA-1130). No fix commit,
so none is closed on this ground.

## Not tested
* QA-885 was not walked here (the cloud lane has no Stripe test key). It is closed on main's keyed run above.

## Questions for the Lead
1. PL-16c-1 now has its QA-1124 fix on main. Should it be re-scored for M3 in the next UI scoring round (P-1012)?
2. QA-211 was open as the founder's preference (a stricter P-120 reading: the person confirms or rewrites each near-duplicate reason). It is closed as not-a-defect. Should the founder be asked whether to make that stricter reading a backlog row?
3. QA-497 and QA-314 are closed on two local first tries each, with no CI first-try record since their fixes; the Majors B round held QA-931 until 5 CI first-try records. Is the lower bar acceptable, or should both be held until CI picks their suites?

## Suggestions
* *Later · Scaffolding*: QA-525's H4 could also assert `/steps` and `/response-sent` (a test-hardening row, not a bug).
