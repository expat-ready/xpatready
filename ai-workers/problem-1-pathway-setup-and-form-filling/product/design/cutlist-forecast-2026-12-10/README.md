# Cut list and forecast: the 1,106 uncovered Must ids against the 15 Jan RC freeze

Row CUTLIST-MUST · cloud lane, 8 Dec 2026 (due 10 Dec 18:00 IST) · records and design only, no app code · live AI off, US$0.
Input: `../requirements-triage-2026-12-08/triage.csv`, bin = Must and built? = No (1,106 ids). The rulings that file applies are kept and never overridden: Program Charter V2, P-954, P-955, P-956/P-952, P-958, P-566, P-567, P-568, P-925. P-960, which came after the triage, is applied too (WhatsApp, the AG-11 engine and French all Later; partial credit notes Later).
Files: `rows.csv` (345 rows: row, module, ids, size, lane-days, proposal, reason, covered-by, journey), `check-rows.py` (every id in exactly one row), `measure-throughput.py` (the sample below).
No immigration fact is asserted here. Every proposal is a product judgement, and legal points carry "Unconfirmed: no counsel". **Nothing is cut without the founder's say (P-958).**

## 1. One page

**What the 1,106 turn out to be**

| Proposal | Rows | Ids | Lane-days (size model) |
|---|---|---|---|
| **Keep (R1), covered, cite only**: already built; a row or capability does it but does not cite the id | 122 | 466 | 0 |
| **Keep (R1), to build** | 107 | 333 | **131** (includes AG-17/CP-9 = 26 as given, and the AG7109-0 spike = 2; the AG-7-109 build is unsized) |
| **Later (R2)**: the proposed cut | 111 | 301 | 110.5 |
| **Won't** | 5 | 6 | (5.5 avoided) |
| **All** | **345** | **1,106** | |

* **42% of the "uncovered" ids are already built** (466 of 1,106). The triage said built? = No is a lower bound, and it is. These 466 ids need a `Source:` citation on the named row or capability, not new work. The Lead adds the citations with `tools/trace-requirements.py --cite`.
* **Real work left: 241.5 lane-days** if every remaining Must is built. The proposal keeps 131 of them and moves 110.5 to Release 2.

**Capacity, 10 Dec 00:00 → 15 Jan 00:00 IST (36 days).** The measured sample is in §2.

| Scenario | Lanes × days | Share spent on row work | Lane-days for rows |
|---|---|---|---|
| A. Last 7 days' pace (1–7 Dec) | 15.4 × 36 = 554 | 77% | **427** |
| B. Slower pace (1–4 Dec) | 13.7 × 36, at 1.55 instead of 1.87 PRs per lane-day = 409 | 77% | **315** |
| C. Pace A, with 21 Dec – 1 Jan (the Charter's holiday shading) taken out | 15.4 × 24 = 370 | 77% | **285** |

* A lane-day here is one in-flight branch-day, measured from first commit to merge. It includes time waiting for review and the merge queue, so it is not hands-on time. The sizes are calibrated on the same measure, so the two sides compare like for like.

Two ways to cost a row:
* **The size model** costs each row by its own size: S = 0.5, M = 1.5, L = 3 lane-days.
* **The Works model** is the upper bound. Every row to build costs what one R1 capability cost to reach Works last week: 2.84 lane-days.

**Lane-days needed, and the margin left in A / B / C**

| What is built | Size model needs | Margin A / B / C | Works model needs | Margin A / B / C |
|---|---|---|---|---|
| Keep only (proposed) | 131 | +296 / +184 / +154 | 317.7 (102 rows × 2.84 + 28 given) | +109 / −3 / −33 |
| Keep + Later (no cut) | 241.5 | +185.5 / +73.5 / +43.5 | 633 | −206 / −318 / −348 |

**The gap, in plain words**
* **On the size model, the Keep list fits before the freeze in every scenario.** At pace A it finishes about 21 Dec (size model) to about 5 Jan (Works model).
* **On the Works model, Keep is tight:** it fits at pace A and falls short at pace B (−3) and with the holiday out (−33).
* **Building all of it, with no cut, fits only in the size model.** The Works model is short by 206 to 348 lane-days.
* The margin must also pay for committed work outside this list, which this page does not size:
  * the AG-7-109 build (sized by the AG7109-0 spike report);
  * the CS-98 LMIA core;
  * R1.5's open rows;
  * the FORMS-80 phases;
  * the production go-live inputs (P-957);
  * I18N-1;
  * fixes found by qa.
* **So the proposal is: keep the 107 rows, move the 111 Later rows out of Release 1, and bring Later rows back in `rows.csv` order at each weekly re-forecast (P-958) if the margin holds.**

**The 9 golden journeys stay whole** (in English: P-960 drops the "and FR" of the Charter's appendix C to after launch). Every row tagged with a journey is Keep, except four that are Later because a path that already works serves that journey step:
* AG3-PROSPECTQ: journey 4 is served by R1.106 and R1.107.
* AG10-EVENTS: journey 5 is served by R1.76.
* AG15-PAYSIGN: journeys 4 and 6 are served by the single-use pay link, R1.61.
* SA8-ZOOM: journey 4 is served by the host's own meeting link, R1.112. This one is also deferred by P-916.

**Nothing in Charter V2's or P-954's named scope is cut.** After the review, these went back to Keep:
* CP1-MESSAGES: Charter CP-7 Messaging.
* AG17-OFFER: the Charter's LMIA offer-letter template.
* AG17-QNR: it feeds AG17-5.
* AG17-DECFIX (AG-17-88): it is in the open CS-98d brief.

**The triage's top 20 that are proposed Later, said openly:**
* **AG-3-42** (#14): row AG3-PROSPECTQ.
* **SA-4-2** (#1, the one-way price push to the billing provider): row SA4-PRICE-EDIT. Launch prices are set once by our set-up script, so sign-up, checkout and the subscription (R1.19, R1.90, R1.91) still work.
* **SA-8-49** (#7, unpacking and scanning ZIPs): row SA8-ZIP. P-607 refuses ZIP uploads in Release 1, and every single file is scanned (R1.66).
* AG-13-65 (#10) now has its own Keep row, AG13-DATEDTASK.

**The 10 biggest cuts, in size order, with the reason a paying firm would accept**

| # | Row | Lane-days | Reason |
|---|---|---|---|
| 1 | SA3-CATALOGUE + SA3-LADDER + SA3-PLAN-ADMIN (SA-3, 27 ids) | 6 | At launch, plans differ by limits, not by feature. Plans are seeded; a feature catalogue and a plan editor come when plans differ. |
| 2 | SA6-STARTER-DATA + SA6-STARTER-EDITOR + AG1-ROLEEDIT (12 ids) | 4.5 | Six fixed starter roles serve firms of 1-5 staff (P-572). Editing roles and custom roles follows. |
| 3 | CP1-REVIEW-SIGN (CP-1-117..122) | 3 | Client review-and-sign of filled forms is a new flow. Staff approval per form (R1.82) and signed scans already guard filing. Unconfirmed: no counsel. |
| 4 | I18N-FR + SA5-FRENCH (14 ids) | 3 | P-960: English-only screens and templates at launch, French first after launch; text is translation-ready now (I18N-1). |
| 5 | SA12-FLAGS + SA12-OVERRIDE (SA-12, 14 ids) | 3 | Entitlements (R1.20), capability switches (R1.121) and maintenance mode (R1.113) cover gating at launch. A general flag catalogue can wait. |
| 6 | CP1-MONEY-PAGE + CP1-DOCS-TAB (10 ids) | 3 | Invoices, receipts, statements and the document checklist already reach the client by email and the secure link. Portal pages that repeat them can follow. |
| 7 | AG4-PAIDBOOK (AG-4-44, -45, AG-6-34) | 1.5 | A paid consultation is invoiced after the meeting with the invoices already built. Pay-to-hold-the-slot follows. |
| 8 | AG3-PROSPECTQ (AG-3-42) | 1.5 | Staff fill the cited assessment with the person on the call (R1.106, R1.107). Sending the questionnaire for self-fill is a second way to do the same thing. **It is in the triage's top 20 (#14), so the founder may keep it.** |
| 9 | SA4-PRICE-EDIT (SA-4-2, -48, -71, -75) | 1.5 | Launch prices are set once by our set-up script. An in-console price editor that pushes to the billing provider follows. **Top 20 #1 (part).** |
| 10 | SA8-ZIP (SA-8-49) | 1.5 | ZIP uploads are refused in Release 1 (P-607), and each single file is scanned. Unpacking follows. **Top 20 #7.** |

Won't, separately: SA8-ESIGN-VENDOR (SA-8-21, 3 lane-days avoided). Signing runs through the contracted vendor behind our own door (P-561). Unconfirmed: no counsel.

**The Keep rows the founder should see, because they are the largest or the least obvious:**
* AG17-CP9-SHAPED (26, given).
* SA1B-MULTI-APP (L, RQ-01, P-956).
* AG7-FORMEDIT (AG-7-109: spike 2, build unsized).
* AG1-RECOVER (M): with two-step sign-in required (P-567), a firm must be able to recover a locked-out colleague. Today only our own console can.
* AG6-OPENBAL and AG7-IMPORTCASE + AG18-CASE…: opening balances and importing open cases, for journey 3. On main today, import covers people only.
* AG1-LEAVER: handing work over when staff leave, for journey 9.
* CP1-LINK-SAFE: links last 30 days and stop at case close. On main they last 14 days.

## 2. Throughput: the sample, measured and never guessed (P-500)
Command: `python3 -I design/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-01 --to 2026-12-08` on origin/main 20bffd06c.
* **Sample:**
  * App-code PRs merged to main from 1 Dec 00:00 to 8 Dec 00:00 IST (7 days).
  * App code means the merge changed `prototype/studio/{api/src,web/src,engine,prisma,contracts,samples,packages}`, the same paths as `tools/app-code-prs.sh`. It is read from main's first-parent merges in git, not from all merges.
  * **202 of 581 merged PRs** were app code: **28.9 a day**. By day: 20, 13, 30, 22, 30, 46, 41.
* **Lanes:**
  * Counted as in-flight app-code branches, by Little's law: each PR's time from first commit to merge, inside the window, divided by the window.
  * Average **15.4 lanes**, which gives **1.87 app-code PRs per lane-day**.
  * 193 branches made the 202 PRs, so about one PR per session.
* **qa Works**, on the R1 rows of `qa/CAPABILITIES.md`:
  * 68 of 110 at 26cdc1f31 (1 Dec) and 106 of 110 at 8b73ef8e3 (8 Dec): **+38 in the week, 5.4 a day**.
  * That is **5.3 app-code PRs per Works**, or **2.84 lane-days per Works**.
  * This is where the Works model and the L size (3 lane-days ≈ one proven capability) come from.
* **Share spent on row work:**
  * 155 of the 202 PR titles are row work (77%), as printed by the script.
  * 33 are defect or qa fixes, by `QA-n`, "fix" or "flaky" in the title.
  * 14 are titled records or qa but touched app paths.
* **Slower sample, for scenario B:** 1–4 Dec gave 85 app-code PRs (21.2 a day), 13.7 lanes and 1.55 PRs per lane-day.
* **`tools/flow-measure.py`:**
  * The full run over the same window stopped at its own 900 s limit (exit 124) while reading every CI run's jobs, so its numbers are not used here.
  * The `--lead` run (same window) also stopped at its 600 s limit (exit 143).
  * Neither changes the app-code PR count above, which P-500 names as the sample.
* **Limits of the sample:**
  * The pace rose sharply on 6–7 Dec, so scenario B is the guard against it falling back.
  * Account usage limits (A600 switches at about 95% a week) and the holiday can cut lanes. Scenario C shows the holiday case.
  * The 77% share assumes qa keeps finding defects at last week's rate.

## 3. How rows were made
* **Grouping:**
  * The 1,106 ids were split by module into 5 parts and grouped by feature into rows of PR size, at most about 15 ids each.
  * Each part was grouped by an Opus 5.5 medium sub-agent against one written rubric: these rulings, the 9 golden journeys, the S/M/L scale, the R1 capability list and the cite-only test.
  * This session merged the parts, applied the overrides below and ran the check.
* **Cite only:** a row is cite only when an R1 capability at Works, a C-row, or a finished BACKLOG row does the requirement's behaviour. The covering row is named in `covered-by`.
  * The calls rest on each capability's words and on the code. They were not re-walked in the app.
  * The weakest calls are AG-7-101, AG-7-125, AG-5-23/24, AG-1-28, AG-4-31, AG-2-48a, SA-1-53, SA-1B-53, SA-6-22/26/57, CP-1-40 and CP-1-62.
  * qa can sample-check them before the citations go in.
* **"in <row>":** the id's work is owed by an open row: RQ-01..08, CS-98a-e/s2/s3a, PF-19ms/mx, CP9-1, TRK-8D-31. It is counted here once, at this row's size, so **the Lead must not count those open rows again** on top of this list.
* **Size G (given):**
  * AG-17/CP-9 is one row, AG17-CP9-SHAPED, at 26 lane-days. AG15-PORTALSW and CP1-EMPLOYER are inside the 26, at 0.
  * AG-7-109 is AG7-FORMEDIT, at the spike's 2 lane-days; the BACKLOG row AG7109-0 sizes the build from its report. SA1B-AG7109 is inside it, at 0.
* **Overrides by this session, against a sub-agent's proposal:**
  * AG7-IMPORTCASE moved to Keep (M). Journey 3 says "import clients and open cases", and the triage's top 20 #13 agrees.
  * SA8-ZOOM and SA5-NOTICE moved to Later. Both were already deferred by P-916 (R1.112-later, R1.120-later).
  * AG15-PORTALSW moved into the given 26.
* **Changes after the Opus review of 0ac2f8e0:**
  * CP1-MESSAGES, AG17-OFFER and AG17-QNR moved back to Keep, because they are in Charter V2 or P-954 scope.
  * AG-17-88 split out to AG17-DECFIX (Keep, in CS-98d).
  * AG-13-65 split out to AG13-DATEDTASK (Keep, top 20 #10).
  * SA-6-30 moved to SA6-STARTER-DATA (Later).
  * Citations corrected: AG1-OWNLIC to PF-28; AG1-STAFFEDIT and SA8-SIGNIN no longer lean on R1.5, which is Partial.
* **Check** (`check-rows.py`): 1,106 ids, each in exactly one of 345 rows. None is missing, none is extra, and no row code repeats. Its output is in the PR body.

## 4. Questions for the founder (through the Lead, one at a time)
1. **The cut:** accept Later (R2) for the 111 rows (110.5 lane-days), with Later rows coming back in order if the weekly re-forecast shows room? Or keep any of the ten above, AG3-PROSPECTQ in particular?
2. **SA-8-21 (Won't):** the team's requirement asks for in-house signing with no third party; we sign through a vendor (P-561). Is Won't confirmed? Unconfirmed: no counsel.
3. **SA-8-68 Google verification:** it is due about 20 Dec (P-959 (c)). The CASA assessment may cost money, which is the founder's call.
