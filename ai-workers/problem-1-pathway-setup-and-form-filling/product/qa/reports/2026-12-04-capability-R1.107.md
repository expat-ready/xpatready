# qa capability R1.107 — pathway assessment AS-2 (4 Dec 2026)

**Run.** Cloud qa (new account), Opus 5.5 medium (P-788), for Lead 18. Asked: re-score R1.107 now that #4746 (AS-2d2) and #4874 (FO-15a) are merged. Tested on main **bb33cb192**; main's head is now **d08be584a**, whose only change since is the push guard (`tools/push-guard.sh` and its fixtures, no app code), so the result stands for d08be584a. Fresh isolated copies only (never :4400), live AI off, US$0. Per-run lines: `2026-12-04-capability-R1.107/`.

## Verdict
> **Superseded (note added 6 Dec when main was merged in on a conflict, P-270):** main now holds a newer score, `qa/reports/2026-12-05-capability-R1.107-R1.112.md` on 041d959a0. FO-15b (#4932) and AS-2c (#5102) have merged since, and j_107 is 23/23 through the API. R1.107 is still Partial, waiting on FO-15s and AS-2cs. This report stays as the 4 Dec record, and the `qa/CAPABILITIES.md` row and `qa/clauses.tsv` rows keep main's newer score.

**Partial (unchanged). Parts missing: FO-15b (the lead's stored assessment API; PR #4932 open, not merged), AS-2c (the client copy API; no PR), AS-2cs (the Share with client dialog; no PR). No verdict (P-606).**
FO-15a (#4874, merge 6409d48d8) and AS-2d2 (#4746, merge 7304b90d9) are on main. Neither moves the row: the one failing step, W5 (a client copy can be sent), needs FO-15b, AS-2c and AS-2cs. The FO-15a tables are there but nothing writes to them yet.

## Evidence
| Check | Where | Result |
|---|---|---|
| j_107 (walk.mjs, own isolated copy) | here, bb33cb192, run 1 | 22 PASS, 1 FAIL (W5) |
| j_107 | here, bb33cb192, run 2 | 22 PASS, 1 FAIL (W5) |
| j_107 recorded walk | GitHub walks [47274461070](https://github.com/expat-ready/xpatready/actions/runs/47274461070) job 144844864073, on FO-15a's merge 6409d48d8 | 22 PASS, 1 FAIL (W5) |
| item-proof on 6409d48d8 | 47274460942 | success (prove skipped: no item) |
| walks on main bb33cb192 | 47346288211 | success (no j_107 job: that merge did not touch it) |
| check_as2d1_pnp_cited (ON, BC, SK) | here, isolated copy, twice | 56/56, 56/56 |
| check_as2d2_pnp_cited (AB, MB) | here, isolated copy, twice | 66/66, 66/66 |
| check_fo15a_assessment_schema | here, isolated copy, twice | 45/45, 45/45 |

W5's detail on main: `{"share":false,"tables":"fo_assessment,fo_assessment_fact"}`: the FO-15a tables exist, but there is no share route and no stored assessment on a prospect.

## What works (clause 1, confirmed again)
* All five provincial streams are released as assessment only: Ontario Workforce Priority, BC Skills Immigration Skilled Worker, Saskatchewan Occupation In-Demand, Alberta Opportunity Stream, Manitoba Skilled Worker Overseas (W1, each stream).
* The eligible profile gives Likely eligible. Every rule is met and shows its official page, quote and date, or its Sample label (W2).
* The "not" profile gives Not eligible and names the failed rule with its quote (W3).
* Open a case on a provincial release is refused with 409 "Assessment only: no forms" (W4, the error message in plain words).
* Underneath, the packs confirm:
  * a gate with no source, a bad key or a bad source is refused in words (400);
  * a missing answer gives Possibly eligible naming the fact, never Not eligible;
  * Manitoba with no connection to the province gives NOT "regardless of your points total";
  * FO-15a's assessment rows are insert-only: update, delete and truncate are refused;
  * an override or a re-run with an empty reason is refused;
  * firm B's rows are hidden by PF-12's wall.

## Not tested, and why
* **Clause 2 (client copy), roles on the assessment (view/run/override/review), recovery on a run or a share.** None of these is built: there is no route (FO-15b) and no screen (FO-15s, AS-2cs). They are named, not guessed.
* **A person-facing assessment screen.** There is none on main yet (FO-15s). So for this row there is no headed walk, no 400/1024/1440 browser replay and no axe check. W1-W4 run through the API. The combination page's "Assessment only" state is AS-2a2's row, which has no merged part for this row's walk.
* **A read-only main path on the shared demo :4400.** There is no screen to walk there for this row.

## Bugs
No new bug. Every FAIL names a missing part.

## Questions for the Lead
1. R1.107's chain has FO-15a, FO-15b, AS-2c and AS-2cs. FO-15s (the Assessment panel) is not in j_107's W5 label, but a person needs it before AS-2cs's dialog has a place to sit. Should R1.107's parts list name FO-15s?

## Suggestions
* j_107's W5 label still lists FO-15a as missing. Drop it once FO-15b's PR (#4932) merges, so the label names only what is missing (*Later*, *Scaffolding*).
* The usage lines run `tsx studio/tests/check_*.ts`. From a fresh cloud clone, `npx tsx` without `--tsconfig api/tsconfig.json` fails on `api/src/rule-facts.ts` (parameter decorators). run-suites.sh already passes the flag. The usage lines could say so too (*Later*, *Scaffolding*).

## Hand-over
State: R1.107 Partial, scored on bb33cb192 (= d08be584a's app). Next step: re-walk j_107 when FO-15b (#4932) merges, and again when AS-2c and AS-2cs merge.
