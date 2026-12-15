# qa after-merge, tonight's batch (15 Dec, for the tech lead Lead 4)

**Brief (Lead 4, 15 Dec 22:5x IST):** on origin/main, retest the rows these merges claim to close or prove: #7017, #7018, #7251, #7258, #7247, #7210, #7254, and #7239 (the tool's own local tests only). Add #7267 and #7272 only once the API says merged=true. Run each row's check twice, each time on a fresh isolated copy. A pass closes the row by evidence; a fail keeps it open with a one-line fix proposal. Records and replayable checks only.

**Tested commit:** origin/main **a52601eb** (#7239's merge, the newest). Every merge in scope is in it.

**Where:** a cloud qa copy. Each app check ran on its own fresh isolated copy, started and stopped in the same command:
* stream A on :4474: money, Preview, QA-1127 family, GJ14;
* stream B on :4476: SE-3, film path;
* stream C on :4477: the second valid film run;
* streams D and E on :4476: #7018's suites.

The pure checks (no server) ran without a copy; their output is logged (`nocopy/*.out`, in the qa copy's scratch folder); their exit codes were read from the shell and not written to a file. Settings: AI_LIVE=off, PLATFORM_IDENTITY=local. US$0. :4400 was not touched (none runs here).

**Note:** the local PostgreSQL cluster (:54329) had stopped after the container restarted, leaving a stale pid. The first attempt therefore refused to start copies ("start the demo database first"). I restarted the cluster alone with `pg_ctl -D .tools/solution-1-prototype/pg18-data start` and started no app. Then every copy run started again from the beginning.

## Checks that need no copy (twice each, exit codes)

| PR | Check | Run 1 | Run 2 |
|---|---|---|---|
| #7018 | `tests/check_wording_screens.ts` (QA-169, QA-870, QA-890, QA-809, QA-1116 and QA-393 (c) pass and fail lines) | 15/15, exit 0 | 15/15, exit 0 |
| #7239 | `tests/check_staging_content_staff_job.ts` (the tool's local tests, no AWS) | 38/38, exit 0 | 38/38, exit 0 |
| #7239 | `cmp` of the proposed workflow file with `.github/workflows/staging-content-staff.yml` | exit 0 (byte for byte) | — |
| #7210 | `tests/runtime/check_qa1127_client_boxes.ts` | 32/32, exit 0 | 32/32, exit 0 |
| #7210 | `tests/runtime/check_pl17_grouping.ts` (QA-388: parts never move) | 32/32, exit 0 | 32/32, exit 0 |
| #7254 | `deploy/cdk npm test` | 298/298, exit 0 | 298/298, exit 0 |

## Copy runs (each on its own fresh isolated copy)

| PR | Row | Check | Run 1 | Run 2 |
|---|---|---|---|---|
| #7017 | QA-813 (layout) | `check_fo7s5_statements_browser.ts` | 33/33, exit 0 | 33/33, exit 0 |
| #7017 | QA-846 | `check_fo7s3r_trust_request_list_browser.ts` | 23/23, exit 0 | 23/23, exit 0 |
| #7017 | QA-872 | `check_fo7m_monthly_check_browser.ts` | 22/22, exit 0 | 22/22, exit 0 |
| #7017 | QA-282 (1024 px name column) | `check_s7_preview_forms_row_browser.cjs` | 4/4, exit 0 | 4/4, exit 0 |
| #7251 | SE-3 | `check_se3_four_cases.ts` (runs `demo-golden.sh` itself) | 16/16, exit 0 | 16/16, exit 0 |
| #7018 | QA-870 | `check_aud4s_activity_log_browser.ts`, `check_aud4_firm_log.ts` | 63/63 and 33/33, exit 0 | 63/63 and 33/33, exit 0 |
| #7018 | QA-890 | `check_pf118_business_browser.ts` | 20/20, exit 0 | 20/20, exit 0 |
| #7018 | QA-809 | `check_fo3w_booking_browser.ts` (with `--tsconfig api/tsconfig.json`) | 67/67, exit 0 (qa4_fo3w_3) | 67/67, exit 0 (qa4_fo3w_4) |
| #7210 | QA-1127 | `tests/qa/check_qa1127_client_parts.cjs` (configured checkpoint, Client A, 375 px) | 3/3, exit 0 | 3/3, exit 0 |
| #7210 | QA-445 | `check_qa445_every_part_browser.cjs` | 24/24, exit 0 | 24/24, exit 0 |
| #7210 | QA-446 | `check_qa446_confirm_counts_browser.ts` | 45/45, exit 0 | 45/45, exit 0 |
| #7247 | QA-1210 | `tests/qa/check_qa_gj14_renewal_screens.ts` | 26/26, exit 0 | 26/26, exit 0 |
| #7247 | QA-1211 | `tests/qa/check_qa1211_gj14_expiry_by_screens.ts` (screens only) | 29/29, exit 0 | 29/29, exit 0 |
| #7258 | QA-1300, 1301, 1302, 1304, 1305, 1306, 1307, 1314 | `tests/qa/check_qa_film_path_1215.cjs` after `demo-golden.sh` (golden PASS) | 0/19, exit 1 (still open, as the check expects) | 0/19, exit 1 |

The film-path check's first run (qa4_film_1) did not test anything. It loaded a bare `require("playwright")` and found no browser in this cloud copy. I fixed the check in 8f91b174 (studio Playwright + `launch-options.cjs`) and ran it again on two fresh copies: qa4_film_2 and qa4_film_3.

The two QA-809 attempts before those (qa4_fo3w_1 and qa4_fo3w_2) did not run. My command left out `--tsconfig api/tsconfig.json`, which the check needs for the app's decorators ("Parameter decorators only work when experimental decorators are enabled"). This was my error, not the app's.

## Verdict

**Six rows closed by evidence; no new bug; no regression in the merged rows.** Open rows on main a52601eb: **236 → 230**.

| Row | Merge | Verdict |
|---|---|---|
| QA-846 | #7017 | **Closed** (`BUGS-CLOSED.md`) |
| QA-872 | #7017 | **Closed** |
| QA-169 | #7018 | **Closed** |
| QA-870 | #7018 | **Closed** |
| QA-890 | #7018 | **Closed** |
| QA-809 | #7018 | **Closed** |
| QA-813 | #7017 | **Open:** the layout part passes. The date part still fails: the trust ledger writes "Dec 1, 2026" (`trust/party.tsx:39`, en-CA) beside the panel's "1 Dec 2026". Fix: `party.tsx:39` uses the panel's `day()`. |
| QA-282 | #7017 | **Open:** the 1024 px part passes. The file-address part (a 401 shown as raw JSON) is not covered by #7017 or by any check. Fix: answer a browser on the file route with a plain page, or the Lead rules that part won't-fix. |
| QA-1115 | #7017 | **Open:** #7017 sent it to the Lead as a question (tabs at 1024 px); no fix was claimed. |
| QA-1116, QA-393 | #7018 | **Open:** fixed in part, as #7018 says. Their pass and fail lines in `check_wording_screens.ts` pass. The rest is WORDING-SCREENS-2. |
| QA-1300, 1301, 1302 (Major), 1304, 1305, 1306, 1307, 1314 | #7258 | **Open, re-proved:** `check_qa_film_path_1215.cjs` fails 0/19 twice on the golden copy. The fixes are #7267 (F-10: QA-1300, 1304, 1305, 1306) and #7272 (QA-1302), both unmerged at the last API read (merged=false), so not tested. **[Major QA-1302]** belongs on #7272's title (its fix row). |
| QA-1303, 1308, 1309, 1310, 1312, 1313, 1315 | #7258 | **Open:** found by hand on #7258's walk and not in its check. No fix has merged, so nothing to retest. |
| QA-1127, QA-388, QA-445, QA-446 | #7210 | **Still closed:** each re-proved twice. QA-388 by `check_pl17_grouping.ts`: parts never move. |
| QA-1210, QA-1211 | #7247 | **Still closed:** each re-proved twice, QA-1211 by screens only. |
| SE-3 (R1.80, R1.82) | #7251 | **Proved:** 16/16 twice. Four Visitor visa cases at four stages on the golden copy. |
| PL-4 | #7254 | **Proved:** `deploy/cdk` 298/298 twice. Staging step 6 was already proven, so it was skipped. |
| STAGING-SYSTEM-POOL step 4 | #7239 | **Proved, locally only:** the tool's tests 38/38 twice, and `cmp` of the workflow file exits 0. Staging itself waits for the real run. |

## CI on main (GitHub run ids)

* **main-smoke on the head a52601eb (49590678251): success.** item-proof 49590678004 and walks 49590678103: success.
* #7017's merge 67b14407a9: item-proof 49573490920, walks 49573490935 success. Its main-smoke 49573490957 was cancelled (superseded).
* #7018's merge 63f5ecde49: item-proof 49587598196, walks 49587598286 success. Its main-smoke 49587598166 was cancelled (superseded).
* **main-smoke was red on #7251's merge a16091a9e8 (49567807176) and on #7270's merge 64db3a3a14 (49575620085).** Both failed the same way: `parts (6)` hit the 50-minute step timeout with no failed suite. The last suites to start were `check_x2b_dialog_browser.cjs` and `check_qa621_persona_door_production.ts`. With b3d8c6f56d's part 5 this afternoon, that makes three timeouts on main in a row. The head's run is green.

## Not done

* #7267 and #7272: not merged at the last API read, so not retested, per the brief.
* Graph, c8 coverage and a full `run-suites`: not run. The PRs' own CI covers the suites.
* The :4400 read-only walk: no demo runs in this cloud copy.

## Questions for the tech lead

1. **QA-282's file-address part:** should a browser get a plain page there, or is it won't-fix because no screen links to it? My recommendation: won't-fix, then close the row. The part the row was about, the 1024 px name column, is fixed.
2. **main-smoke part timeouts:** there have been three on main today, each with no failed step. My recommendation: a pipeline row that records each part's per-suite times. The slow suites are `check_pl2_golden` (~490 s) and `check_all_screens_sweep_browser` (~470 s). Use those times to rebalance the parts before raising the 50-minute limit.
3. **[Major QA-1302]:** should the tag go on #7272's title? My recommendation: yes. Lanes do not retitle others' PRs, so this is the Lead's edit.
