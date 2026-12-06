# qa capability R1.118: platform analytics, one Business page with an audited CSV (after #5279)

**Run:** qa capability R1.118, 6 Dec ~09:0x–10:xx UTC (cloud qa, for Lead 38). Main 4021e1d77 (holds #5279, PF-118 part 3 r1), then again on main ba0cc0e36 (#5338 and #5372 merged meanwhile; neither touches analytics, the console or its web pages). Live AI off, US$0, no model call. Isolated copies only; the shared demo (:4400) was not walked (see "Could not test").

**Verdict: Works.** All three parts of PF-118 are on main (#4954 part 1, #5200 part 2, #5228/#5279 part 3), so it is scored (P-606). Both clauses confirmed:
1. *About eight numbers counted nightly against last month (firms by status, trial conversion, monthly active users) and a feature-usage table*: confirmed.
2. *The CSV export is audited*: confirmed.

One new finding, UX · Minor (QA-890: Usage rows show feature codes). It fails no clause. QA-877 is closed after retest.

## How it was tested
* **The walk, written for this run** (`prototype/studio/tests/qa/qa_r118_business_walk.ts`, 42 checks). It is independent of the builder's check: it never writes snapshot rows by hand. The product's own nightly job (`NightlyNumbers.run`) runs on the copy's own data twice. The first run uses a clock of the 1st of this month at 04:00 Toronto, so it writes the month before's last night. The second uses tomorrow at 04:00, so its cut-off is midnight tonight. Before the second run, three firm staff sign in through the product (`/api/platform/session/local`).
  * Before any night: "No numbers yet", no Download button, and the CSV is refused 409 in words with no audit line.
  * Our Platform Owner signs in on the console's sign-in card and opens **Analytics from the menu**.
  * Business shows This month (December 2026, to date), Last month (November 2026) and "Numbers as of". **Every one of the 15 cells equals the snapshot**, and the API equals the snapshot.
  * On the product's own data: **Active 2** (three Sample firms are Active; the one marked Demo is left out, SA-9-23), **New 2**, and **Monthly active users 3**, equal to today's distinct sign-ins on firms that are not demo. Last month reads 0, which is correct: the firms were made today.
  * There is no money figure and no person on the page.
  * **No filters (SA-9-24):** there is no field, select or form on the page. `?month=…&from=…&firm=…` returns the same read, byte for byte.
  * Usage: a ranked table, or the empty words when there are none. The address keeps the tab across a reload.
  * **CSV:** Download CSV saves `business-numbers-<night>.csv` and says "recorded in the audit trail". Exactly **one** `cross_tenant.access` line is written on the platform's trail for each file. It holds the actor `ourstaff:<Owner id>` and `OUR_STAFF` (who), `at` ≥ the click (when), and `detail.file` = the file's name (which file).
  * The file holds the page's numbers in the page's words, plus the share row and the Usage rows. Counts only: no email, no money, no firm name or id.
  * Breaking it: a double click gives as many lines as files saved. HEAD gets 405 and no line. Two downloads at once give two files and two lines.
  * **Roles:** Support, Admin, Billing operations and Auditor (the last three seeded by SQL: adding staff is R1.117, not under test). Each sees no Analytics link, gets the no-key words by address with no number and no Download, gets 403 in words on the read and on the CSV, and writes no audit line. No token gets 401. A firm's token is refused.
  * Only `platform-owner` holds `system/analytics:view` (SA9-X4 Sample, Lead 16).
  * The Demo badge shows on the demo firm in our firms list, and on no other firm.
  * Keyboard only: Tab reaches the tabs, the arrows switch between them, Shift+Tab reaches Download CSV, and Enter downloads it (one line).
  * Business and Usage at 400, 1024 and 1440 px and at 200 % zoom: axe-core WCAG 2.2 A/AA clean, no sideways scroll, Download visible. No page errors.
* **Headed:** one visible-browser run under xvfb, slowed down. The built-in browser pane is not available in a cloud session. Headless: the same walk 2 more times on fresh copies on 4021e1d, and twice on ba0cc0e.
* **j_118** (the row's own journey, it ends at the next capability's first step, Integrations): 16/16 twice locally on ba0cc0e. Recorded walk on GitHub: walks run [47632319328](https://github.com/expat-ready/xpatready/actions/runs/47632319328), j_118 16 PASS 0 FAIL on ba0cc0e (artifact `walk-j_118-ba0cc0e…`, 4 traces, 17 step shots).

## Suites (run-suites.sh --only, each on its own fresh copy, twice per head)
| Suite | 4021e1d run 1 | run 2 | ba0cc0e run 1 | run 2 |
|---|---|---|---|---|
| check_pf118_snapshot | 45/45 | 45/45 | 45/45 | 45/45 |
| check_pf118_demo_marker | 26/26 | 26/26 | 26/26 | 26/26 |
| check_bypass_uses | 52/52 | 52/52 | 52/52 | 52/52 |
| check_pf16_billing_rules | 58/58 | 58/58 | 58/58 | 58/58 |
| check_pf118_business_browser (extra) | 20/20 | 20/20 | 20/20 | 20/20 |
| check_qa877_feature_usage (extra) | 15/15 | 15/15 | 15/15 | 15/15 |
| qa_r118_business_walk (this run) | 41/41 (headless ×2, headed ×1; before the activity step was added) | | 42/42 | 42/42 |

GitHub, main's head ba0cc0e: item-proof for #5279 (`Completes: R1.118`), started by hand from main: run [47632005706](https://github.com/expat-ready/xpatready/actions/runs/47632005706), success (the row's pack: j_118 16/16, 4 traces and 8 videos; the plan lists no suites, so the four suites ran here only, see the table). The PR's own `ci` ([47611260831](https://github.com/expat-ready/xpatready/actions/runs/47611260831)) ran fast and types; its regression job was skipped.

## Bugs
* **New QA-890 · UX · Minor:** the Usage table shows feature codes (`staff_invite`, `case_open`, `document_upload`) in a `<code>` cell, in the page and in the CSV, where every other row uses plain words. #5279 already removed codes from the Demo tooltip. No clause fails.
* **QA-877 closed:** the three plan-gated entry points call `featureUsed`. `check_qa877_feature_usage` passes 15/15 four times.

## Underneath
* `GET /api/system/analytics` takes no query input (SA-9-24) and reads only `plat_system_analytics_snapshot`.
* `GET /api/system/analytics/export` is `@ReadsAcrossFirms`. Its line is written by the access interceptor before the file is sent, and it carries `noteFileSent(name)`. It sends Cache-Control `no-store` and `nosniff`.
* The migration `20261206050000_shared__pf118_analytics_view` seeds the key on platform-owner only, and has a rollback.

## Could not test
* The **shared demo :4400** read-only walk (QA-13). This cloud copy does not run the demo; the push run of `demo-update` on 4021e1d failed at "move the demo copy to the new main and restart :4400" ([47630714477](https://github.com/expat-ready/xpatready/actions/runs/47630714477)), which is not this capability's. Worth a look by the Lead.
* **c8 coverage** and **graph.mjs** were not run in this one-capability round.
* Prospects created, assessments run, cases opened, documents uploaded and automatic messages: 0 on the walk's data (nothing made through the product); they are counted by `check_pf118_snapshot` on seeded cases.
* "Numbers as of" reads 7 Dec on the walk only because tonight's run used a clock set to tomorrow.

## Questions for the tech lead
1. QA-890: should Usage name each feature in words (for example "Staff invitations", "Cases opened", "Document uploads") on the page and in the CSV, as the Business rows already are? Recommendation: yes, a small screens item; it does not hold Works.

## Suggestions
* Usage feature names in words (QA-890). *Later* · *Capability*.
* A Last month column that is all 0 on a new platform looks the same as "no count". The page already says "No count for last month" when no night exists, which is right. *Later* · *Capability*.

Screens: the screenshots under `product/qa` are git-ignored (.gitignore line 80), so the screen evidence is the recorded GitHub walk, artifact `walk-j_118-ba0cc0e…` of run 47632319328 (video, traces, one shot per step). This run's own shots stayed in the cloud copy: Business at 1440 and 400 px, after a download, at 200 % zoom, Usage at 1024 px, the Admin refused, and the firms list with the Demo badge. Logs: the run-suites summaries above.
