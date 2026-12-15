# qa after-merge, tonight's batch (15 Dec, for the tech lead Lead 4)

**Brief (Lead 4, 15 Dec 22:5x IST):** on origin/main, retest the rows these merges claim to close or prove: #7017, #7018, #7251, #7258, #7247, #7210, #7254, and #7239 (the tool's own local tests only). Add #7267 and #7272 only once the API says merged=true. Run each row's check twice, each time on a fresh isolated copy. A pass closes the row by evidence; a fail keeps it open with a one-line fix proposal. Records and replayable checks only.

**Tested commit:** origin/main **a52601eb** (#7239's merge, the newest). Every merge in scope is in it.

**Where:** a cloud qa copy. Each check ran on its own fresh isolated copy: stream A on :4474, stream B on :4476, each started and stopped in the same command. Settings: AI_LIVE=off, PLATFORM_IDENTITY=local. US$0. :4400 was not touched (none runs here).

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

## Copy runs (interim; each on its own fresh isolated copy)

| PR | Row | Check | Run 1 | Run 2 |
|---|---|---|---|---|
| #7017 | QA-813 (layout) | `check_fo7s5_statements_browser.ts` | 33/33, exit 0 | 33/33, exit 0 |
| #7017 | QA-846 | `check_fo7s3r_trust_request_list_browser.ts` | 23/23, exit 0 | 23/23, exit 0 |
| #7017 | QA-872 | `check_fo7m_monthly_check_browser.ts` | 22/22, exit 0 | 22/22, exit 0 |
| #7017 | QA-282 (1024 px name column) | `check_s7_preview_forms_row_browser.cjs` | 4/4, exit 0 | 4/4, exit 0 |
| #7251 | SE-3 | `check_se3_four_cases.ts` (runs `demo-golden.sh` itself) | 16/16, exit 0 | 16/16, exit 0 |
| #7258 | QA-1300, 1301, 1302, 1304, 1305, 1306, 1307, 1314 | `tests/qa/check_qa_film_path_1215.cjs` after `demo-golden.sh` (golden PASS) | 0/19, exit 1 (still open, as the check expects) | 0/19, exit 1 |

The film-path check's first run (qa4_film_1) did not test anything. It loaded a bare `require("playwright")` and found no browser in this cloud copy. I fixed the check in 8f91b174 (studio Playwright + `launch-options.cjs`) and ran it again on two fresh copies: qa4_film_2 and qa4_film_3.
