# qa explore — close-by-evidence sweep B2 (R1.80), 14 Dec 2026

**Run:** qa lane, cloud session, main **71280c0cf** (origin/main, unchanged through the run). Records only, no app code. Live AI off, US$0. Like sweep A (#6898, still open).
**Scope:** the open rows QA-100 to QA-499 in `qa/BUGS.md` (196) less every ID an open PR's title or body names (99 open PRs read with `gh api`, 14 Dec 09:37Z, re-read before the move: none of the scope newly named): **83 rows**.
**Verdict:** **13 closed with proof** (15 proven; QA-347 and QA-356 were closed on main meanwhile by sweep D), **2 narrowed** (a part proven fixed, the rest open), **20 re-dated still failing with today's repro**, **46 re-dated not re-walked** (no check of their own; a walk by screens is owed). No new finding.

**Merge with main (15 Dec, at the tech lead's ask):** main had taken sweep D (main f383b08e10), which closed QA-347 and QA-356 and added its own lines to rows in this range. Main's rows and lines are kept; this PR adds only its own: 13 closes (QA-347 and QA-356 dropped here, already closed on main; S3's 22/22 run agrees) and its 14 Dec line on the other 68 rows, after sweep D's.

## Checks run (each on its own fresh isolated copy unless pure; `isolated.sh … start --ttl 60 AI_LIVE=off`, stopped in the same command)
| Check | Result | Rows |
|---|---|---|
| `tests/check_minor_batch_s2.ts` (copy b2s :4471) | 21/21, exit 0 | QA-177, QA-178, QA-179, QA-186, QA-204, QA-304 closed; QA-310 seen again ("In Release 8") |
| `tests/check_minor_batch_s3.ts` (copy b2s3 :4475; the first try on b2s exited 1 only because s2 had left the six loaded, configured load 409) | 22/22, exit 0 | QA-347, QA-356 proven (closed on main by sweep D meanwhile) |
| `tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs` (:4474) | 2/2, exit 0 (40 of 40 tries) | QA-376 closed |
| `tests/qa/check_qa447_self_review_record.cjs` (:4472) | all passed, exit 0 | QA-447 W5 (narrowed) |
| `tests/runtime/check_pl17_grouping.ts` (pure) | 32/32, exit 0 | QA-388 |
| `tests/check_pl17_grouping_browser.ts` (:4477, finished story) | 22/0, exit 0 | QA-388 closed |
| `tests/runtime/check_case_engine.ts` (pure) | 86/86, exit 0 | QA-272 (narrowed) |
| `tests/check_c101_row_ten.ts` (pure) | 6/0, exit 0 | context for QA-222 |
| **new** `tests/qa/check_sweep_b2_probes.ts` (runs :4473, :4476, :4478) | 4/8, 8/12, 10/14, each exit 1 on the still-failing rows' lines | closed QA-290, QA-222, QA-216, QA-205; still fail QA-155, QA-188 (a) and (b), QA-273 |

## Closed (13): QA-177, QA-178, QA-179, QA-186, QA-204, QA-205, QA-216, QA-222, QA-290, QA-304, QA-376, QA-388, QA-451
Each row's proof (sha, check, exit code) is in its `BUGS-CLOSED.md` line; the rows word for word in `history/qa-bugs-closed-2026-12-14-evidence-sweep-b2.md`. QA-451 is closed on records: PF-1 is done and its row left BACKLOG; its review records the tech lead's choice (load-time stop, red in CI).

## Narrowed (2): QA-272, QA-447
QA-447: W5 fixed (its check passes); W1-W4 not re-walked. QA-272: the client's `01..09` hint fixed (engine check); row 10's hedged reason still in `api/src/checkpoint-words.ts:47`; focus point not re-walked.

## Still failing, re-dated with today's repro (20): QA-155, QA-160, QA-188, QA-238, QA-258, QA-261, QA-273, QA-287, QA-288, QA-298, QA-310, QA-313, QA-320, QA-326, QA-386, QA-387, QA-411, QA-428, QA-475, QA-480
Probe repros: QA-155 (404 "No such checklist line." on a waiting line the officer sees), QA-188 (client 200 on /releases with 7 releases; 32 of 200 configuration lines in the officer's /activity), QA-273 (5 library lines reach the solo firm's representative). The others are code reads on 71280c0cf, file and line in each row. QA-326 was already re-dated today by QA-REREAD-LEFTOVERS (44/46, exit 1).

## Not re-walked (46): QA-130, QA-175, QA-185, QA-217, QA-220, QA-223, QA-224, QA-230, QA-232, QA-236, QA-243, QA-248, QA-253, QA-257, QA-259, QA-260, QA-264, QA-266, QA-279, QA-280, QA-281, QA-284, QA-292, QA-319, QA-331, QA-333, QA-334, QA-346, QA-351, QA-353, QA-360, QA-368, QA-369, QA-380, QA-381, QA-389, QA-407, QA-408, QA-409, QA-419, QA-429, QA-431, QA-432, QA-440, QA-443, QA-444
None has a check of its own, and no merged change names it (`git grep -w QA-n` over api, engine, web, contracts and tests: none, except QA-440, named only as allowed to stay in `check_qa439_question_order_api.ts`). Most are words or focus met on a walk by screens. Each row carries a dated 14 Dec line saying so. This is **not** today's repro: the "Done when" asks for one, and these 46 rows do not have it (see Questions).

## What I could not test
Walks by screens of the 46 rows above (no time-boxed check exists for them; each needs its own walk). No headed walk was run (cloud, headless only).

## Questions for the Lead
1. The 46 not re-walked rows: recommendation: a sweep B3 that writes probes for the API-shaped ones (QA-175, QA-220, QA-236, QA-257, QA-258, QA-259, QA-264, QA-280, QA-281) and one browser walk per screen for the words rows, grouped by screen.
2. QA-480 stays an Ambiguity: the done PF-6b row still says no starter role holds a money key, while the seed gives drafts by `agent/invoice:create` (SA-06 v3.15 §10b). Recommendation: record that SA-06 applies (P-70) and close it.

## Suggestions
* *Later · Scaffolding:* fold `check_sweep_b2_probes.ts`'s still-failing lines into the owning lanes' rows when they fix QA-155, QA-188 and QA-273 (each line fails today and passes when fixed).
