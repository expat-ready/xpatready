Title: records: MAJOR-BUG-ROWS — every open Major in BUGS.md has a row id or a closing reason (9 new ready rows; 13 already fixed on main)

Records only: 9 new rows at the end of `product/BACKLOG.md` (edited at the tech lead's brief, which names the file), one note on each open Major's line in `product/qa/BUGS.md`, and this body. No app code, no test changed, no migration, no shared contract changed. Live AI off, US$0. Item: none (records). Branch from origin/main 96c929c9b. Model: Opus 5.5, effort: medium (the brief's line).

## Explainer
The 13 Dec coverage audit found 32 open Majors in `qa/BUGS.md` and said about 26 had no row, no PR and no lane. The founder ordered (13 Dec ~09:20 IST) that every one gets an owner. This lane read all 32 against main's code, the backlog, the 31 open PRs and the closed list.

Result: only **9** need a new row. **13** are already fixed on main and wait only for qa's retest (their lines in BUGS.md were never updated). **9** already have a row or a merged fix. **1** (QA-181) is lane tooling, not a Release 1 item. The audit's list of 26 was complete: no further unowned Major was found (the other six, QA-622, QA-1059, QA-1069, QA-1074, QA-1077, QA-1078, each have a row or a merged fix).

No bug was closed here: qa closes after its retest. Each bug's line now carries its row id, or the fixing PR or file:line for the retest.

## The 32, one by one
New rows (9), in the brief's order (no new golden-journey blocker; demo rehearsal; journey UX; retry-only tests):

| Bug | Row | Size |
|---|---|---|
| QA-1081 | QA1081-FAMILY-READY | M |
| QA-1080 | QA1080-GUARDRAIL-SEED (waits on the row above: same file) | M |
| QA-1082 | QA1082-WON-PROSPECT | S |
| QA-439 | QA439-DECIDERS-FIRST | M |
| QA-928 | QA928-PF28-LEAK | S |
| QA-314 | QA314-JOIN-RACE | S |
| QA-929 | QA929-VIEWS-FOCUS | S |
| QA-930 | QA930-CARD-FOCUS | S |
| QA-497 | QA497-LIST-STABLE | S |

Already fixed on main, for qa to retest and close (13):

| Bug | Evidence |
|---|---|
| QA-885 | `stripe-rail.ts:63` card only; #5507; R1.57 Works (#5483); keyed walk 48957663362, j_57 success (12 Dec) |
| QA-867 | `/legal/*` routes, `routes.tsx:65-67` (IR-13); R1.100 Works 12 Dec |
| QA-866 | #5641 (7 Dec); `check_qa866_upload_menu_focus.ts` |
| QA-843 | #4864 (4 Dec); the checks use the firm's day |
| QA-842 | #4580 (2 Dec); `arrival.ts:77`, `isolated.sh:112-113` |
| QA-921 | #6361 (NF-2) for j_100; #5864 (IR-2b) for j_77; j_77 77/0 on 13 Dec |
| QA-817 | #4690; the row is already in `BUGS-CLOSED.md`; the open-file line is a leftover |
| QA-754 | #3937 (LR-110, 27 Nov); off the quarantine list after 5 green runs |
| QA-498 | #2054 (17 Nov) |
| QA-201 | `typecheck.mjs:27-70`; `check-typecheck.sh:26-27` |
| QA-932 | #6127 (PIPE-247d) |
| QA-1063 | #6543 (RETRY-FIX) |
| QA-931 | a0e08ca3 (NIGHTLY-RED-1211): most likely the same torn read; qa confirms on the next 5 first-try records |

Already owned (9): QA-1072 (CS-98r-2 #6665, CS-98b to CS-98e, CS-98s1 to CS-98s3b, AG17-OFFER, AG17-LINK with RQ-07, CP9-2, CP9-3, CP9-4, CP9-6, AG17-9) · QA-1073 (HUMAN-REVIEW-1; GJ8-HUMANREVIEW is a draft of the same) · QA-622 (IJ-1, IJ-2 merged; IJ-3 #6564 open) · QA-1059 (PF-4bp part 4, QA-1060) · QA-1069 (AG18-CASE #6661 open) · QA-1074 (QA1074-SLOTS, J42-TARGET; j_42 33/0 on 13 Dec) · QA-1077 (#6521 merged) · QA-1078 (#6520 merged) · QA-427 (fixed by #1652, 12/12; the one open point is covered by the rule's unit check).

Not a Release 1 item (1): QA-181 (lane tooling; #727 fixed the bind for merged, unrelated or stale branches; for qa to close or re-rate Minor).

## What this lane ran (main 96c929c9b, isolated copies, never :4400)
* QA-497: `check_forms_qa237_qa239_held.ts` 4 runs on one copy: 4 of 4 exit 0, each "approved 185, placed 154". Not reproduced; no fix commit is known, so the row asks for a 20-run proof or the cause.
* QA-439: `tests/qa/check_qa439_deciders_first.cjs`: 5 PASS, 11 FAIL, exit 1. Part of the red is the check's exact match on "Personal details" (the parts are now "Personal details (1 of 8)").
* Everything else was read from code and records, not run. The clone is shallow (history from 10 Dec), so older fixes are cited by PR number from GitHub's search and by file:line on main.

## Done when
* Every open Major's line in `qa/BUGS.md` holds "Records lane, 13 Dec" with a row id or a reason: a count over the file gives 32 of 32 (run by this lane).
* The 9 new rows each name area, what is wrong, a Done when with a test that fails today (QA497-LIST-STABLE: a 20-run proof, since it did not reproduce), a duplicate check, a touch list, waits-on and size.
* `tools/check-docs.sh`, `tools/names-check.sh` and the push guard pass. Stop after 3 tries on a failing step, then "Question for the tech lead".

Mutation: records only, no code to mutate.
Size: about 50 changed lines in two records files, plus this body.
Docs read: none (no library API).

Duplicate check: searched BACKLOG.md for each bug id, suite file name and theme; the 31 open PRs (read 13 Dec); `git log origin/main`; `qa/BUGS.md` and `qa/BUGS-CLOSED.md`; `design/sample-estate-2026-12.md` (SE-1 to SE-5) and `design/shape-gj7-2026-12-13.md`. Found and named in the rows: PL-2, IR-2, IR-2c, IR-2d, SE-1 to SE-5, L-PIPE11, PAY-DIALOG-FOCUS, PL11-FOLLOW, RETRY-FIX, SA4-TAXNUM. No other PR or branch shapes these rows.

## Questions for the tech lead
1. **QA-1073 has two rows for one thing** (HUMAN-REVIEW-1 and the draft GJ8-HUMANREVIEW). Recommendation: keep HUMAN-REVIEW-1 (it carries the founder's "Should, never a blocker", P-1001), remove the draft, and have qa re-rate QA-1073 below Major so GJ8 is not counted as blocked by a Should row.
2. **QA-427**: close on the unit check (recommended), or wait for a screen walk that needs the Adobe Validate step on the Mac?
3. **QA-1081**: if the fourth filing cannot be Ready to file without the Mac's Adobe Validate (never simulated, P-46, P-171), the row ends with that filing shown as waiting for the validated copy and the script keeps the re-worded scene 10. Recommendation: accept that outcome; do not simulate.
4. **The first ten to start** (recommendation): one qa retest lane for the 13 fixed bugs first, since it clears 13 Majors with no build; then lanes on QA1081-FAMILY-READY, QA1082-WON-PROSPECT, QA439-DECIDERS-FIRST, QA928-PF28-LEAK, QA314-JOIN-RACE, QA929-VIEWS-FOCUS, QA930-CARD-FOCUS, QA497-LIST-STABLE in parallel (no touch list overlaps), and QA1080-GUARDRAIL-SEED when QA1081 merges.

## Hand-over
Nothing is in flight but this PR. Next step (Lead): answer the four questions, start the qa retest lane and the fix lanes above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovtKEde8gjbJFqpMCo
