> **Document control** · Version **1.21** · **2026-12-15** · Status: **AG17-D95 applied (the product owner, 13 Dec: "A: Steps + proof, no count"; 15 Dec: "Yes, all"): the Release 2 corporate dashboard shows "ads ending", from the dates staff typed, in place of "advertising periods ending"; targeted edit only**; previously (v1.20): **AG14-D5 and SA1B-D223 applied (the product owner, 13 Dec): deficiency counts "Filings submitted with Submit anyway" and time to fix runs from a red line appearing to its clearing; the firm's own cohort is "Time to submit / time to decision", never IRCC's processing time; targeted edit only**; previously (v1.19): **Applied from BUILD-VS-ADOPT v0.4 and FIELD-STANDARD v0.4 (the product owner's rulings of 2026-12-05); targeted edit only: a Restricted custom field is never put in a scheduled-report email (AG-14 "No masking" rule)**; previously (v1.18): **Batch 7 (30 Nov): AG02-D86 applied (temperature, Hot · Warm · Cold on every lead and prospect, is a filter and a grouping in the Sales section)**; previously (batch 5, 30 Nov): ** the All workspace is for Owner and Admin only (AG17-D88); Individual and Corporate are called workspaces, not views (AG17-D86)**; previously (v1.18, earlier today): **Sales reports in two places, one report (AG02-D35; the product owner, 30 Nov, second batch)**; previously (v1.17): **Held-items rulings applied (SA1B-D149 – SA1B-D175; the product owner, 22–23 Nov) and fix-ready items (25 Nov)**; previously (v1.16): **AG-09 decision applied as a knock-on (AG-9-75 rule 6; the product owner, 17–18 Nov): the reporting consumer reads `document.status.changed` and `document.received`**; previously (v1.15): **Pending rulings applied (the product owner, 14 Nov): role dashboards, workload targets and report recipients by role go to Release 2; "on time" and "deficiency" are measured against existing dates and the word "SLA" is dropped; the report key decides who sees firm-wide figures**; previously (v1.14): **Money-slice decisions applied (the product owner, 25 Oct): money dashboards, overdue ageing and a new Tax collected report live here; "Trust received" is shown apart from "Fees collected"; reports group by Service, firm-service cases included**; previously (v1.13): **AG-04 review decisions applied (the product owner, 21 Oct); AG04-D20 / R18 applied 22 Oct — no currency conversion, money shown per currency**; previously (v1.12): **AG-02 review decisions applied (the product owner, 20 Oct) — sales numbers defined once in AG-2-87; revenue per source and per person through the client's original prospect; how clients were won (`wonVia`); forecast, quota and leaderboard Release 2; no first-response breach rate; lead and prospect list export and saved list views on every plan.** Earlier: **SA-03 v2.16 applied — Reports is a left-menu module; standard reports in every plan, Advanced reports a sellable extra (SA3-X9);** SA-06 v3.0 closing decisions applied: plain `agent/report:view` retired, access to reports is `report:view.own` and/or `report:view.all`; SA-06 v3.0 review decision applied (SA6-D1): report defaults — own for all six starter roles, firm-wide for Owner, Admin and Case Manager, firm-wide financial for Billing / Finance; Updated — SA-06 v3.0 permission renames applied; report data follows the viewer's client / case / prospect visibility (SA6-D10, SA6-D1, SA6-D6); masking and reveal removed (AG7-D10, replaces AG7-D7): personal data is never masked in reports, scheduled reports or exports; `agent/report:reveal-pii` and `agent/pii:export-unmasked` withdrawn**\
> Part of: *Agent (RCIC/Lawyer) Console — Functional Requirements* · Split from `FINAL-Agent-FR.md` lines 9052–9647 on 2026-09-16 · Previous version: `_archive/AG-14-reporting-and-analytics_v1.20_2026-12-13.md` (v1.19 is `_archive/AG-14-reporting-and-analytics_v1.19_2026-12-05.md`; v1.18 is `_archive/AG-14-reporting-and-analytics_v1.18_2026-11-30.md`; v1.17 is `_archive/AG-14-reporting-and-analytics_v1.17_2026-11-25.md`; v1.16 is `_archive/AG-14-reporting-and-analytics_v1.16_2026-11-18.md`; v1.15 is `_archive/AG-14-reporting-and-analytics_v1.15_2026-11-16.md`; v1.14 is `_archive/AG-14-reporting-and-analytics_v1.14_2026-10-25.md`)\
>
> | Version | Date | Change | Decisions |
> |---|---|---|---|
> | 1.21 | 2026-12-15 | **Corrections from the list of small points (the product owner, 15 Dec: "Yes, all"); edited in place; no new rule.** BR-15: the count "Filings submitted with Submit anyway" takes in LMIA files too, as AG14-D5 ruled on 13 Dec; it counts filings, has no table by person, and is not on the Release 2 corporate dashboard. Two signal names are the program's: `prospect.stage.changed` and `prospect.convert.undone` (§11 data flow; the AG02-D2(2) row). *After a check by independent readers the same day:* AG-14-12 points to AG-07's one list of red lines instead of keeping a shorter one of its own. | AG14-D5 |
> | 1.21 | 2026-12-15 | **The owner's answers of 13 December recorded as rulings (the product owner, 15 Dec: "Yes, all"); v1.20 moved to `_archive/`.** AG17-D95: AG-14-34 tile "advertising periods ending" becomes "ads ending this week"; one row in "Applied from AG-17". | AG17-D95 |
> | 1.20 | 2026-12-13 | **13 Dec: sweep against the 13 Dec rulings (AG14-D5, SA1B-D223); v1.19 moved to `_archive/`.** §3.2 and AG-14-12: the share of filings submitted with a CRITICAL warning passed becomes "Filings submitted with Submit anyway" (count and share, with click-through; Reports screen only); time to fix runs from a red line appearing to its clearing. The processing-time cohort is labelled "Time to submit / time to decision": the firm's own timing, never IRCC's (§3.2, AG-14-12, §12). AG14-D3 row marked as replaced in part; AG14-D5 and SA1B-D223 rows added. | AG14-D5, SA1B-D223 |
> | 1.19 | 2026-12-05 | **Applied from BUILD-VS-ADOPT v0.4 and FIELD-STANDARD v0.4 (the product owner's rulings of 2026-12-05); targeted edit only; v1.18 moved to `_archive/`.** The "No masking" rule now says a Restricted custom field is never put in a scheduled-report email, shows normally on screen, and that custom fields are not report filters (C4, C7, A3). **Added / changed / withdrawn requirement IDs:** none. | FS-C4 · FS-C7 · BVA-A3 |
> | 1.18 | 2026-11-30 | **Sales reports in two places, one report (AG02-D35; the product owner, 30 Nov, second batch); v1.17 moved to `_archive/`.** (1) §3.1: the Sales report is one report with one definition (AG-2-87). It is shown in Sales › Sales reports (AG-02's Sales module, AG02-D33) and as the "Sales" section of the firm-wide Reports item; both open the same report with the same filters and saved views, so the numbers always match (AG-2-87 rule 16). The Dashboard keeps a small sales summary. (2) §3.12: a pointer line says the same. (3) The open question "Sales numbers: Dashboard or a new Reports item?" is closed. Row AG02-D35 added to "Decisions that change this epic". **Batch 5 (30 Nov; applied in place, same version):** AG17-D88 (the product owner, 30 Nov): the All view on dashboards and reports is for Owner and Admin only (§3.6, AG-14-32 and its test, the AG17-D6 row). Row AG17-D88 added. **AG17-D86 wording (30 Nov):** wherever the present-tense rules called Individual / Corporate / All "views" (§3.6, §3.7, AG-14-32, BR-16, US-11, edge cases, §12, §14), they now say "workspaces"; each carries a marker; "saved views" and `view.own` / `view.all` are unchanged. **Added / changed / withdrawn requirement IDs:** none added; AG-14-32 changed (wording); AG-14-5 – AG-14-7 and AG-14-35 are unchanged. **Batch 7 (30 Nov; applied in place, same version):** AG02-D86 (the product owner, 30 Nov): temperature (Hot, Warm, Cold or not set) on every lead and prospect is a filter and a grouping in the Sales section (new bullet in §3.1; AG-2-87 rules 2 and 19 hold the definition). Row AG02-D86 added. **Drift fixes (30 Nov):** the AG02-D95 pointer in §3.1 names AG02-D58 (replaced), and one row is added; wording only. **Added / changed / withdrawn requirement IDs:** none; AG-14-5 – AG-14-7 and AG-14-35 are unchanged. | AG02-D35 · AG17-D88 · AG17-D86 · AG02-D86 · AG02-D58 |
> | 1.17 | 2026-11-25 | **Held-items rulings applied (SA1B-D149 – SA1B-D175; the product owner, 22–23 Nov) and fix-ready items (25 Nov); one edit.** (1) **SA1B-D159:** case reports gain the close outcome "Representation ended" (AG-14-9). (2) **SA1B-D172:** the same close list also shows "Opened by mistake" (AG-14-9). (3) **KO list (26 Oct):** "stage" in the case-load cut means the delivery stage, not a route stage (SA1B-D63; AG-14-9, §3.2). (4) **SA1B-D158:** nothing changes; AG-14 lists no review fields, and "self-reviewed" is read on the review record in AG-07. Rows added to "Decisions that change this epic". Requirement IDs: none added or removed. | SA1B-D159, SA1B-D172, SA1B-D158 |
> | 1.16 | 2026-11-18 | **AG-09 knock-on applied (the product owner, 17–18 Nov); one edit.** The cache-invalidation contract (§11) also lists the document events the reporting consumer reads, `document.status.changed` and `document.received` (AG-9-75 rules 4 and 6). A row is added to "Decisions that change this epic". Requirement IDs: none added or removed. | AG-9-75 |
> | 1.15 | 2026-11-16 | **Pending rulings applied (the product owner, 14 Nov).** (1) **AG14-D1:** R19's parked report items go to Release 2 — role dashboards (AG-14-18), workload targets and flags (AG-14-16), report recipients by role (AG-14-24); "overdue by person" stays Release 1 (AG-13-68). (2) **AG14-D2:** the report key decides who sees firm-wide figures; AG02-P99 closed (AG-14-19, §3.1, §13). (3) **AG14-D3:** on-time and deficiency are measured against existing dates; the word "SLA" is dropped (AG-14-11, AG-14-12, AG-14-17, §3.2, §3.5); AG-14-10 unchanged. Requirement IDs: none added or removed. In place, later 16 Nov: decision citations audit — 11 rows added (4 A for BUILD-4, BUILD-20, BUILD-21, BUILD-24 plus 2 A for MS-D1, MS-D8; 3 B; 2 D for AG02-D8, MS-D19); 3 changes applied: BUILD-12 ("On hold" in the drill-through case list, §3.2 Key screens), BUILD-7 and SA1B-D124 (AG-14-9); MS-D7 and MS-D14 left unchanged and reported for a ruling. In place, later 16 Nov: AG14-D4 applied (MS-D7, MS-D14 in the money figures and overdue ageing; §3.3); decisions-table rows. | AG14-D1 · AG14-D2 · AG14-D3 · BUILD-4 · BUILD-7 · BUILD-12 · BUILD-20 · BUILD-21 · BUILD-24 · MS-D1 · MS-D8 · AG02-D8 · MS-D19 · SA1B-D124 |
> | 1.14 | 2026-10-25 (final check) | **25 Oct (final check): verification fixes.** Decision-table row MS-D23 added; AG-14-36 points to AG-06 for "In transit" and "Cleared", which are not part of fees (MS-D23(2)(3)). | MS-D23 |
> | 1.14 | 2026-10-25 (later: MS-D24 and writer follow-ups) | **MS-D24 and writer follow-ups applied (the product owner, 25 Oct), in place.** (1) **Q8 closed (triage item 5):** refunds and credit notes reduce the figures they reverse (AG-14-36). (2) **Q9 closed:** a disputed invoice stays in the ageing, marked "Disputed" (AG-14-14); an invoice line with no Service is counted in the group "No service" (AG-14-38). §13 Q8 and Q9 removed. (3) **Q10 stays open (external):** which date puts an invoice in the Tax collected report, and whether credit notes are deducted, is the firm's accountant's call. (4) Stale references: AG-02 v2.5 (header), AG-04 v2.1 (§3.1 and AG-14-35). | MS-D24 |
> | 1.14 | 2026-10-25 | **Money-slice decisions applied (the product owner, 25 Oct; MS-D11, MS-D15, MS-D16, MS-D20, MS-D21).** (1) **§3.3 Financial analytics reshaped around the money model:** **Fees billed**, **Fees collected** and **Trust received** are separate figures; fees count when billed from trust or paid, trust money received never counts as fees (MS-D20(15); new AG-14-36). **Overdue ageing** is named and has its single home here, with AG-06 keeping the collections list and statements (MS-D21(9); AG-14-14 changed). **Written off** is a figure (MS-D11(4)). (2) **New Tax collected report** (MS-D21(9); new AG-14-37). (3) **Group by Service**, firm-service cases included (MS-D16(6); AG-14-9, AG-14-13 changed; new AG-14-38). (4) **Paid-consult revenue counts at Attended**, not at booking (MS-D15; AG-14-35 changed). (5) **Per-currency totals** apply to every new figure (R18 / X-6; AG-14-15, AG-14-27 unchanged). (6) **Exports pointer:** the per-period CSVs of invoices, payments, refunds, credit notes, write-offs and the trust ledger are AG-06's (MS-D21(15); new AG-14-39). (7) New US-14, §13 Q8 – Q10. "AR aging" is renamed "overdue ageing" throughout. Requirement IDs added: AG-14-36 – AG-14-39; none withdrawn. | MS-D11 · MS-D15 · MS-D16 · MS-D20 · MS-D21 |
> | 1.13 (22 Oct, X-6) | 2026-10-22 | **X-6 applied (the product owner, 22 Oct): at most two totals (CAD, USD).** The per-currency rule states "at most two totals" and cites X-6: §3.3 Multi-currency bullet, AG-14-27, BR-4. `Currency` is `CAD or USD` (BR-4, §7 config line, §12, §13 Q-list line). US-1 and US-4 examples use CAD and USD; the three-currency US-4 test is replaced by a two-currency test. Requirement IDs: none added or removed. | X-6 |
> | 1.13 (22 Oct) | 2026-10-22 | **AG04-D20: R18 applied — reporting currency and exchange-rate conversion removed; every money total is per currency.** `reportingCurrency`, `FxRateSnapshot`, FX-normalising, "rate unavailable", the conversion-basis note and the FX source question are gone. Changed: §1, §3.0, §3.1 (Not in Release 1 line), §3.3, §3.6, §3.7, §3.9, §3.10, §3.11 (heading too), AG-14-4, AG-14-15, AG-14-24 to AG-14-27 (AG-14-27 rewritten as the per-currency rule), BR-4, §7 data model (`FxRateSnapshot` removed; `reportingCurrency` removed from `ExportJob` and firm config; `moneyTreatment` is NONE / PER_CURRENCY), US-1, US-4 (rate-unavailable test rewritten to a per-currency test), US-6, US-7, §9 edge cases, §11, §12, §13 item 4, both Visual Overview diagrams. Requirement IDs: none added or removed. | AG04-D20, R18 |
> | 1.13 | 2026-10-21 | **AG-04 review decisions applied (the product owner, 21 Oct); minimal.** AG04-S2, AG04-D3, AG04-D8: new "Consultations" bullet in the §3.1 Sales section and its tiles in Key screens; new **AG-14-35** — consult volume, show-rate, no-show rate (host-recorded attendance only) and paid-consult revenue per currency, never added; defined in AG-04; counts follow AG-14's dashboard keys, revenue `agent/report:view-financial`. No new dashboard, no new key. Row added to "Decisions that change this epic". Next free ID: AG-14-36. | AG04-S2, AG04-D3, AG04-D8 |
> | 1.12 | 2026-10-21 | **AG-02 review decisions applied (the product owner, 20 Oct).** Minimal and precise, because this file is already with the developers. (1) **AG02-D10(7):** every sales number is defined once in AG-2-87; §3.1 and AG-14-5 to AG-14-7 point there. (2) **AG02-D2(2):** new "How clients were won" figures (`wonVia`, converted before signing, days to sign) in §3.1, AG-14-5, BR-13, new US-13; `prospect.converted` replaced by `prospect.won`, `client.created`, `prospect.convert-undone` and the lead events in the §3.1 data flow and the cache contract. (3) **AG02-D10(7), AG02-D14(11):** revenue per source and per person through `ClientFile.originProspectId` (§3.1, AG-14-6, BR-7, US-10, §12); revenue per ad campaign Release 2. (4) **AG02-D14(9), R19:** weighted forecast, quota and leaderboard out of Release 1 (AG-14-8 now a Release 2 pointer; §2, §3.1, §3.4, AG-14-7, AG-14-31, US-2, edge case, §11, §12, Q5); sales figures never converted, one total per currency (§3.1, BR-4). (5) **AG02-D7(2):** no sales first-response breach rate (§3.5). (6) **AG02-D0(S1):** a lead has no type; lead figures show in every view; segmenter value "none" (AG-14-32, AG-14-33). (7) **AG02-D15(3):** lead and prospect list export and saved list views on every plan (§3.12, Q5). New "Decisions that change this epic" table. AG02-P32, P33, P97 and P98 closed; AG02-P34 (export retention) and AG02-P99 (key family for the Sales section) stay open. **Requirement IDs:** none added or removed; AG-14-8 becomes a Release 2 pointer; US-13 added. | AG02-D0, AG02-D2, AG02-D7, AG02-D10, AG02-D14, AG02-D15, R19 |
> | 1.11 | 2026-10-10 | Applied from SA-03 v2.16 (SA3-X9; the product owner, 10 Oct): **Reports is a left-menu module** of the firm app (feature `research/reports`, every plan, intended). **Advanced reports** is a sellable extra covering **saved views (§3.7), scheduled reports (§3.9) and export (§3.10)**; everything else in this module is standard. New §3.12; §13 Q5 partly closed — forecasting and multi-currency reporting are standard (decided the same day); compliance-report export has no exception (revisit if the immigration expert confirms a regulatory need). Q5 closed. No requirement IDs changed. *18 Oct (later): AG07-D26 applied — case colours on lists and boards read `Case.targetFilingDate` (AG-7-91, AG-7-36); one sentence added to the delivery dashboard's key screens; no metric, requirement ID or permission changed.* | SA3-D19, SA3-D10, AG07-D26 |
> | 1.10 | 2026-10-07 | SA-06 v3.0 closing decisions (the product owner, 7 Oct; owned by SA-06 v3.0). **Plain `agent/report:view` is retired.** Access to reports means holding `agent/report:view.own` and/or `agent/report:view.all`. The earlier merge of `agent/dashboard:list` into `agent/report:view` now points to `agent/report:view.own` (the firm-summary endpoint is gated by the same two keys). Changed: honesty note, §10 key rows, the two code-mapping bullets in §11/§12 that named `agent/report:view`. Requirement IDs unchanged. | SA6-D10 |
> | 1.9 | 2026-10-07 | SA-06 v3.0 review decision SA6-D1 (the product owner, 7 Oct; owned by SA-06 v3.0): "see all" is about opening records, not firm-wide reporting. Report defaults are now `agent/report:view.own` on all six starter roles, `agent/report:view.all` on Owner, Admin and Case Manager only, and firm-wide financial reports for Billing / Finance through `agent/report:view-financial`; firms may widen. Changed: §2 design implication and Billing / Finance persona, §3.6 "Whose records count", AG-14-19, BR-2, §10 key rows, §13 item 2. No open item about Case Officer report scope existed in this document. Requirement IDs unchanged. | SA6-D1 |
> | 1.8 | 2026-10-07 | Permission renames and visibility rule from SA-06 v3.0 (the product owner, 7 Oct). `agent/dashboard:list` becomes `agent/report:view` and the borrowed `agent/prospect:list` becomes `agent/prospect:view.own` (Appendix B); the withdrawn `agent/report:reveal-pii` and `agent/pii:export-unmasked` rows stay as withdrawn. **Report visibility:** every figure, list and drill-through is computed only over records the viewer may see under the client, case, prospect and task visibility keys (`view.own` / `view.all`, seeded `view.all` on all six starter roles — SA6-D1; attached records follow their client or case — SA6-D6); `agent/report:view.own` / `view.all` can only narrow that, never widen it. Role names follow the six starter roles (Manager → Case Manager, Accounts / Billing → Billing / Finance, Officer → Case Officer). Changed: §2 personas, §3.6 text, AG-14-18, AG-14-19, BR-2, US-3/US-4, §10, §12. Requirement IDs unchanged. | SA6-D10, SA6-D1, SA6-D6, SA6-D5 |
> | 1.7 | 2026-10-05 | Knock-on from AG7-D7 (the product owner, 5 Oct, owned by AG-07 v2.3). Restricted fields (passport, financial and others) are **masked** in reports, dashboards' lists, scheduled reports, exports, search, notifications/emails and logs; they show in full only on the record's own screens (AG-07), not here. An **unmasked export** needs the platform-wide `agent/pii:export-unmasked` (owned by SA-06's catalogue) and is audited; "PII reveal in export" becomes **"unmasked export"**. Scheduled reports stay masked. Changed: §3.9 audited-egress bullet, AG-14-24, §3.10 masked-by-default bullet, key screens and data flow, AG-14-26, AG-14-29, BR-9, `ExportJob.masked`, §7 cross-cutting line, US-7, §9 huge-export edge case, `agent/report:export` row, `agent/report:reveal-pii` **withdrawn** (row kept), §10 enforcement, §11 PII and audit bullets, §12 permission and export lines. Added: row `agent/pii:export-unmasked`. Same day (AG7-D10, the product owner, 5 Oct; replaces AG7-D7): masking and reveal removed. Personal data is never masked in reports, dashboards, scheduled reports or exports; anyone allowed to see a report sees it in full. `agent/report:reveal-pii` and `agent/pii:export-unmasked` are marked **withdrawn — AG7-D10** (rows kept). Exports and scheduled reports are governed only by `agent/report:export` / `agent/report:schedule`, and every export is audited (actor, scope, filter, row count, time). The `ExportJob.masked` field is removed. Changed: §3.9 audited-egress bullet, AG-14-24, §3.10 heading, bullets, key screens and data flow, AG-14-26, AG-14-29, BR-9, `ExportJob`, §7 cross-cutting line, US-7, §9 huge-export edge case, §10 permission rows and enforcement, §11 PII and audit bullets, §12 permission and export lines. Kept: personal data never in system logs or traces; passport and financial numbers never in email content. | AG7-D7, AG7-D10 |
> | 1.6 | 2026-10-03 | Consistency review fixes (3 Oct): source references corrected from AG-12 (Templates) to AG-13 (audit, reminders) and AG-11 (Minder deadlines); at-risk deadline lists and tiles (§3.5 text, key screens, AG-14-17, US, compliance bullet) now show at-risk items only where the firm has switched at-risk marks on (AG-16-32; AG17-D70); the drill-through for an at-risk deadline now points to the case in AG-7 (was AG-12); change-log row 1.4 repaired (it had lost its table marker); named-deferrals heading moved to Release terms (AG17-D60). | AG17-D60, AG17-D70 |
> | 1.5 | 2026-10-02 | Applied from AG-17: dashboards follow the Individual / Corporate **view**, plus an **All** view for owners and managers (§3.6, AG-14-32); a **client-type segmenter** (§3.7, AG-14-20 changed, AG-14-33); the corporate dashboard is **Release 2** — its tiles are listed as Release 2 `MetricDefinition`s (AG-14-34); no waived-warning, refusal or staff-monitoring metrics (BR-15). §3.6/§3.7 text, US-11/US-12, edge cases, §12 and §13 updated; "Applied from AG-17" table added. | AG17-D6, AG17-D23a, AG17-D38, AG17-D51, AG17-D61 |
> | 1.4 | 2026-10-01 | Label tidy: the staff-leaving section heading now cites AG-01 v1.4 (was v1.2). Requirements unchanged. | — |
> | 1.3 | 2026-10-01 | Knock-on from AG-01 v1.3 (decisions revised by the product owner, 1 Oct): reports show deleted staff as "(Deleted) Name" for periods in which they had activity, totals still adding up (§3.1, AG-14-7, AG-14-31, BR-14, edge case; applied-table rows D1 and D11). | AG1-D1, AG1-D13 |
> | 1.2 | 2026-10-01 | Knock-on from AG-01 v1.2 (staff leaving): AG-14-7 and AG-14-16 changed; AG-14-31 and BR-14 added; two edge cases added | AG1-D1, AG1-D11 |
> | 1.1 | 2026-08-28 | Baseline — complete document v1.1 | — |

## Decisions that change this epic (AG-02 review, 20 Oct; AG-04 review, 21 Oct; AG04-D20, 22 Oct; money slice, 25 Oct) *(new 21 Oct)*

Full text: `TEMPLATE-MAP-working_2026-10-10.md`, "AG-02 review — decisions" and the AG-04 decisions (AG04-D20 is the last line). Sales metric definitions: AG-2-87 in `AG-02-prospect-lead-sales-crm_v2.5_2026-10-25.md`.

| Decision | What was decided (one line) | What it changes in this epic | Where (requirement / card / section) |
|---|---|---|---|
| **FS-C4 / C7 / A3** *(the product owner, 5 Dec; home AG-16 custom fields)* | A Restricted custom field is never put in a scheduled-report email; on screen it shows normally (no masking, AG7-D10 stands); custom fields are not report filters | One sentence added to the "No masking" rule of §11 | §11 (No masking) |
| **AG02-D10(7)** | The sales dashboard lives in AG-14; AG-2-87 is the one home of the sales metric definitions | §3.1 and AG-14-5 to AG-14-7 show AG-2-87's numbers and point there instead of defining them | §3.1, AG-14-5, AG-14-6, AG-14-7, §12 (was AG02-P33, AG02-P98) |
| **AG02-D35** *(the product owner, 30 Nov, second batch; home AG-14 with AG-02)* | Sales reports in two places, one report: Sales › Sales reports and the "Sales" section of the firm-wide Reports item open the same report; one definition, one build; the Dashboard keeps a small sales summary | §3.1 and §3.12 say so; the open question "Sales numbers: Dashboard or a new Reports item?" is closed. No requirement text changes | §3.1, §3.12 |
| **AG02-D86** *(the product owner, 30 Nov, batch 7; "Temperature: Hot · Warm · Cold on every lead and prospect"; home AG-02, AG-2-100; epics affected AG-14, AG-10)* | A fixed field `temperature` (Hot, Warm, Cold or not set) on every lead and prospect, set by staff and only suggested by the system; no score. It is a filter on Leads, Pipeline and Message many and a dimension in Sales reports | One bullet in the §3.1 Sales section. AG-2-87 holds the definition. No requirement text changes | §3.1 |
| **AG02-D58** *(the product owner, 30 Nov, batch 5; home AG-02 AG-2-18; REPLACED by AG02-D95)* | A summary line above the Pipeline board: open count, total per currency (never added across currencies) and "n going cold". Replaced by AG02-D95: no longer shown by default; the numbers sit behind an "Insights" button. | Pointer only: AG-14 defines no number of its own; the Insights panel links to Sales › Reports. No report changes. | §3.1 (the AG02-D95 pointer) |
| **AG02-D2(2)** | WON = became a client; `wonVia` and the signed date stored separately; `prospect.converted` retired | New "How clients were won" figures (count by `wonVia`, converted before signing, days to sign); event inputs are the lead events, `prospect.created` (Engage), `prospect.won`, `client.created`, `prospect.convert.undone`, `prospect.type.changed`; a WON cleared by Undo is not counted | §3.1, AG-14-5, BR-13, US-13 (new), §11 cache contract (was AG02-P32) |
| **AG02-D14(11)** | Revenue per source and per person is found through the client's original prospect; no AG-06 event change | Attribution rule is `ClientFile.originProspectId`, not "prospect or its converted case"; revenue per ad campaign Release 2 | §3.1, AG-14-6, BR-7, US-10, §12 (was AG02-P33) |
| **AG02-D14(9)**, R19 | Forecast panel and leaderboard dropped; forecast, quota, leaderboard, reporting currency for sales are not Release 1 (AG-2-87 rule 15) | AG-14-8 becomes a Release 2 pointer; per-person table never ranked replaces the leaderboard; sales figures shown per currency, never converted | §2, §3.1, §3.4, AG-14-7, AG-14-8, AG-14-31, BR-4, US-2, §9, §11, §12, Q5 (was AG02-P97) |
| **AG02-D7(2)** | No lead response clock or target | No sales first-response breach rate; time to first reply shown without a target | §3.5, §3.1 (was AG02-P97) |
| **AG02-D0(S1)** | A lead has no Individual / Corporate type | Lead figures show in every workspace; a lead's rollup carries client type "none" | AG-14-32, AG-14-33 (was AG02-P98) |
| **AG02-D15(3)** | Lead and prospect list export and saved list views are on every plan, not part of Advanced reports | Advanced reports covers the Reports module only | §3.12, §13 Q5 |
| **AG04-D20**, R18 *(new 22 Oct)* | AG-14 follows R18: no reporting currency, no exchange rates, no conversion; every money figure is one total per currency (the product owner, 22 Oct) | `reportingCurrency`, `FxRateSnapshot`, FX-normalising, "rate unavailable" and the conversion-basis note are removed; rollups, caches, scheduled reports and exports carry money per currency; drill-down shows each item in its own currency; charts show one series per currency or a currency picker defaulting to the firm's default currency (AG01-9); the sales sections already worked this way | Visual Overview A and B, §1, §3.0, §3.1 (Not in Release 1 line), §3.3, §3.6, §3.7, §3.9, §3.10, §3.11, AG-14-4, AG-14-15, AG-14-24 to AG-14-27, BR-4, §7 (`MetricDefinition`, `RollupAggregate`, `ExportJob`, firm config; `FxRateSnapshot` removed), US-1, US-4, US-6, US-7, §9 edge cases, §11, §12, §13 item 4 |
| **X-6** *(new 22 Oct)* | Release 1 has two currencies, CAD and USD; one per prospect or case; reports show at most two totals, never added or converted (the product owner, 22 Oct) | The per-currency rule (AG-14-27, BR-4, §3.3) states "at most two totals"; `Currency` is `CAD` or `USD`; the three-currency US-4 test becomes a CAD and USD test | §3.3, AG-14-27, BR-4, §7, US-1, US-4 |
| **AG04-S2** (with AG04-D3, AG04-D8) | No AG-04 dashboard: consult volume, show-rate, no-show rate and paid-consult revenue per currency are defined in AG-04 and shown in AG-14's Sales section; show-rate counts only host-recorded attendance; counts follow AG-14's dashboard keys, revenue `agent/report:view-financial` (the product owner, 21 Oct) | New "Consultations" figures and tiles in the Sales section; new AG-14-35; no new dashboard and no new key | §3.1 (bullet, key screens) · AG-14-35 |
| **MS-D21(9)** *(25 Oct)* | Money dashboards, overdue ageing and a new tax-collected report live in AG-14; AG-06 keeps the collections list and statements | §3.3 is the one home of overdue ageing and the Tax collected report; AG-06 holds no ageing report | §3.3 · AG-14-14 · AG-14-37 · US-14 |
| **MS-D24** *(25 Oct; items settled under MS-D11, MS-D12(5), MS-D16(6))* | Refunds and credit notes reduce the figures they reverse; a disputed invoice stays in ageing marked "Disputed"; an invoice line with no Service is counted in "No service". Tax timing stays with the firm's accountant | Open questions Q8 and Q9 removed; Q10 (tax timing) stays open, external | AG-14-14 · AG-14-36 · AG-14-38 · §13 Q10 |
| **MS-D20(15)** *(25 Oct)* | Reports show "Trust received" apart from "Fees collected"; fees count when billed from trust or paid | Trust received is its own figure and never part of fees; fees collected count an invoice when it is paid or paid from trust | §3.3 · AG-14-36 · US-14 |
| **MS-D11(4)** *(25 Oct)* | A write-off settles a small balance and shows in reports | A "Written off" figure per period and currency | §3.3 · AG-14-36 |
| **MS-D15** *(25 Oct)* | Paid-consult revenue counts at Attended | Paid-consult revenue counts when Attended issues the invoice; the money paid at booking is Trust received | AG-14-35 · §3.1 Consultations |
| **MS-D16(6)** *(25 Oct)* | The case board and AG-14 group firm-service cases by service | Case load and revenue group by Service, firm-service cases included; the Service list is AG-02's | AG-14-9 · AG-14-13 · AG-14-38 · §3.2 · §3.3 |
| **R18 / X-6** applied to the new figures *(25 Oct)* | One total per currency, at most two (CAD, USD) | Every new figure (Fees collected, Trust received, Written off, Tax collected, overdue ageing) follows the rule | AG-14-15 · AG-14-27 · BR-4 |
| **MS-D21(15)** *(25 Oct)* | One CSV each per period for invoices, payments, refunds, credit notes, write-offs and the trust ledger (home AG-06) | Pointer only: these exports are AG-06's; AG-14's export (§3.10) does not carry the trust ledger | §3.10 · AG-14-39 |
| **AG14-D1** *(new 16 Nov)* | R19's parked report items were replaced by R19's design and go to Release 2 (the product owner, 14 Nov: "Replaced (R2)"). AG-14 is rewritten to R19: one dashboard with sections shown by permission, "mine / everyone" figures, scheduled reports to oneself and named colleagues. "Overdue by person" stays Release 1 (AG-13-68) | Six role dashboards, workload targets and flags, and report recipients by role are Release 2; the keys `report:configure` and `report:view-compliance` are Release 2 (SA-06) | AG-14-18 · AG-14-16 · AG-14-24 |
| **AG14-D2** *(new 16 Nov)* | The report key decides who sees firm-wide figures (the product owner, 14 Nov: "A: Report key"; closes AG02-P99). Firm-wide figures need `agent/report:view.all` (Owner, Admin, Case Manager by default); every role sees its own figures with `agent/report:view.own`; a firm widens it on a copied role. "Mine" on the dashboard equals the list filtered to mine; "Everyone" equals the whole list, for `view.all` holders. `agent/prospect:view-dashboard` is not added | AG02-P99 closed; AG-14-19 already uses the report keys and now cites the ruling | AG-14-19 · §3.1 Equal counts · §13 |
| **AG14-D3** *(new 16 Nov)* | "On time" and "deficiency" are measured against dates that already exist; the word "SLA" is dropped (the product owner, 14 Nov: "A: Existing dates"). On-time % = filings submitted on or before the case's target filing date (AG-7-91); cases with no target show as "No target". Past target = open cases past their target plus filings submitted after it. Deadline adherence = government-step deadlines met. Deficiency = AG-07's readiness warnings: number raised, share of filings submitted with a CRITICAL warning passed, time to fix (raised until resolved or passed). Processing time = opened to submitted, submitted to decision, and total, compared by month opened. Stage SLA breaches are dropped; stage durations stay (AG-14-10). No new setting. **Replaced in part on 13 Dec:** the CRITICAL share and time to fix by AG14-D5; the cohort is labelled "Time to submit / time to decision" (AG14-D5 (5), SA1B-D223) | On-time %, deficiency and the compliance trend read existing dates and warnings; no SLA wording or stage-SLA breach list | AG-14-11 · AG-14-12 · AG-14-17 · §3.2 · §3.5 |
| **AG14-D5** *(new 13 Dec; the product owner, 13 Dec: "Count Submit anyway"; home AG-14 AG-14-12)* | The owner report counts "Filings submitted with Submit anyway": the count and share of filings recorded as submitted where at least one red line (an edition IRCC no longer accepts, a template change in force, a document too old or expired, an LMIA red line, or a "Can't check" item) was clicked through, with a click-through to those filings. Time to fix runs from a red line appearing to its clearing. It reads the recorded Submit anyway clicks; nothing new is captured. Reports screen only; nothing is pushed. Replaces the AG14-D3 measure "share of filings submitted with a CRITICAL warning passed" | The deficiency share and time to fix are redefined; the firm's own cohort is labelled "Time to submit / time to decision" | AG-14-12 · §3.2 · §12 |
| **SA1B-D223** *(13 Dec; the product owner: "A: None anywhere"; home SA-01B SA-1B-52)* | ExpatReady holds and shows no IRCC processing times anywhere; the firm's own times (opened → submitted → decision) stay a staff report (SA1B-D223 (5)) | The cohort is the firm's own timing, labelled "Time to submit / time to decision", never IRCC's | AG-14-12 · §3.2 · §12 |
| **MS-D23(2), (3)** *(25 Oct; home AG-06)* | The monthly check shows "In transit (card payouts not yet in the bank)"; each receipt has "Cleared" | Pointer only: neither is a report figure; "Trust received" stays apart from "Fees collected" | AG-14-36 |
| **BUILD-4** *(16 Nov audit)* | Duplicate enquiries are flagged and combined; reports count one enquiry | Already in the text; citation added 16 Nov. AG-14 shows AG-2-87's numbers, and AG-2-87 rule 18 leaves a combined lead or prospect out | §3.1 Leads bullet |
| **BUILD-20** *(16 Nov audit)* | Link onto a person with an open lead closes the newer lead as "Combined into …" and it counts once | Already in the text; citation added 16 Nov, through AG-2-87 rule 18 | §3.1 Leads bullet |
| **BUILD-21** *(16 Nov audit)* | Add to prospect: the lead closes into the open prospect and is counted once | Already in the text; citation added 16 Nov, through AG-2-87 rule 18 | §3.1 Leads bullet |
| **BUILD-24** *(16 Nov audit)* | Undo add to prospect reopens the lead and it is counted again | Already in the text; citation added 16 Nov, through AG-2-87 rule 18 | §3.1 Leads bullet |
| **BUILD-12** *(16 Nov audit)* | On hold freezes the target date's colour and reminders; the date is unchanged | Added 16 Nov: a drill-through case list shows "On hold" in place of the colour, as the queue does; the date is unchanged | §3.2 Key screens |
| **BUILD-7** *(16 Nov audit)* | A firm-service case marked Done closes as Completed; it has no filing or target date | Added 16 Nov: counted as closed (Completed); shows "No target" in on-time figures | AG-14-9 · AG-14-11 |
| **SA1B-D124** *(16 Nov audit)* | One family case, each person on their own programme; a case counts once in case counts and each filing once in programme counts | Added 16 Nov: the two counting rules, stated in the case-load requirement | AG-14-9 |
| **MS-D1** *(16 Nov audit)* | A simple trust ledger is Release 1 | Already in the text; citation added 16 Nov: "Trust received" is its own figure, never part of fees, and the ledger and balances are AG-06's | AG-14-36 · §3.3 |
| **MS-D8** *(16 Nov audit)* | A milestone is billed by a click; "Pay from trust" is pre-ticked | Already in the text; citation added 16 Nov: an invoice paid from trust counts in Fees collected; Bill this and Ready to bill are AG-06's | AG-14-13 · AG-14-36 |
| **AG02-D8** *(16 Nov audit)* | "Message many": one bulk send to a filtered list, with its own results (sent, opened, replied) | Listed under Epics affected; nothing in this epic changes (checked 16 Nov). Results show in AG-10; no marketing dashboard is built | — |
| **MS-D19** *(16 Nov audit)* | Trust is held per case; money before a case is held on the person or company | Listed under Epics affected; nothing in this epic changes (checked 16 Nov). Trust received is counted per currency wherever the money is held; balances are AG-06's | — |
| **AG14-D4** *(16 Nov; applies MS-D7 and MS-D14)* | Trust-first invoice payments count in Trust received and Fees collected; opening balances are never Fees billed or Trust received; a payment against an opening amount owed is Fees collected; the opening amount owed is aged like an invoice | Figure definitions settled | §3.3 Fees billed, Fees collected and Trust received; Overdue ageing |
| **MS-D7**, **MS-D14** *(25 Oct; home AG-06, AG-18)* | Invoice payments: Operating or Trust first; opening balances are Release 1 | Applied through AG14-D4 (16 Nov) | §3.3 |
| **AG-9-75 rules 4, 6** *(the product owner, 17–18 Nov; home AG-09)* | The reporting consumer reads `document.status.changed` and `document.received`. | The cache-invalidation contract in §11 names the two document events. No new metric, tile or requirement. | §11 cache-invalidation contract |
| **SA1B-D159** *(the product owner, 23 Nov; home AG-07)* | "Representation ended" is a case close usable at any time; the application keeps its true status | Reports gain the close outcome "Representation ended"; the case is not counted as withdrawn | AG-14-9 |
| **SA1B-D172** *(the product owner, 23 Nov; home AG-07)* | "Opened by mistake" closes a case that has history; a case with no history is deleted instead | The close-outcome list in reports also names "Opened by mistake" | AG-14-9 |
| **SA1B-D63** *(KO list, 26 Oct; home SA-01B)* | A multi-stage programme has route stages | "Stage" in the case-load cut means the delivery stage, as AG-14-10 | §3.2 · AG-14-9 |
| **SA1B-D158** *(the product owner, 23 Nov; home AG-07)* | Self-review is allowed and recorded as "self-reviewed" on the review record | No change: AG-14 lists no review fields and no review report; the record is read in AG-07 | none |

## Module AG-14: Reporting & Analytics

**Applied from AG-07 v3.0 (the product owner, 18 Oct 2026)** — decisions owned by AG-07:

| ID | Decision | Applied here |
|---|---|---|
| **AG07-D26 (5)** | Target filing date (renames the target date): optional, set by staff; amber in the last 20 % of the window from case creation to the date, red after it; queue ranking is nearest government deadline, then target filing date, then oldest (AG-7-36) | Case colours and the order of a case list or board that a report opens by drill-through read `Case.targetFilingDate`; AG-14 adds no colour, metric or permission of its own | §3.2 key screens (*My caseload*) |

**Applied from SA-03 v2.16 (feature catalogue, 2026-10-10)** — decisions owned by SA-03:

| ID | Decision | Applied here |
|---|---|---|
| **SA3-D19** | Reports is a left-menu module; standard reports in every plan; **Advanced reports** is a sellable extra | §3.12 · §13 Q5 |
| **SA3-D10** | Plans switch features from SA-3's feature catalogue, not screens; an excluded feature is shown locked with an upgrade prompt | §3.12 |

**Applied from AG-17 (Corporate Cases & LMIA, 2026-10-02)** — decisions owned by AG-17; decision IDs as in AG-17 §0 and `business/corporate-lmia/DECISION-LOG.md`:

| ID | Decision | Applied here |
|---|---|---|
| **AG17-D6** | The Individual / Corporate switch is a **view**; it changes the dashboard (among other things) and never filters notifications, "My Tasks" or links. Owners and Admins get an **All** view on the dashboard and reports *(changed batch 5 (30 Nov) — AG17-D88)*. | §3.6 · AG-14-32 |
| **AG17-D88** *(the product owner, 30 Nov, batch 5; home AG-17)* | The All workspace is for Owner and Admin only; Case Managers work in one workspace at a time. | §3.6 and AG-14-32: the All workspace is for Owners and Admins, not "managers" or Case Managers; the AG-14-32 test follows. | §3.6 · AG-14-32 · US test |
| **AG17-D23a** | Each user's last view is remembered; first use starts in Individual. | §3.6 · AG-14-32 |
| **AG17-D38** | Release 1 uses the LMIA board and saved filters (AG-17) instead of a corporate dashboard; the corporate dashboard comes with AG-14 later. | §3.6 · AG-14-34 |
| **AG17-D51** | Release split: the corporate dashboard is **Release 2**. | §3.6 · AG-14-34 · §13 |
| **AG17-D61** | The switch is a "view"; "workspace" keeps its meaning of the firm's whole account. *(changed batch 5 (30 Nov) — AG17-D86; was "view"; Individual and Corporate are now workspaces, so this row is replaced)* | throughout |
| **AG17-D95** *(the product owner, 13 Dec: "A: Steps + proof, no count"; 15 Dec: "Yes, all"; home AG-17 AG-17-22)* | On an LMIA file the ads are steps with their dates and proof; the file reads no government minimum, window or channel rule. The Release 2 tile shows ads ending, from the dates staff typed. | AG-14-34 |

**Applied from AG-01 v1.3 (staff leaving, 2026-10-01)** — decisions owned by AG-01 (Firm Setup & Onboarding) v1.3 §0:

| ID | Decision | Applied here |
|---|---|---|
| **AG1-D1** | A firm may delete a staff member only once deactivated; history stays, shown "(Inactive) Name", or "(Deleted) Name" once deleted | AG-14-31 |
| **AG1-D11** | Reports for any period show everyone with activity, departed staff marked "(Inactive)" or "(Deleted)", totals add up; credit to whoever closes, no split | §3.1, §3.4 · AG-14-7, AG-14-16 changed · AG-14-31 · BR-14 · edge cases |

**Applied from SA-06 v3.0 (roles, 2026-10-07)** — decisions owned by SA-06 (decided by the product owner, 7 Oct 2026):

| ID | Decision | Applied here |
|---|---|---|
| **SA6-D10** | Key naming: one kebab-case resource, one action, duplicates merged; old → new in SA-06 Appendix B. `agent/dashboard:list` → `agent/report:view` (now `agent/report:view.own`, v1.10); `agent/prospect:list` → `agent/prospect:view.own`; `agent/report:reveal-pii` and `agent/pii:export-unmasked` stay withdrawn | §10 · §12 |
| **SA6-D1** | Visibility is open by default: `view.all` for clients, cases, prospects and tasks is seeded on all six starter roles; a firm makes a role own-only by removing the key | §3.6 · AG-14-19 · BR-2 · §10 |
| **SA6-D6** | Records attached to a client or case follow that client's or case's visibility; prospects have their own own/all pair | §3.6 · AG-14-19 · BR-2 |
| **SA6-D5** | Six starter roles; older names mapped (Manager → Case Manager; Accounts / Billing → Billing / Finance; Officer → Case Officer) | §2 personas · §3.6 · AG-14-18 · US-3, US-4 |
| **SA6-D10** *(v1.10)* | Plain `agent/report:view` is retired; `agent/dashboard:list` now maps to `agent/report:view.own`; access to reports = holding `agent/report:view.own` and/or `agent/report:view.all` | §10 · §11 · §12 |
| **SA6-D1 (reports)** | "See all" is about opening records, not firm-wide reporting. `agent/report:view.own` on all six starter roles; `agent/report:view.all` only Owner, Admin, Case Manager; Billing / Finance firm-wide financial reports via `agent/report:view-financial`; firms may widen | §2 · §3.6 · AG-14-19 · BR-2 · §10 · §13 |

### Module Index

Scan the whole module in ~30 seconds; jump to any part.

1. **Purpose & Goal**
2. **Users & Jobs-to-be-Done**
3. **Functional Design — How It Works** (core)
   - 3.0 The reporting architecture (source → aggregation → presentation; the read/write split) · 3.1 Sales / pipeline analytics · 3.2 Case / delivery analytics · 3.3 Financial analytics (multi-currency) · 3.4 Productivity analytics · 3.5 Compliance & audit-adherence analytics · 3.6 Dashboards (role-based) · 3.7 Filters, segmentation & saved views · 3.8 Drill-through to records · 3.9 Scheduled reports (email via Mailer) · 3.10 Export (CSV/XLSX, permissioned, audited) · 3.11 The aggregation engine, rollups & currency · 3.12 Where Reports lives and what the plan controls *(new v1.11)*
4. **Detailed Functional Requirements** (AG-14-x)
5. **Business Rules & Logic**
6. **States & Lifecycle**
7. **Key Entities & Fields**
8. **User Stories + Acceptance Criteria**
9. **Edge Cases & Validations**
10. **Permissions** (LOCAL `agent/*`)
11. **Scalability · Security · Performance** (per function)
12. **Reference Note** (exists / NEW / changed)
13. **Open Questions / Founder Decisions**

### Visual Overview

**A. Report data-flow — source → aggregation → presentation** (the Reporter never queries raw operational tables on the hot read path; it reads pre-computed, firm-scoped aggregates, with money keyed by currency):

```mermaid
flowchart LR
    subgraph SRC["Operational modules (source of truth)"]
      P[Prospect / Pipeline<br/>AG-2]
      C[Case / Delivery<br/>AG-7/8]
      F[Invoices / Payments<br/>AG-6]
      T[Tasks / Calls / Time<br/>AG-13]
      A[AuditLog / Deadlines<br/>AG-13 · Minder AG-11]
    end
    SRC -->|domain events:<br/>created · stage changed · paid · closed| Q[Bull queue<br/>rollup workers]
    Q --> AGG[(Materialized rollups<br/>+ counters · firm_id-scoped<br/>money keyed by currency)]
    SRC -. nightly reconcile .-> AGG
    AGG --> RPT[Reporter query service<br/>read replica + Redis cache]
    RPT --> DB[Role-based Dashboards]
    RPT --> SR[Scheduled Reports<br/>→ Mailer]
    RPT --> EX[Export CSV/XLSX<br/>permissioned · audited]
    DB -->|drill-through| SRC
```

**B. Report / widget model** (a dashboard is a layout of widgets; a widget binds a metric + visual + filter scope; a scheduled report and an export are just a widget/dashboard rendered to a delivery channel):

```mermaid
erDiagram
    DASHBOARD ||--o{ DASHBOARD_WIDGET : "lays out"
    DASHBOARD_WIDGET }o--|| METRIC_DEFINITION : "renders"
    METRIC_DEFINITION ||--o{ ROLLUP_AGGREGATE : "computed from"
    SAVED_FILTER_VIEW ||--o{ DASHBOARD_WIDGET : "scopes"
    REPORT_SCHEDULE }o--|| DASHBOARD : "delivers"
    REPORT_SCHEDULE }o--|| SAVED_FILTER_VIEW : "with filter"
    EXPORT_JOB }o--|| DASHBOARD : "renders"
    EXPORT_JOB ||--|| AUDIT_LOG : "writes"
    DASHBOARD }o--|| FIRM : "scoped to (RLS)"
```

> The Reporter **owns** the read/aggregation layer (rollups, metric definitions, dashboards, schedules, exports). It **reads from**, and never writes to, the operational modules. `AuditLog · Notification` attach via the polymorphic `(entityType, entityId)` pattern (Part 2) — reused, never redefined.

---

### 1. Purpose & Goal

**What it is.** AG-14 is the firm's **single, trustworthy lens on its own business** — the one place an owner, manager, or rep goes to answer "how are we actually doing?" across the entire operating system: the sales funnel, case delivery, money, people's workload, and compliance. Every other module *produces* data; the Reporter *makes sense of it*. It turns the operational exhaust of AG-2 (leads), AG-6 (invoices), AG-7/8 (cases) and AG-13 (tasks/calls/time) into decisions.

**The business outcome it must produce.** Immigration firms fly blind in characteristic ways: the owner cannot say which marketing channel actually produced *paying* clients (only which produced leads); the manager cannot see *where cases stall* until a client complains; nobody knows the firm's true **AR / overdue** position until cash is tight; workload is distributed by gut, so one officer drowns while another idles; and a missed regulatory deadline is discovered after the fact, not before. AG-14 exists to make **"the firm runs on numbers, not vibes"** structurally true — a **revenue + delivery + cash + people + compliance** picture that is **always current, always tenant-isolated, always shown per currency, and always drill-throughable** down to the underlying record so a number is never a dead-end.

**Why it matters / world-class positioning.** A generic BI add-on gives a firm a blank canvas and a CSV connector — and then the firm never builds the reports. Expat Ready's Reporter is **specialised, opinionated, and built-in**: the metrics that matter to an immigration firm (consult-to-retainer conversion, revenue per source to *retained* clients, case stage-duration and on-time %, deficiency (AG14-D3), AR by service line and program, deadline adherence) ship **pre-defined and pre-wired** to the operational modules — no setup, no connector, no data-engineering. The moat versus a bolt-on BI tool is three-fold: (a) **domain-native metrics** (conversion, deficiency, processing-time, deadline-adherence are immigration concepts, not generic rows); (b) **compliance-and-tenant-native** (every report is `firm_id`-scoped under RLS, respects record-level permissions so a rep's dashboard shows only what the rep may see, and audits every egress); and (c) **global-by-construction** (**one money total per currency** is designed in — a firm that quotes in more than one currency, which a single-country firm routinely does, sees each currency's total on its own, never converted and never added to another currency, R18).

**How it ties to the journey.** The Reporter sits *across* the whole journey rather than at one step: lead → assessment → consult → retainer → payment (the **Revenue** picture, fed by AG-2/5/6) and SQR → documents → workflow → compliance (the **Delivery** picture, fed by AG-7/8/12). It is the surface the founder demos *last* — "and here is how a firm owner sees all of it at a glance, per currency, drillable to the record."

**Global ambition (founder's core point).** The same module serves a solo RCIC provisioned for Canada and a large firm provisioned for Australia, with **no code change per country** — the platform is multi-country, a firm is not (FD-68), so a firm's dashboards are single-country by construction and the cross-country view lives at the platform (Super Admin SA-9). **Money is shown as one total per currency, never converted and never added across currencies (R18)**; time buckets honour the firm/office **timezone**; labels and scheduled-report copy are **per-locale**. This global posture is visible in every function below, not appended at the end.

---

### 2. Users & Jobs-to-be-Done

The "Agent" persona is an umbrella; AG-14 is consumed very differently by each sub-role, and the **record-level permission of the viewer changes what the same dashboard shows** (a rep sees their slice; an owner sees the firm). JTBD framing keeps the design honest.

| Role | Primary job in AG-14 | Jobs-to-be-done (representative) |
|---|---|---|
| **Owner / Principal RCIC** (headline audience) | Own the whole number — revenue, delivery health, cash, compliance posture. | "When I open the firm dashboard, I want revenue, pipeline, AR/overdue, case load, and any compliance risk in **one currency**, segmentable by program, office and rep, so I can run the business in five minutes." · "When I review a quarter, I want to know which **source produced paying clients**, not just leads, so I stop wasting ad spend." · "When a number looks wrong, I want to **click straight through to the records** behind it." |
| **Case Manager / Team Lead** *(changed v1.8 — SA6-D5; was Manager)* | Keep the funnel and the delivery floor healthy and the team productive. | "When I review the week, I want **conversion by rep**, where cases **stall** (stage durations, on-time %), **deficiency** warnings, and **who is over/under-loaded**, so I can coach and rebalance." · "When I leave for the week, I want a **scheduled Monday report** in my inbox automatically." |
| **Intake / Sales Rep** | See *their own* performance and pipeline health. | "When I open my dashboard, I want **my** conversion rate, **my** pipeline value, and **my** call/activity volume — only my data — so I know where I stand." |
| **Case Officer / RCIC (delivery)** | See *their own* caseload and risk. | "When I start my day, I want **my** active cases, which are **near or past their target filing date**, stage durations, and upcoming **deadlines**, so nothing slips." |
| **Billing / Finance** *(changed v1.8 — SA6-D5; was Accounts / Billing)* | Own the cash picture. | "When I run collections, I want **overdue ageing**, **overdue by client**, revenue **by service/program/office**, and collected-vs-billed — one total per currency (CAD, USD) — so I chase the right invoices." *(changed v1.9 — SA6-D1: firm-wide financial reports come from `agent/report:view-financial`, not from `view.all`)* |
| **Compliance Officer / Principal** | Prove the firm is in control. | "When an audit looms, I want **deadline-adherence**, **audit-event volume**, and **past-target** trends, exportable and audited, so I can demonstrate the firm's compliance posture." |

**Design implication.** The **Owner / Case Manager** are the protagonists of the rich, cross-domain dashboards and the scheduling/export surfaces. The **Rep/Officer** get a **scoped "my performance / my caseload" view** that is the *same* dashboard rendered through their record-level permission (`agent/report:view.own`), never a separate, leaky build *(changed v1.9 — SA6-D1: all six starter roles hold `view.own`; only Owner, Admin and Case Manager hold `view.all`; §3.6, §10)*. **Billing / Finance** get the financial surface; **Compliance** the adherence surface. Permissions (§10) and record-level scoping (§5, §11) cleanly separate these, and the *viewer's permission is part of the query*, not a UI filter.

---

### 3. Functional Design — How It Works (core)

This is the heart of the spec. Each sub-function is designed in depth: **how it works**, the **world-class behaviour** that beats a bolt-on BI tool, the **key screens & interactions** (functional, not pixel-level), and the **data flow**.

#### 3.0 The Reporting Architecture — the read/write split everything else sits on

**Design decision: the Reporter is a read-and-aggregate layer, strictly separated from the operational write path.** This is the single most important architectural choice in the module and the reason it can be both fast and correct at scale.

- **Source of truth stays in the operational modules.** Leads live in AG-2, invoices in AG-6, cases in AG-7/8, tasks/calls/time in AG-13, audit/reminders in AG-13, deadlines in the Minder (AG-11). The Reporter **never duplicates** these as a second write-path and **never writes back** to them.
- **Aggregates are the read surface.** Between the operational tables and every dashboard sits a layer of **materialized rollups and counters** — firm-scoped, time-bucketed, with money keyed by currency — that are **maintained incrementally off domain events** (on the Bull queue) and **reconciled nightly** against the source (so a dropped event self-heals). Dashboards, scheduled reports, and exports read **these aggregates** (off the read replica, through a Redis cache), **not** the raw tables on the hot path.
- **Metric definitions are data, not code.** A `MetricDefinition` declares *what* a metric is (its source rollup, its aggregation, its money treatment (one total per currency), its drill-through target). Dashboards bind widgets to metric definitions. Adding a metric or a dashboard tile is **configuration**, not a new query hand-written in a controller.
- **The viewer's permission is part of the query.** Every aggregate read is scoped by `firm_id` (RLS) **and** by the caller's record-level permission — a `view.own` rep's pipeline number is computed over *their* leads only; a `view.all` owner's over the firm. The dashboard never trusts the client to scope, and never serves a rep a firm-wide number through a shared cache key (cache keys include the permission scope — §11).

> **Reference-note callout:** today there is **no aggregation/rollup layer**. `DashboardService.firmSummary()` issues live `count/aggregate/groupBy` per request (acceptable for a single scalar summary at small scale, but not a reporting layer), and `ProspectSalesPerformanceService.salesPerformance()` does **O(all-rows) in-memory aggregation** — the explicit scale-debt this spec **replaces** (§12). The rollup architecture above is NEW.

#### 3.1 Sales / Pipeline Analytics — "where revenue comes from, where it leaks, and what's coming"

**How it works.** The Reporter shows the Sales section of the dashboard (AG02-D10(7)). *(Changed v1.18 — AG02-D35: the Sales report is one report with one definition, shown in two places: in Sales › Reports *(path changed — AG02-D89)*, and as the "Sales" section of the firm-wide Reports item (§3.12). Both open the same report with the same filters and saved views, so the numbers always match. The Dashboard keeps a small sales summary and links to the report. This closes the open question "Sales numbers: Dashboard or a new Reports item?".)* **Every sales number is defined once, in AG-2-87** (AG-02); AG-14 shows those numbers and does not define them again. *(Changed 21 Oct — AG02-D10(7))* The Sales section shows:

*(Pointer, AG02-D95, which replaces the always-on board summary line of AG02-D58; no change to any report.)* The **Insights** side panel on Sales › Leads and Sales › Pipeline (AG-2-18 rule 12) shows a few headline numbers and links to Sales › Reports, which stays the one place for analysis. The panel defines no number of its own: every sales number is defined once, in AG-2-87.
- **Leads** — leads added, leads by source and by ad campaign, and unassigned leads waiting (AG-2-87 rules 3, 4, 12). *(Cited 16 Nov — BUILD-4, BUILD-20, BUILD-21, BUILD-24)* A lead closed by Combine, by Link onto an open lead or by Add to prospect is left out and the enquiry counts once; Undo combine and Undo add to prospect count it again (AG-2-87 rule 18).
- **Temperature** *(new batch 7 — AG02-D86)* — the Hot, Warm, Cold or not-set temperature of a lead or prospect (AG-2-100) is a filter and a grouping of the Sales section: leads added and the open prospects of the funnel by temperature, "Not set" included, using the temperature the record has now (AG-2-87 rules 2 and 19). It is not a score, and it adds no tile and no requirement.
- **Funnel & conversion** — stage counts, engage rate and win rate, days to become a client, time in stage with the bottleneck callout, and lost by reason (AG-2-87 rules 5 to 8, 10).
- **How clients were won** *(new 21 Oct — AG02-D2(2))* — WON prospects counted by `wonVia` (e-signed, signed offline, manual), "converted before signing" and "days to sign" (AG-2-87 rule 17).
- **Revenue per source and per person** *(changed 21 Oct — AG02-D10(7), AG02-D14(11))* — collected revenue from a client's paid invoices, credited to the client's original prospect (`ClientFile.originProspectId`), and through it to the lead's source and the credited sales user (AG-2-87 rule 14). Revenue per ad campaign is Release 2.
- **Per-person table** — one row per person, never ranked: leads and prospects owned, prospects engaged and won, calls logged and connected, pipeline value per currency (AG-2-87 rule 13). For any period it includes **everyone who had activity in that period**, with departed staff marked "(Inactive)", or "(Deleted) Name" once the firm has deleted the deactivated user, so the totals add up (AG-14-31).
- **Pipeline value per currency** — one total per currency, never converted or added across currencies (AG-2-87 rule 9).
- **Time to first reply** — the average, with no target and no breach count (AG-2-87 rule 11; AG02-D7(2)).
- **Consultations** *(new 21 Oct — AG04-S2, AG04-D3)* — consult volume, show-rate and no-show rate (from the host's attendance answers only; a booking with no answer counts as neither), and paid-consult revenue per currency, never added across currencies. *(changed 25 Oct — MS-D15)* Paid-consult revenue counts when the consult is marked Attended and its invoice is issued and paid from trust, not when the client pays at booking; the money paid at booking is Trust received (§3.3). Defined once in AG-04 v2.1 (booking figures); AG-14 shows them and does not define them again (AG-14-35).

**Not in Release 1** *(changed 21 Oct — AG02-D14(9), R19)*: weighted forecast, commit and best case, quota, ranked leaderboard and revenue per ad campaign (AG-2-87 rule 15). There is no reporting currency or money conversion in any section (R18).

**World-class behaviour.**
- **Revenue to *paying* clients by source** is the differentiator — joined from the lead's source through the client's original prospect to paid invoices, so the owner sees true channel value, not vanity lead counts.
- **Funnel bottleneck callouts** highlight the leaky stage by time-in-stage, turning a chart into an action.
- **Equal counts** — every sales number equals the row count of the same filter in the AG-02 lead or prospect list (AG-2-87 rule 16). The report key scopes the Sales section (AG14-D2, closes AG02-P99): firm-wide figures need `agent/report:view.all`, own figures `agent/report:view.own`. *(Country segmentation is WITHDRAWN by FD-68 — every metric in a firm's dashboard already shares one destination country.)*
- **Replaces the in-memory backbone.** This surface reads **DB-side rollups**, not the legacy per-row loop (§12).

**Key screens.** *Sales section* of the dashboard *(the same report as Sales › Reports *(path changed — AG02-D89)* — AG02-D35, changed v1.18)* (lead and funnel tiles + how clients were won + revenue per source and per person + lost by reason + consultations tiles *(added 21 Oct — AG04-S2)*, with the filter bar), *Per-person table* (incl. call activity), all drill-through (§3.8).

**Data flow.** AG-2 events (`lead.created`, `lead.assigned`, `lead.closed`, `prospect.created` — which now means Engage — `prospect.stage.changed`, `prospect.won`, `client.created`, `prospect.convert.undone`, `prospect.type.changed`) and `invoice.paid` (credited through `ClientFile.originProspectId`) → pipeline rollups (per firm/person/stage/currency, never converted; the firm's one country is stamped on each row for SA-9's cross-firm view, never a segment inside the firm — FD-68) → Reporter reads rollups + cache → dashboard. A WON cleared by Undo convert drops out of every WON count. `prospect.converted` is not used (AG02-D2(6)). *(Changed 21 Oct — AG02-D2, AG02-D14(11))*

#### 3.2 Case / Delivery Analytics — "see where cases stall before a client tells you"

**How it works.** From the AG-7/8 case aggregates, the Reporter surfaces delivery health:
- **Case load** — open/active cases by **status, stage, service/program, office, and assigned officer** ("stage" here is the delivery stage, as in the next line, not a route stage of a multi-stage programme; SA1B-D63); new-vs-closed this period; backlog trend.
- **Stage durations** — average and median time a case spends in each delivery stage (SQR → documents → form mapping → workflow → submission), with the slowest stage flagged.
- **On-time %** *(changed v1.15 — AG14-D3)* — share of filings submitted **on or before the case's target filing date** (AG-7-91); cases with no target show as "No target". The **past-target list** is open cases past their target plus filings submitted after it.
- **Deficiency** *(changed v1.15 — AG14-D3; changed v1.20 — AG14-D5)* — AG-07's readiness warnings: the number raised; **Filings submitted with Submit anyway**, the count and share of filings recorded as submitted where at least one red line or "Can't check" item was clicked through, with a click-through to those filings; and **time to fix**, the time from a red line appearing to its clearing. It shows on the Reports screen only; nothing is pushed. Stage SLA breaches are dropped; stage durations stay (AG-14-10).
- **Time to submit / time to decision** *(changed v1.15 — AG14-D3; changed v1.20 — AG14-D5, SA1B-D223)* — opened to submitted, submitted to decision, and total, compared by month opened. This is the firm's own timing, never IRCC's processing time.

**World-class behaviour.**
- **Stall detection, not just counting** — stage-duration outliers and past-target lists are *actionable* (drill to the case), the delivery-floor analogue of the sales bottleneck callout.
- **Deficiency analytics close the loop** with AG-8 — recurring deficiency types surface process problems (e.g. a form field consistently mis-collected), not just one-off case noise.
- **Officer, team and program segmentable** — a firm sees Express Entry vs study-permit delivery health side by side. *(Country is not a segmenter inside a firm, FD-68; the platform compares countries across firms in SA-9.)*

**Key screens.** *Delivery dashboard* (case-load tiles + stage-duration chart + on-time % + deficiency + time to submit / time to decision cohort), *My caseload* (officer-scoped via `view.own`), all drill-through to the case. *(Changed 18 Oct — AG07-D26(5))* A case list reached by drill-through shows the same amber and red colours as the case queue, read from `Case.targetFilingDate` (AG-7-91); a case with no target filing date has none, and its position follows AG-7-36. *(Changed 16 Nov — BUILD-12)* While a case is On hold the list shows "On hold" in place of the colour, as the queue does; the date itself is unchanged.

**Data flow.** AG-7/8 case events (stage entered/exited, deficiency raised/cured, submitted, closed) → case-delivery rollups (per firm/officer/stage/service; country stamped, not an axis — BR-5) → Reporter reads → dashboard; durations computed from stage-enter/exit timestamps (UTC, bucketed in firm timezone).

#### 3.3 Financial Analytics (multi-currency) — "the cash picture, one total per currency, drillable to the invoice"

**How it works.** From AG-6 invoice/payment aggregates:
- **Fees billed, Fees collected and Trust received** *(changed 25 Oct — MS-D20(15))* — by period, by **Service / programme / office**, and trended. **Fees collected** counts an invoice's money when the client pays it or when it is paid from trust ("Pay from trust"). **Trust received** is the money clients paid into trust (deposit requests, trust requests, paid consults at booking); it is client money, shown apart, and never counted as fees. *(changed 16 Nov — AG14-D4, MS-D7)* At a firm whose invoice payments go **Trust first**, an invoice payment counts in both figures on the day: in Trust received, because it entered trust, and in Fees collected, because it was applied to the invoice. Trust received then carries the note "includes invoice payments routed through trust"; the two figures are never added together. *(changed 16 Nov — AG14-D4, MS-D14)* **Opening balances** entered at go-live (an opening trust balance, an amount owed, a credit) are never Fees billed or Trust received. A payment against an opening amount owed counts in Fees collected when it is paid. A credit is not revenue. e.g. Maple goes live on 1 Dec: Client B's opening trust balance of CAD 1,200 is not December's Trust received; Client A pays her CAD 500 opening amount on 5 Dec and it counts in December's Fees collected.
- **Written off** *(new 25 Oct — MS-D11(4))* — the balances the firm wrote off in the period, per currency.
- **Overdue ageing** *(changed 25 Oct — MS-D21(9))* — **ageing buckets** (current / 1–30 / 31–60 / 61–90 / 90+), the **overdue total** and **overdue by client**, for collections. "Overdue" means past the invoice's due date with a balance. An opening amount owed (MS-D14) is aged like an invoice, from its own due date *(changed 16 Nov — AG14-D4)*. The single home of this report (AG-14-14).
- **Mix** — fees and overdue amounts sliced by **Service** and immigration programme. A Service is one entry of the firm's Services list (AG-16 Settings → Services; list owned by AG-02); a firm-service case has no programme and groups under its Service (MS-D16(6); AG-14-38).
- **Tax collected** *(new 25 Oct — MS-D21(9))* — a separate report: the tax on the firm's invoices per period, per tax name and per currency (AG-14-37).
- **Multi-currency** *(changed 22 Oct — AG04-D20, R18)* — every money figure is shown as **one total per currency**, for example "Collected this month: CAD 42,000 · USD 3,500". Release 1 has only two currencies, so there are **at most two totals** (CAD, USD; X-6). Amounts are **never converted and never added across currencies** (BR-4, R18). Drill-down shows each invoice and payment in its own currency.

**World-class behaviour.**
- **Honest per-currency totals** *(changed 22 Oct — AG04-D20, R18)* — a firm that has invoiced in more than one currency sees total AR as one figure per currency, with each invoice shown in its own currency on drill-through. A report never changes because an exchange rate moved, because no rate is used.
- **Overdue ageing that drives collections** — overdue-by-client is a worklist, not a chart: click a client → their open invoices (drill-through to AG-6).
- **Revenue by program** answers "which service line and which desk actually makes money," an immigration-specific cut a generic P&L can't. *(Country is not one of these cuts inside a firm — FD-68.)*

**Key screens.** *Financial dashboard* (fees billed / fees collected / trust received / written off + overdue ageing + overdue-by-client + revenue-by-service/program/office + a link to the Tax collected report; every money figure one total per currency, and a chart of money shows one series per currency, with no currency picker — X-6), drill-through to invoices.

**Data flow.** AG-6 events (`invoice.issued/paid/partially_paid/voided`, plus the payment, trust-receipt, refund, credit-note and write-off events AG-06 defines) → financial rollups (per firm/service/program/currency; country stamped, not an axis — BR-5) → rollups keyed by currency, never converted → Reporter reads → dashboard (one total per currency); aging computed from `dueDate` vs report "as-of" date in firm timezone.

> **Honesty note:** today invoice amounts are stored in the **smallest currency unit (cents/paise)** and the firm is effectively **single-currency** (a closed `Currency` enum). The per-currency roll-up is **NEW** (§12); the Reporter must present money in major units with explicit currency, never raw integer minor units. There is no exchange-rate table and no reporting currency (R18).

#### 3.4 Productivity Analytics — "who is over- or under-loaded, and is work getting done"

**How it works.** From AG-13 (tasks, calls, time) and assignment data:
- **Workload per rep/officer** — open/active items assigned (leads, cases, tasks), so a manager sees the distribution at a glance. This is a view of *current* open work, so it lists **active users only**, plus one **"Unassigned"** row for open work with no owner (AG-14-16).
- **Tasks** — created vs completed, **overdue count**, on-time completion %, by person and team.
- **Calls / outreach** — calls logged/connected per rep (sales-side), feeding the per-person table (§3.1).
- **Time** — where time-tracking exists (AG-13), time logged per person/case/activity, billable vs non-billable.

**World-class behaviour.**
- **Rebalancing signal, not surveillance** — the headline is *load distribution* (who can take more, who is drowning), framed for fair workload management.
- **Over/under-load flags** — counts against a configurable target surface imbalance.
- **Feeds coaching** — task on-time % and call volume contextualise the conversion numbers in §3.1 (effort vs outcome).

**Key screens.** *Productivity dashboard* (workload-by-person table + task throughput + call activity + time, with over/under-load flags), drill-through to a person's queue.

**Data flow.** AG-13 task/call/time events + assignment counts → productivity rollups (per firm/user) → Reporter reads → dashboard; overdue/on-time evaluated in firm timezone.

#### 3.5 Compliance & Audit-Adherence Analytics — "prove the firm is in control"

**How it works.** From AG-13 (audit log, reminders) and the Minder (AG-11, deadlines):
- **Deadline adherence** — share of regulatory/case deadlines met on time, the **upcoming-deadline** horizon, and the **missed** list, plus the **at-risk** list (at-risk items only where the firm has switched at-risk marks on, AG-16-32).
- **Deadline adherence** *(changed v1.15 — AG14-D3: "SLA adherence" and stage SLA breach rates dropped)* — government-step deadlines met, trended. *(Changed 21 Oct — AG02-D7(2): there is no sales first-response target, so no first-response breach rate; time to first reply is shown in §3.1 without a target.)*
- **Audit-event volume** — activity volume by type/actor as a control-health signal (not a forensic log — that stays in AG-13; this is the *analytics* over it).

**World-class behaviour.**
- **Forward-looking, not post-mortem** — the upcoming-deadline horizon and the at-risk list (where the firm has switched at-risk marks on, AG-16-32) let the firm act *before* a breach, which is the entire point for a regulated profession.
- **Audit-grade & exportable** — adherence reports are exportable (audited) to demonstrate the firm's compliance posture to a regulator or in a CPD/quality review.
- **Tenant-isolated by construction** — compliance data is among the most sensitive; it is `firm_id`-scoped under RLS and respects record-level permission like every other surface.

**Key screens.** *Compliance dashboard* (deadline-adherence % + upcoming deadline list, plus at-risk items only where the firm has switched at-risk marks on (AG-16-32) + past-target trend + audit-event volume), drill-through to the case/record.

**Data flow.** Minder deadline (AG-11) / AG-13 reminder + AuditLog events → compliance rollups (per firm/type) → Reporter reads → dashboard; "on-time" computed against the deadline date in firm timezone.

#### 3.6 Dashboards (role-based) — "the same truth, scoped to who is looking"

**How it works.** A **dashboard** is a saved **layout of widgets**; each widget binds a `MetricDefinition` (the metric), a visual (tile / funnel / line / bar / table / aging-bucket), and a filter scope. The firm ships with **seeded, role-targeted default dashboards** — Owner (firm-wide cross-domain), Case Manager (funnel + delivery + team), Rep (my sales), Case Officer (my caseload), Billing / Finance (financial), Compliance (adherence) *(role names changed v1.8 — SA6-D5)* — and the **viewer's record-level permission scopes the data automatically**:
- A `view.all` user sees firm-wide figures; a `view.own` user sees the identical dashboard computed over **only their own** records (the same widgets, a different scope — not a separate, leaky build).
- **Whose records count *(new v1.8 — SA6-D6; changed v1.9 — SA6-D1)*.** "See all" is about opening records, not about firm-wide reporting *(SA6-D1)*. The scope of a report's figures is set by the **report keys**: `agent/report:view.own` (own records only) is on all six starter roles; `agent/report:view.all` (firm-wide) is on **Owner, Admin and Case Manager** only; **Billing / Finance** gets firm-wide **financial** reports through `agent/report:view-financial`. A firm may widen a role by adding a key. List rows and drill-through never show, count or link to a record the viewer could not open from its own module: they follow the viewer's `agent/client`, `agent/case`, `agent/prospect` and `agent/task` `view.own` / `view.all`. "Own" is the record owner or case team for clients and cases, and assigned-to-me for prospects and tasks. Records attached to a client or case (documents, notes, tasks, reminders, time entries) follow that client's or case's visibility. A Case Officer therefore sees their own figures by default, even though the Case Officer role holds the see-all keys for opening records.
- Money is shown as one total per currency, never converted *(changed 22 Oct — AG04-D20, R18)*; time buckets honour the firm timezone; labels render in the viewer's locale.

**Dashboards follow the Individual / Corporate workspace** *(AG17-D6, D23a, D61)* *(changed batch 5 (30 Nov) — AG17-D86; was "view")*. The **workspace** is the Individual / Corporate switch (AG17-D86). A dashboard shows the figures of the selected workspace: in the Individual workspace, individual clients, prospects and cases; in the Corporate workspace, corporate ones. **Owners and Admins also get an "All" workspace** that combines both *(changed batch 5 (30 Nov) — AG17-D88)*. The workspace only chooses what is shown; it never widens what the viewer's permission allows (a `view.own` user in the All workspace still sees only their own records, BR-2). Each user's last workspace is remembered and first use starts in the Individual workspace.
- **Release 1 (AG17-D38, D51):** the Corporate workspace has **no corporate dashboard**. Corporate work is seen through the LMIA board and its saved filters (AG-17). The corporate dashboard tiles are defined in AG-14-34 and built in **Release 2**.

**World-class behaviour.**
- **Zero-setup, opinionated defaults** — the firm gets useful dashboards on day one, not a blank canvas; "build your own" is a later, additive capability, not the front door.
- **Role-right by construction** — a rep cannot accidentally see the firm's revenue because the *server* scopes by their permission; the manager doesn't have to maintain two versions.
- **Cross-domain Owner view** — revenue + delivery + cash + compliance on one screen, per currency, is the demo's closing moment.
- **Cached & fast** (§11) — dashboards read pre-aggregated rollups, never scan raw tables live.

**Key screens.** *Dashboard surface* (widget grid, filter bar, date-range, program/rep/office segmenters), *dashboard picker* (role defaults), *(later)* a *widget/dashboard configurator*.

**Data flow.** Dashboard load → resolve viewer permission scope + firm_id → for each widget, read its metric's rollup (cache keyed by `firm_id` + permission-scope + filter-hash) → render; drill-through links carry the widget's filter into the operational module.

#### 3.7 Filters, Segmentation & Saved Views — "slice it the way the firm thinks"

**How it works.** A shared **filter bar** spans every dashboard: **date range** (with presets — this week / month / quarter / custom, all in firm timezone), **rep / officer / team**, **service / program**, **source / campaign**, **status / stage**, a **client type** segmenter (Individual / Corporate, AG17-D6). There is no currency filter: money always shows one total per currency. There is no country facet — a firm has exactly one destination country (FD-68). Filters re-query the **aggregates/cache**, never the raw rows. A user can **save a named view** (filter + dashboard + segmentation) for one-click recall, and a manager can publish a **firm-shared** view.

**World-class behaviour.**
- **Country-stamped, not country-segmented** — destination country is stamped on every rollup row (it is what the *platform* aggregates on across firms, Super Admin SA-9), but it is never a segmenter inside a firm's own dashboard, because every row shares one value (FD-68). The segmenters that earn their place within a firm are program, service line, office, rep, source and client type.
- **Client type is a segmenter, the workspace is the default.** Selecting the Individual or Corporate workspace pre-sets the client-type segmenter; in the All workspace a user can still split any metric by client type. Like every filter it only narrows within the viewer's permission.
- **Saved views power scheduling** — a saved view *is* the unit a scheduled report delivers (§3.9), so "email me my Monday Canada-funnel" is one configuration.
- **Filters are scope-safe** — a filter can only ever *narrow* within what the viewer's permission already allows; it can never widen a `view.own` user to firm-wide.

**Key screens.** *Filter bar* (sticky, all dashboards), *saved-views manager* (mine / firm-shared).

**Data flow.** Filter change → filter-hash → cache lookup keyed by `(firm_id, permission-scope, filter-hash)` → miss falls to read-replica aggregate query → render; save view → persist `SavedFilterView` (firm-scoped).

#### 3.8 Drill-Through to Records — "a number is never a dead-end"

**How it works.** Every metric tile, funnel segment, chart point, and table row is **clickable to the underlying records**: a funnel stage → that filtered list of leads in AG-2; an overdue-ageing bucket → those overdue invoices in AG-6; a stage-duration outlier → those cases in AG-7; an at-risk deadline → that case in AG-7. The drill carries the **exact filter + segment** behind the number, so the list the user lands on **reconciles to the figure they clicked**.

**World-class behaviour.**
- **Reconciliation guarantee** — the drilled list count equals the reported number (within the cache's stated staleness window, §11), so the firm *trusts* the dashboard.
- **Permission-honest** — drill-through lands in the operational module, which **re-applies its own record-level permission** — a user can never reach, via a drill link, a record they couldn't open directly (no privilege escalation through a chart).
- **Round-trip** — from a number to the record to action (call, chase, fix) in two clicks.

**Key screens.** Every widget is a drill source; the destination is the operational module's filtered list/detail (AG-2/6/7/12), not a Reporter-owned screen.

**Data flow.** Click → resolve metric's `drillTarget` + the widget's filter → navigate to the operational list with that filter applied → **target module re-enforces permission + firm_id** → list renders (reconciles to the metric).

#### 3.9 Scheduled Reports (email via Mailer) — "the report comes to you"

**How it works.** A user configures a **`ReportSchedule`**: pick a dashboard or saved view, a **cadence** (daily / weekly / monthly, with day/time **in the firm timezone**), **recipients** (self, named users, or a role), a **format** (in-email summary + attached PDF/XLSX), and a **locale**. The **Scheduler** (cron) enqueues the run; a worker renders the report **as the schedule's owner** (so it carries the owner's permission scope — a rep's scheduled report contains only the rep's data), shows money as one total per currency, and **Mailer** delivers it.

**World-class behaviour.**
- **Rendered with the owner's scope, not the recipient's** — the report's data scope is fixed to whoever created the schedule (and is permission-checked at *each* run, so a later-revoked permission stops including data) — preventing a low-privilege recipient from receiving high-privilege data, and preventing data leaking if roles change.
- **Timezone- and locale-correct** — "every Monday 8am" means the *firm's* Monday 8am; the email and attachment render in the configured locale.
- **Async & resilient** — runs on the queue; a failed render/send is retried and surfaces a Notification, never silently lost; idempotent per (schedule, run-date) so a redelivery doesn't double-send.
- **Audited egress** — every scheduled send is audited (PII leaves the system by email), and money obeys the never-sum-raw rule. *(changed v1.7 — AG7-D10)* Personal data is never masked in a scheduled report; it is governed by the schedule owner's permission scope. Passport and financial numbers are never put into the content of the email.

**Key screens.** *Schedule manager* (create/edit/pause, recipients, cadence, format, locale, next-run-in-firm-timezone), *schedule history* (last runs + status).

**Data flow.** Scheduler cron → enqueue run → worker renders dashboard/view **as schedule owner** (permission re-checked, money per currency, locale-applied) → PDF/XLSX built async → Mailer sends → AuditLog (actor=owner, recipients, scope) → Notification on failure.

#### 3.10 Export (CSV/XLSX, permissioned, audited) — "get the numbers out, safely"

**How it works.** Any dashboard, widget, or drilled list exports to **CSV and Excel (XLSX)**:
- **What you see is what you export** — the export honours the *exact* current filter, and segmentation; a dashboard export emits a **sheet per table/widget**.
- **Permission-scoped** — a `view.own` user exports only their own slice; export can **never widen** what the viewer may see.
- **No masking** *(changed v1.7 — AG7-D10)* — Personal data is never masked in reports or exports; whoever may see a report sees the data in full. Export is governed only by `agent/report:export` and is audited. A Restricted custom field is never put in a scheduled-report email; on screen it shows normally. Custom fields are not report filters (FIELD-STANDARD C4).
- **Money obeys the multi-currency rule** *(changed 22 Oct — AG04-D20, R18)* — an export shows one total per currency, and each detail row carries its own currency; an export **never emits a mixed-currency total** and never converts (BR-4).
- **Async for large sets** — built on the queue and delivered as a downloadable artifact; never an unbounded in-memory build.
- **Money-record exports are AG-06's** *(new 25 Oct — MS-D21(15))* — the per-period CSVs of invoices, payments, refunds, credit notes, write-offs and the trust ledger are specified and kept in AG-06 (AG-14-39). This export does not carry the trust ledger.

**World-class behaviour.**
- **Audited data-egress** — every export writes an audit entry (actor, scope, filter, row count, timestamp), because a bulk export is a PII-egress event a regulated firm must be able to account for.
- **Locale-aware headers** — column labels render in the firm/user locale.
- **No silent truncation** — a too-large export is chunked/streamed, not capped without notice.

**Key screens.** *Export control* on every dashboard/widget/list (format CSV/XLSX, "current filter" confirmation, async progress + download), *export history* (audit, manager).

**Data flow.** Export request → resolve permission + firm_id + filter scope (never widens) → async job builds CSV/XLSX (money per currency, never converted; personal data in full) → downloadable artifact → **AuditLog** (actor, scope, row count).

#### 3.11 The Aggregation Engine, Rollups & Currency — "fast and correct at a million rows"

**How it works (the performance heart of the module).**
- **Materialized rollups + counters.** For each analytics domain (sales, delivery, financial, productivity, compliance) the engine maintains firm-scoped, **time-bucketed** aggregate tables (e.g. per `firm_id` × day × stage × country × currency — the `country` key is a constant within a firm and is carried so the platform can compare countries *across* firms in SA-9, never to segment inside one, FD-68) plus fast **counters** for headline tiles. These are **maintained incrementally** on the Bull queue as domain events arrive, and **reconciled nightly** against the source so a missed event self-corrects within a day.
- **Read off aggregates + cache + replica.** Dashboards/exports/schedules read the **rollups** (off the **read replica**), fronted by a **Redis cache** keyed by `(firm_id, permission-scope, metric, filter-hash)`. The hot read path **never scans raw operational tables** and **never aggregates per-row in app memory** (the explicit replacement for `salesPerformance()`).
- **Rollups keyed by currency** *(changed 22 Oct — AG04-D20, R18).* Money rollups store each amount in its own currency, with the currency as a key of the rollup. The engine **never converts, sums or compares amounts across currencies** (BR-4, R18). A report reads one total per currency, so it does not change when exchange rates move.
- **Cache-invalidation contract.** Domain events (`prospect.*`, `case.*`, `invoice.*`, `task.*`, deadline events, and the document events `document.status.changed` and `document.received`, AG-9-75) **evict the affected firm's** rollup-cache keys (targeted eviction, not a global flush); a short TTL (≤ 60s) is a safety net even absent an event. Dashboards may lag real-time by the TTL; **drill-through lists are always live** (served from the operational module, never the stale aggregate).

**World-class behaviour.**
- **Scales to a 100k → 1M-record tenant** with sub-second dashboards because reads hit aggregates, not raw tables.
- **Correct money by construction** — no report can ever emit a mixed-currency raw sum.
- **Self-healing** — nightly reconciliation means a dropped event degrades a number for hours, not forever.

**Key screens.** None user-facing (this is the engine); its health surfaces to platform ops (rollup freshness, reconciliation status).

**Data flow.** Domain event → rollup worker updates the affected aggregate (money added to its own currency's total) → evicts affected cache keys → nightly job reconciles aggregates vs source. Read: dashboard → cache → (miss) read-replica aggregate query → render.


#### 3.12 Where Reports lives and what the plan controls *(new v1.11 — SA3-D19, SA3-D10)*

**Reports is a left-menu module** of the firm app (SA-03 §3.3 feature #19, `research/reports`). Today the only reports route sits under Prospects (`pipeline/prospects/:segment/reports` in the frontend); it moves under the Reports module. *(Added v1.18 — AG02-D35: the Reports module's "Sales" section is the same report as Sales › Sales reports in the Sales module, with one definition and one build; the report key scopes it the same way in both places, §3.1.)*

| Plan feature | Covers | Intended placement |
|---|---|---|
| **Reports** (module feature) | Sales / pipeline, case / delivery, financial, productivity and compliance analytics (§3.1 – §3.5), role dashboards (§3.6), filters and segmentation (§3.7, without saving), drill-through (§3.8) | Every plan |
| **Advanced reports** (extra) | Saved views (§3.7), scheduled reports (§3.9), export to CSV/XLSX (§3.10) | Sellable |

With Advanced reports off, the save, schedule and export controls are shown **locked** with an upgrade prompt (SA3-D16), and the server refuses them with `403 FEATURE_NOT_ENTITLED`. Permissions are unchanged: a user still needs `agent/report:view.own` / `view.all`, and `agent/report:export` to export. The firm's full data download (SA3-E1) is separate and always available.

*(Changed 21 Oct — AG02-D15(3))* **Lead and prospect list export and saved list views are on every plan.** They belong to the AG-02 lead and prospect lists (AG-2-49a, AG-2-23), not to Advanced reports. Advanced reports covers saved views, schedules and exports of the Reports module only.

---

### 4. Detailed Functional Requirements

Numbered `AG-14-x`, granular, covering every function in §3.

**Architecture & engine**
- **AG-14-1.** The Reporter SHALL read from operational-module **aggregates** and SHALL NOT write to operational tables; reporting is a strict read/aggregate layer.
- **AG-14-2.** The system SHALL maintain firm-scoped, time-bucketed **materialized rollups + counters** per analytics domain (sales, delivery, financial, productivity, compliance), updated **incrementally** off domain events on the queue and **reconciled** against the source on a nightly job.
- **AG-14-3.** Every dashboard/report/export read SHALL be served from rollups/cache off the **read replica** and SHALL NOT perform a full-table scan of, or per-row in-memory aggregation over, raw operational tables (explicitly replacing `salesPerformance()`).
- **AG-14-4.** Metrics SHALL be declared as **`MetricDefinition`** data (source rollup, aggregation, money treatment, drill target); adding a metric/dashboard tile is configuration, not bespoke controller code.

**Sales / pipeline (§3.1)**
*(Changed 21 Oct — AG02-D10(7).)* Every sales number below is defined in AG-2-87 (AG-02). AG-14 shows it and SHALL NOT define it a second way.
- **AG-14-5.** The Reporter SHALL show the **lead and funnel** numbers of AG-2-87: leads added, leads by source and by ad campaign, unassigned leads waiting, stage counts, engage rate and win rate, days to become a client, time in stage (bottleneck), lost by reason, and time to first reply (AG-2-87 rules 3 to 8, 10 to 12). It SHALL also show **how clients were won**: the count by `wonVia`, "converted before signing" and "days to sign" (AG-2-87 rule 17; AG02-D2(2)).
- **AG-14-6.** The Reporter SHALL show **collected revenue per source and per person**, credited to the client's original prospect (`ClientFile.originProspectId`) and through it to the lead's source and the credited sales user (AG-2-87 rule 14; AG02-D10(7), AG02-D14(11)). Revenue per ad campaign is Release 2.
- **AG-14-7.** The Reporter SHALL show the **per-person table** of AG-2-87 rule 13 (leads and prospects owned, prospects engaged and won, calls logged and connected, pipeline value per currency), one row per person and never ranked, including inactive and deleted users who had activity in the period (AG-14-31). There is no leaderboard (AG02-D14(9), R19).
- **AG-14-35** *(new 21 Oct — AG04-S2, AG04-D3, AG04-D8)*. The Reporter SHALL show AG-04's **booking figures** in the Sales section: consult volume, show-rate, no-show rate and paid-consult revenue per currency, never added across currencies. *(changed 25 Oct — MS-D15)* Paid-consult revenue SHALL count at Attended, not at booking. Show-rate and no-show rate SHALL count only attendance the host recorded (AG04-D3). The definitions are AG-04's (AG-04 v2.1, booking figures). Booking counts SHALL be scoped by AG-14's dashboard keys, like every other Sales figure; paid-consult revenue SHALL need `agent/report:view-financial`. No booking dashboard and no booking key exist (`agent/booking-analytics:view` is withdrawn, AG04-D8).
- **AG-14-8.** **Release 2 — not in Release 1** (R19, AG02-D14(9), AG-2-87 rule 15). Weighted forecast, commit and best case, quota and win probability per stage are not built. Expected close date and stage history are still stored by AG-02.

**Case / delivery (§3.2)**
- **AG-14-9.** The Reporter SHALL provide **case load** by status/stage/service/program/office/officer, and new-vs-closed trend (country is a firm-wide constant, FD-68). *(changed 25 Oct — MS-D16(6))* "Service" is the firm's Services list; firm-service cases (no programme) SHALL be counted and grouped under their Service like any other case (AG-14-38). *(changed 16 Nov — BUILD-7)* A firm-service case marked Done counts as closed with outcome Completed; it has no target filing date, so it shows as "No target" in AG-14-11. *(changed 16 Nov — SA1B-D124)* A case counts once in case counts; each filing counts once in programme counts. *(changed 25 Nov — SA1B-D63, KO)* "Stage" in the case-load cut means the delivery stage (as AG-14-10), not a route stage of a multi-stage programme. *(changed 25 Nov — SA1B-D159, SA1B-D172)* Closed cases are counted by how they closed (AG-07 close outcome), and two outcomes added in AG-07 are named: **Representation ended** (the firm's representation stopped while the application kept its true status; SA1B-D159) and **Opened by mistake** (a case with history closed because it should not have been opened; SA1B-D172). A case closed this way shows its outcome in the drill-through list; it is never shown as withdrawn.
- **AG-14-10.** The Reporter SHALL provide **stage durations** (avg/median per delivery stage) with the slowest stage flagged.
- **AG-14-11.** *(changed v1.15 — AG14-D3)* The Reporter SHALL provide **on-time %** = filings submitted on or before the case's target filing date (AG-7-91), and the **past-target list** = open cases past their target plus filings submitted after it. A case with no target filing date shows as "No target" and is not counted. The word "SLA" is not used.
- **AG-14-12.** *(changed v1.15 — AG14-D3; changed v1.20 — AG14-D5, SA1B-D223)* The Reporter SHALL provide **deficiency** measured from AG-07's readiness warnings: the **number raised**; **Filings submitted with Submit anyway**, the count and share of filings recorded as submitted where at least one red line was clicked through, with a click-through to those filings; and the **time to fix**, the time from a red line appearing to its clearing. A red line is any item on the list of AG-07 AG-7-31 rule 4a, for example an edition IRCC no longer accepts, a document too old or expired, an LMIA red line or a "Can't check" item. The measure reads the recorded Submit anyway clicks (who, when, item; SA1B-D218, SA1B-D219, AG17-D92); nothing new is captured. It shows on the Reports screen only; nothing is pushed (AG14-D5). The Reporter SHALL provide **Time to submit / time to decision** as opened to submitted, submitted to decision, and total, compared by month opened. This is the firm's own timing, never IRCC's processing time (SA1B-D223). There are no stage SLA breaches.

**Financial (§3.3)**
- **AG-14-13.** *(changed 25 Oct — MS-D20(15), MS-D16(6))* The Reporter SHALL provide **fees billed and fees collected** by period and by **service/program/office**, trended. Fees collected SHALL count an invoice's money when the client pays it or when it is paid from trust; money received into trust SHALL NOT be counted as fees (AG-14-36). Grouping by service is AG-14-38.
- **AG-14-14.** *(changed 25 Oct — MS-D21(9))* The Reporter SHALL provide **overdue ageing** (current / 1–30 / 31–60 / 61–90 / 90+ days past the due date), the **overdue total** and **overdue by client**, per currency. This is the only overdue-ageing report in the product: AG-06 keeps the collections list and statements and holds no ageing report (MS-D21(9)). Ageing counts issued invoices with a balance that are not written off; a disputed invoice (AG-06, MS-D12(5)) stays in the ageing and is marked "Disputed" (MS-D24).
- **AG-14-15.** *(changed 22 Oct — AG04-D20, R18)* All financial figures SHALL be shown as **one total per currency**, for example "Collected this month: CAD 42,000 · USD 3,500", with drill-down showing each invoice and payment in its own currency; the system SHALL **never convert and never sum amounts across differing currencies** (BR-4, R18). Amounts SHALL be presented in **major units with explicit currency** (never raw minor-unit integers).
- **AG-14-36** *(new 25 Oct — MS-D20(15), MS-D11(4))* **Trust received apart from fees.** The financial dashboard SHALL show **Trust received** as its own figure, apart from **Fees collected**, per currency: money clients paid into trust through deposit requests, trust requests and paid consults at booking (AG-06). Trust received SHALL NOT be added to Fees collected or Fees billed. An invoice counts in Fees collected when it is paid by the client or paid from trust. The dashboard SHALL also show **Written off** per period and currency. Refunds and credit notes reduce the figures they reverse (MS-D24). Uses `agent/report:view-financial` like every money figure here; no new key is proposed. Not a trust ledger: balances, receipts and the monthly check are AG-06's. "In transit (card payouts not yet in the bank)" and "Cleared" belong to the monthly check and the receipts, not to fees (MS-D23(2)(3); rule in AG-06).
- **AG-14-37** *(new 25 Oct — MS-D21(9))* **Tax collected report.** The Reporter SHALL provide a report **Tax collected**: for a chosen period, the tax charged on the firm's invoices, per tax name (as set under AG-16 Getting paid) and per currency, with drill-through to the invoices. Government-fee lines carry no tax (MS-D21(17)) and so add nothing. The report is for the firm and its accountant to prepare a tax return; ExpatReady does not file or say what is owed. Uses `agent/report:view-financial`. Which date puts an invoice in a period (issue date or payment date) and whether credit notes are deducted are §13 Q10; they are the firm's accountant's call, not a product decision (MS-D21(9)).
- **AG-14-38** *(new 25 Oct — MS-D16(6), MS-D18)* **Group by Service.** The service filter and the "by service" groupings (AG-14-9, AG-14-13, §3.7 filter bar) SHALL use the firm's Services list (AG-16 Settings → Services; list owned by AG-02). A **firm-service case** (AG-07) has no programme and SHALL be counted under its Service in case load and in fees. An invoice line that carries no Service is counted in a group named "No service" (MS-D24).
- **AG-14-39** *(new 25 Oct — MS-D21(15); pointer)* **Exports of money records.** One CSV each per period for invoices, payments, refunds, credit notes, write-offs and the trust ledger is AG-06's (home AG-06; MS-D21(15)). AG-14's export (§3.10) is for dashboards and lists and SHALL NOT carry the trust ledger. AG-14 adds no control and no key for them.

**Productivity (§3.4)**
- **AG-14-16.** The Reporter SHALL provide **workload per rep/officer** (open leads/cases/tasks), **task throughput** (created/completed/overdue/on-time %), **call volume**, and **time logged** (where tracked), with over/under-load flags against a configurable target. *(changed v1.15 — AG14-D1: **Release 2** — the workload target and the over/under-load flags are not built in Release 1; the workload counts stay. "Overdue by person" stays Release 1, AG-13-68.)* Workload shows **active users only plus an "Unassigned" row**; inactive users are not listed there (AG-14-31; AG1-D11).

**Compliance (§3.5)**
- **AG-14-17.** The Reporter SHALL provide **deadline adherence %**, the **upcoming deadline** horizon and list — with at-risk items only where the firm has switched at-risk marks on (AG-16-32) — **past-target** trends *(changed v1.15 — AG14-D3: "SLA-breach" dropped; deadline adherence = government-step deadlines met)*, and **audit-event volume** — `firm_id`-scoped, drill-through to the case/record.

**Dashboards, filters, drill-through (§3.6–3.8)**
- **AG-14-18.** **Release 2 — not in Release 1** *(changed v1.15 — AG14-D1; R19 replaces the six role dashboards with one dashboard whose sections show by permission)*. The system SHALL ship **seeded role-default dashboards** (Owner, Case Manager, Rep, Case Officer, Billing / Finance, Compliance) *(role names changed v1.8 — SA6-D5)* as widget layouts bound to metric definitions.
- **AG-14-19.** Each dashboard SHALL be scoped by the **viewer's record-level permission** server-side (`view.own` → own records only; `view.all` → firm), rendering the *same* widgets at a different scope; the client SHALL NOT be trusted to scope. *(changed v1.8 — SA6-D1, SA6-D6)* The scope SHALL be the viewer's client / case / prospect / task visibility (§3.6): the figures' scope SHALL be set by `agent/report:view.own` / `view.all` / `view-financial` (SA6-D1 defaults: `view.own` on all six starter roles; `view.all` on Owner, Admin and Case Manager only; Billing / Finance firm-wide financial via `view-financial`), and no list row or drill-through may include a record the viewer cannot open from its own module. *(changed v1.9 — SA6-D1)* *(AG14-D2, v1.15: the report key decides who sees firm-wide figures — `agent/report:view.all` (Owner, Admin, Case Manager by default); every role sees its own figures with `agent/report:view.own`; a firm widens it on a copied role. "Mine" equals the list filtered to mine; "Everyone" equals the whole list, for `view.all` holders. `agent/prospect:view-dashboard` is not added.)*
- **AG-14-20.** A shared **filter bar** (date range, rep/officer/team, office, service/program, source/campaign, status/stage, **client type (Individual / Corporate)** — no country facet, FD-68) SHALL re-query aggregates/cache, never raw rows, and SHALL only ever **narrow within** the viewer's permitted scope (never widen). *(changed v1.5 — AG17-D6)*
- **AG-14-21.** Users SHALL **save named views** (filter + dashboard + segmentation); managers MAY publish **firm-shared** views.
- **AG-14-22.** Every metric/segment/row SHALL be **drill-through** to the underlying operational list/detail, carrying the exact filter; the target module SHALL **re-enforce its own permission + firm_id** (no escalation via drill); the drilled list SHALL reconcile to the metric within the cache staleness window.

**Scheduled reports (§3.9)**
- **AG-14-23.** Users SHALL configure **`ReportSchedule`** (dashboard/view, cadence daily/weekly/monthly at a day/time **in firm timezone**, recipients self/users/role, format in-email + PDF/XLSX, locale).
- **AG-14-24.** *(changed v1.15 — AG14-D1: **report recipients by role are Release 2**; Release 1 schedules go to oneself and named colleagues, AG-14-23.)* A scheduled report SHALL be rendered **with the schedule owner's permission scope** (re-checked at each run; a revoked permission stops including that data) and showing money as one total per currency (never converted), delivered via **Mailer**, **audited** (actor=owner, recipients, scope), and **idempotent** per (schedule, run-date); failures retry and raise a Notification (never silently lost). *(changed v1.7 — AG7-D10)* A scheduled report SHALL NOT be masked; it carries the owner's permission scope in full, but passport and financial numbers SHALL NOT be put into the content of the email.

**Export (§3.10)**
- **AG-14-25.** Any dashboard/widget/list SHALL export to **CSV and XLSX**, honouring the exact current filter and segmentation (a dashboard export = a sheet per table).
- **AG-14-26.** Export SHALL be **permission-scoped** (`view.own` exports only own slice; never widens), **not masked** (governed only by `agent/report:export`) *(changed v1.7 — AG7-D10)*, **money per currency** (one total per currency, never a mixed-currency total, never converted), **async** for large sets (no unbounded in-memory build), and **audited** (actor, scope, filter, row count).

**Multi-currency / FX (cross-cutting)**
- **AG-14-27.** *(changed 22 Oct — AG04-D20, R18)* Every money figure SHALL be shown as one total per currency, never summed across currencies and never converted (R18 owns the rule; BR-4). Release 1 supports only CAD and USD, so a figure has **at most two totals** (X-6) *(changed 22 Oct — X-6)*. Money rollups SHALL be keyed by currency. A chart of money SHALL show one series per currency (CAD, USD); there is no currency picker *(changed 22 Oct — X-6)*. The firm has no reporting currency and no exchange-rate setting.

**Cross-cutting discipline**
- **AG-14-28.** Every read/list/dashboard/export SHALL be **paginated/streamed** and **`firm_id`-scoped under RLS**; no endpoint SHALL return an unbounded set.
- **AG-14-29.** Sensitive actions (**export**, **scheduled-report send**, **schedule create/edit**, **shared-view publish**) SHALL be **audited** (actor, target, scope, before/after where applicable).
- **AG-14-30.** All input (filters, schedule config, export params, view definitions) SHALL be validated by **schema** (Zod/class-validator), rejecting early with a localised message; never persist/act on validation failure.

**Individual / Corporate workspace (from AG-17, v1.5)** *(changed batch 5 (30 Nov) — AG17-D86; was "view")*
- **AG-14-32.** Dashboards and reports SHALL follow the user's **Individual / Corporate workspace**: each shows the figures of the selected workspace. Users who are **Owners or Admins** SHALL also be able to select an **All** workspace combining both *(changed batch 5 (30 Nov) — AG17-D88)*; the workspace SHALL NOT widen the viewer's record-level permission (AG-14-19). The user's last workspace is remembered; first use starts in Individual. *(new v1.5 — AG17-D6, AG17-D23a)* A lead has no Individual / Corporate type, so lead figures (leads added, unassigned leads waiting) show in every workspace. *(changed 21 Oct — AG02-D0(S1))* *(changed batch 5 (30 Nov) — AG17-D86; was "view")*
- **AG-14-33.** Every dashboard and report SHALL offer a **client-type segmenter** (Individual / Corporate) alongside rep, program, office and source; each rollup carries the file's client type so the split needs no raw-table scan (AG-14-3). *(new v1.5 — AG17-D6)* A lead's rollup carries the value "none", because a lead has no type. *(changed 21 Oct — AG02-D0(S1))*
- **AG-14-34.** **Release 2 — not in Release 1** (AG17-D38, AG17-D51). The **corporate dashboard** SHALL be built from the `MetricDefinition`s below, each bound to a dashboard widget, not a bespoke query; AG-17-56 is the source. In Release 1 corporate work is seen through the LMIA board and its saved filters (AG-17). *(new v1.5 — AG17-D38, AG17-D51)*
  - Files per step · overdue items · ads ending this week (the end dates staff typed; no government minimum is read, AG17-D95) · files ready for sign-off · decisions awaited · validity running out · permits expiring.
  - Metric keys, rollups and drill targets (the LMIA board or a filtered file list) are set when it is built; no keys are reserved now.

**Staff leaving (from AG-01 v1.4)**
- **AG-14-31.** For any selected period, per-rep reports, the per-person table and rep filters SHALL include **every user who had activity in that period**, with deactivated users labelled "(Inactive) Name" and deleted users "(Deleted) Name", so that per-person figures add up to the firm total (AG1-D11, AG1-D1). Credit stays with whoever owned or closed the item at the time it closed; **there is no split credit** (BR-7 unchanged; BR-14). A user with no activity in the period is not listed. "Workload per rep/officer" (AG-14-16) is the exception: it shows current open work for **active users only**, plus an **"Unassigned"** row.

---

### 5. Business Rules & Logic

- **BR-1 (Tenant isolation absolute — reports never cross tenants).** Every aggregate, dashboard, schedule, and export is scoped to the caller's **`firm_id`** and enforced by **RLS**; a cross-tenant figure is a correctness *and* security defect, blocked by design. Cache keys include `firm_id` so one firm's cached number can never be served to another.
- **BR-2 (Viewer permission scopes the data, server-side).** *(changed v1.8 — SA6-D6; changed v1.9 — SA6-D1: the scope of figures is set by the report keys, `view.own` on all six starter roles and `view.all` on Owner, Admin and Case Manager only; list rows and drill-through follow the viewer's client / case / prospect / task visibility.)* The same dashboard renders firm-wide for `view.all` and own-only for `view.own`; the scope is computed on the server from the caller's permission, never from a client-supplied flag. A filter can narrow within that scope but **never widen** it.
- **BR-3 (Read/write separation).** The Reporter reads aggregates and never writes operational data; numbers come from rollups (incrementally maintained + nightly-reconciled), never from per-row in-memory aggregation on the request (the `salesPerformance()` anti-pattern).
- **BR-4 (Multi-currency — one total per currency, never converted).** *(Changed 22 Oct — AG04-D20, R18.)* Each amount carries its own currency, CAD or USD (X-6), so a money KPI has **at most two totals**. Any money KPI over deals, invoices or payments SHALL show **one total per currency**; **cross-currency sums and conversion are forbidden**, in every section including sales (pipeline value shows one total per currency, AG-2-87 rule 9). Rollups are keyed by currency and drill-down shows each item in its own currency. `Currency` is `CAD | USD` in Release 1 *(changed 22 Oct — X-6)*. R18 owns the rule.
- **BR-5 (Country scoping).** Every dashboard is scoped to the firm's **one** destination country (FD-68); there is no country filter or segmenter to offer, because there is nothing to choose between. Country is still **stamped** on every rollup row so the platform can compare countries *across* firms (Super Admin SA-9).
- **BR-6 (Timezone-correct buckets).** Date ranges, "this month," aging "as-of," on-time (AG14-D3), and overdue are computed in the **firm/office timezone** (DST-aware via the zone, not a fixed offset), not wall-clock UTC.
- **BR-7 (Attribution rule).** *(Changed 21 Oct — AG02-D14(11), AG02-D10(7).)* Collected-revenue attribution to a person or source = paid invoices of the client, credited to the client's original prospect (`ClientFile.originProspectId`), and through it to the lead's source and the credited sales user (AG-2-87 rule 14). The built `invoice.paid` payload is enough; AG-06 changes no event. The *mechanism* is DB-side rollups.
- **BR-8 (Drill-through is permission-honest).** A drill link lands in the operational module which re-applies its own record-level permission + firm_id; a user can never reach via a chart a record they couldn't open directly.
- **BR-9 (Export = audited egress).** Every export writes an immutable audit entry; export is permission-scoped (never widens) and personal data is never masked; money obeys BR-4. *(changed v1.7 — AG7-D10)*
- **BR-10 (Scheduled report scope = owner's, re-checked).** A scheduled report carries the **schedule owner's** permission scope, re-evaluated at each run (a revoked permission stops including that data), so a low-privilege recipient never receives high-privilege data.
- **BR-11 (Staleness contract).** Dashboard/aggregate figures may lag real-time by ≤ the cache TTL (≤ 60s) or until the invalidating event lands; **drill-through lists are always live**. The reconciliation guarantee (drilled count = reported number) holds within this window.
- **BR-12 (No fabricated numbers).** A metric with no underlying data renders an explicit **empty/zero state with context** ("no leads in range"), never a guessed or interpolated value; a metric whose source is unavailable shows "unavailable," not 0.
- **BR-13 (Source-of-truth fidelity).** The Reporter mirrors the operational modules' own truth (e.g. AG-2's BR-8 status/stage asymmetry — won via `status` `WON`, with `wonVia` saying how; lost/nurture via `stage.kind` — *changed 21 Oct, AG02-D2(2)*); it does not re-derive business state differently from the source.
- **BR-14 (Credit follows the closer; no split; inactive staff stay visible).** Credit for a closed item goes to whoever owned or closed it at close, exactly as BR-7 attributes it, and is never split between people. A later reassignment or departure never re-credits closed items. Reports for a period list everyone with activity in it, departed staff marked "(Inactive)" or "(Deleted)" (AG-14-31; AG1-D11).
- **BR-15 (Corporate metrics — what is deliberately left out).** The corporate dashboard and any corporate metric SHALL NOT include a **waived-warning** metric, **refusal analytics** (refusal counts or root causes), or **staff-monitoring** metrics (per-person activity or checking-up measures). These are lean cuts already decided in AG-17 (waived warnings stay inside the file, AG17-D46; no monitoring of people, AG17-D44, D46). Existing workload and productivity analytics (§3.4) are unchanged. *(new v1.5)* One count on the Reports screen takes in LMIA files too: "Filings submitted with Submit anyway" (AG-14-12; AG14-D5 names the LMIA red line). It counts filings and links to them, with no table by person, and the Release 2 corporate dashboard does not show it.
- **BR-16 (Workspace is a display scope, not a permission).** The Individual / Corporate workspace and the All workspace choose which client types are shown; BR-2 (viewer permission, server-side) still decides which records. The workspace is part of the cache key. *(new v1.5 — AG17-D6)* *(changed batch 5 (30 Nov) — AG17-D86; was "view")*

---

### 6. States & Lifecycle

The Reporter has few *entity* lifecycles (it is mostly read), but three artifacts have meaningful states.

**Rollup aggregate state.**
```
  STALE ──event/worker──► FRESH ──(>TTL or new event)──► STALE ──nightly reconcile──► RECONCILED(FRESH)
```
- A rollup is `FRESH` after its worker applies an event; it becomes `STALE` after the TTL or a new event; the nightly job moves any drifted rollup to `RECONCILED`. Reads tolerate `STALE` within the TTL (BR-11); drill-through bypasses rollups (always live).

**ReportSchedule lifecycle.**
```
  DRAFT ─activate─► ACTIVE ─run(success)─► ACTIVE(lastRun=ok)
                      │  └─run(fail)─► ACTIVE(lastRun=failed → retry + Notification)
                      ├─pause─► PAUSED ─resume─► ACTIVE
                      └─delete─► ARCHIVED
```
Each run is **idempotent per (schedule, run-date)**; a paused schedule does not run; an archived schedule is retained for audit.

**ExportJob lifecycle.**
```
  QUEUED ─worker─► RUNNING ─► COMPLETED(artifact + audit)
                              └─► FAILED(reason + Notification)
```
A completed artifact has a retention TTL; the audit entry is permanent.

---

### 7. Key Entities & Fields

> Names follow the rebuild's conventions (`firm_id` tenant key, RLS, polymorphic cross-cutting). Where current code differs, §12 maps it. The Reporter **owns** the entities below and **references** (read-only) the operational entities.

- **`MetricDefinition`** *(NEW)* — `id`, `firm_id?` (null = platform-seeded default, overridable per firm), `key` (e.g. `sales.conversion_rate`), `label` (bilingual), `domain` (SALES/DELIVERY/FINANCIAL/PRODUCTIVITY/COMPLIANCE), `sourceRollup`, `aggregation` (SUM/COUNT/AVG/MEDIAN/RATIO), `moneyTreatment` (NONE / PER_CURRENCY), `drillTarget` (module + filter template), `format` (NUMBER/PERCENT/MONEY/DURATION). Declares a metric as data. *(v1.5: the seven corporate dashboard tiles of AG-14-34 are Release 2 definitions; each file's `clientType` is a rollup dimension for the segmenter, AG-14-33.)*
- **`Dashboard`** *(NEW)* — `id`, `firm_id`, `name`, `roleTarget?` (OWNER/MANAGER/REP/OFFICER/ACCOUNTS/COMPLIANCE), `isDefault`, `layoutJson`, `ownerUserId?` (null = firm), `locale?`.
- **`DashboardWidget`** *(NEW)* — `id`, `dashboardId`, `metricKey` → MetricDefinition, `visual` (TILE/FUNNEL/LINE/BAR/TABLE/AGING), `position`, `filterScopeJson?`, `segmentBy?` (rep/program/office/source — FD-68 removed the country segmenter).
- **`RollupAggregate`** *(NEW — the read surface)* — `id`, `firm_id`, `domain`, `dimensionsJson` (e.g. `{day, stage, country, currency, ownerUserId, clientType}` — `country` is the firm's one country, stamped for the platform's cross-firm rollups, not a within-firm segmenter; FD-68), `measuresJson` (counts, and money sums that are **per currency, never converted**), `bucketDate`, `freshAt`, `reconciledAt`. Indexed on `(firm_id, domain, bucketDate)` + dimension keys.
- **`SavedFilterView`** *(shared with AG-2 pattern)* — `id`, `firm_id`, `ownerUserId?` (null = firm-shared), `name`, `dashboardId?`, `filterJson`, `segmentJson`.
- **`ReportSchedule`** *(NEW)* — `id`, `firm_id`, `ownerUserId` (scope source — BR-10), `dashboardId?`/`savedViewId?`, `cadence` (DAILY/WEEKLY/MONTHLY), `runAtLocal` (time-of-day in firm timezone + day-of-week/month), `recipientsJson` (self/users/role), `format` (PDF/XLSX/in-email), `locale`, `status` (DRAFT/ACTIVE/PAUSED/ARCHIVED), `lastRunAt`, `lastRunStatus`.
- **`ExportJob`** *(NEW)* — `id`, `firm_id`, `requestedByUserId`, `target` (dashboard/widget/list), `filterJson`, `format` (CSV/XLSX), `status` (QUEUED/RUNNING/COMPLETED/FAILED), `artifactRef?`, `rowCount?`, `createdAt`. *(`masked` field removed — AG7-D10.)* An `AUDIT_LOG` row is written on every export (BR-9).
- **Firm config (referenced, owned by AG-1):** the firm's default currency (AG01-9; not used by reports — X-6), firm/office **timezone** + **business-hours** profile (drives BR-6), the firm's **one entitled country** (drives BR-5, FD-68).
- **Read-only operational references (source of truth, NOT redefined here):** `Prospect`/`PipelineStage` (AG-2), `Case`/case stages + deficiencies (AG-7/8), `Invoice`/`Payment` (AG-6), `Task`/`Call`/`TimeEntry` (AG-13), `Deadline` (Minder, AG-11) / `Reminder` (AG-13). The Reporter reads aggregates derived from these via events.
- **Cross-cutting (Part 2, attached via `(entityType, entityId)`):** `AuditLog` (export/schedule — BR-9; changed v1.7 — AG7-D10), **`Notification` + `NotificationPreference`** (schedule/export failure). Not redefined — attached per the polymorphic doctrine.

---

### 8. User Stories + Acceptance Criteria

> Given/When/Then. These become the QA agent's test cases.

**US-1 — Owner: one cross-domain dashboard, one total per currency.** *(changed 22 Oct — AG04-D20, R18)*
*As an Owner, I want revenue, pipeline, AR, case load, and compliance risk on one screen, per currency, so I can run the firm fast.*
- **Given** the firm has CAD and USD invoices, **When** I open the Owner dashboard, **Then** every money tile shows one total per currency (for example "CAD 42,000 · USD 3,500"), at most two (X-6), **no cross-currency sum and no conversion** is performed, and no exchange rate is used or disclosed. *(changed 22 Oct — AG04-D20, R18)*
- **Given** I change the program filter to "Study Permit," **When** the dashboard refreshes, **Then** all tiles re-scope to that program from the cached aggregates (no raw-table scan) and the figures reconcile to a drill-through. *(The former country-filter acceptance test is WITHDRAWN by FD-68 — there is no second country to filter to.)*

**US-2 — Rep: my dashboard shows only my data.**
*As a Sales Rep with `view.own`, I want my conversion, pipeline and call volume — only mine.*
- **Given** I hold `view.own` (not `view.all`), **When** I open the sales dashboard, **Then** every metric is computed **server-side over my leads only**, and no firm-wide figure is reachable (the cache key is permission-scoped).
- **Given** I apply a date filter, **When** it re-queries, **Then** the filter narrows within my own scope and cannot widen me to firm-wide.

**US-3 — Case Manager: find where cases stall.** *(role name changed v1.8 — SA6-D5)*
- **Given** the delivery dashboard, **When** it loads, **Then** I see stage durations with the slowest stage flagged, on-time %, and the past-target list — each drill-through to the affected cases.
- **Given** I click a stage-duration outlier, **When** the drill opens, **Then** I land on the AG-7 case list filtered to exactly those cases, the count reconciles to the metric, and the case list **re-applies its own permission** (I cannot see a case I couldn't open directly).

**US-4 — Billing / Finance: overdue ageing that drives collections.** *(role name changed v1.8 — SA6-D5)*
- **Given** open invoices in CAD and USD, **When** I open the financial dashboard, **Then** each overdue-ageing bucket and the overdue-by-client list show one total per currency, drill-down shows each invoice **in its own currency**, and aging is computed against `dueDate` in the firm timezone. *(changed 22 Oct — AG04-D20, R18)*
- **Given** invoices in CAD and USD only (Release 1 supports no other currency, X-6), **When** the totals render, **Then** CAD and USD each appear as their own total, neither is converted into or added to the other, and no third total is ever shown. *(changed 22 Oct — X-6)*

**US-5 — Compliance: prove deadline adherence.**
- **Given** the compliance dashboard, **When** it loads, **Then** I see deadline-adherence %, the upcoming deadline list (at-risk items only where the firm has switched at-risk marks on, AG-16-32), and past-target trend, all `firm_id`-scoped, drill-through to the case.
- **Given** I export the adherence report, **When** it completes, **Then** an audit entry records actor/scope/row-count and the export is tenant-scoped.

**US-6 — Scheduled report arrives with the right scope.**
*As a Case Manager, I want a weekly Monday report emailed automatically.*
- **Given** I create a `ReportSchedule` (weekly, Monday 08:00 firm-timezone, recipients = me + a rep, PDF, locale fr-CA), **When** Monday 08:00 firm-time arrives, **Then** the report renders **with my (owner) permission scope**, money as one total per currency, in French, and Mailer delivers it; the send is audited.
- **Given** my `view.all` permission is revoked before the next run, **When** the schedule runs, **Then** it re-checks permission and the report no longer includes firm-wide data (it degrades to my then-current scope), and a redelivered run does not double-send (idempotent per run-date).

**US-7 — Export is permission-scoped and audited.** *(changed v1.7 — AG7-D10)*
- **Given** I hold `report:export`, **When** I export a leads-based widget, **Then** I receive a tenant-scoped file with personal data in full, the job runs async for a large set, money is one total per currency (no mixed-currency total, no conversion), and an audit entry records actor/filter/row-count.
- *(withdrawn v1.7 — AG7-D10)* Unmasked-export scenario.

**US-8 — The dashboard never scans raw tables (performance).**
- **Given** a tenant with ~1M leads/invoices, **When** I open any dashboard, **Then** it is served from **rollups/cache off the read replica** (p95 ≤ 300 ms), and **no full-table scan or per-row in-memory aggregation** runs on the request (replacing the legacy `salesPerformance()` path).

**US-9 — A number is never a dead-end.**
- **Given** any metric tile/funnel segment/table row, **When** I click it, **Then** I drill to the underlying operational list carrying the exact filter, and the list count **reconciles** to the number I clicked (within the staleness window).

**US-10 — Revenue per source and per person, to paying clients.** *(changed 21 Oct — AG02-D10(7), AG02-D14(11))*
- **Given** Client B became client CL-00001 from prospect P-00017, whose lead came from source Meta lead ad and was won by Client C, **When** an invoice of Client B's is paid, **Then** the collected revenue counts under source Meta lead ad and under Client C, credited through `ClientFile.originProspectId`, one total per currency. Revenue per ad campaign is not shown in Release 1.

**US-13 — How clients were won.** *(new 21 Oct — AG02-D2(2))*
- **Given** Pine Bakery's prospect P-00018 is WON by Convert to client and Client T signs the retainer 7 days later, **When** I open the Sales section, **Then** it counts under `wonVia` manual and in "Converted before signing", and its "days to sign" is 7.
- **Given** a WON is cleared by Undo convert, **When** the figures refresh, **Then** it is in no WON count.

**US-11 — Dashboards follow the workspace; owners can see All.** *(AG17-D6)* *(changed batch 5 (30 Nov) — AG17-D86; was "view")*
- **Given** I am in the Individual workspace, **When** I open the dashboard, **Then** every tile counts individual clients, prospects and cases only; **When** I switch to the Corporate workspace in Release 1, **Then** there is no corporate dashboard until Release 2; corporate work is seen on the LMIA board and its saved filters (AG-17).
- **Given** I am an Owner or Admin *(changed batch 5 (30 Nov) — AG17-D88)*, **When** I pick the All workspace, **Then** the tiles combine both client types; **Given** I hold `view.own`, **Then** the All workspace still shows only my own records.

**US-12 — Split any metric by client type.** *(AG17-D6)*
- **Given** I am in the All workspace, **When** I segment the sales funnel by client type, **Then** the funnel splits into Individual and Corporate, the two parts add up to the All figure, and each part drills through to its list.

**US-14 — Trust received, tax collected and overdue ageing.** *(new 25 Oct — AG-14-14, AG-14-36 – AG-14-38; MS-D20(15), MS-D21(9), MS-D16(6))*
- **Given** Client B paid CAD 1,000 into trust on 3 Nov and Client C billed CAD 600 of fees to him from trust on 20 Nov, **When** Client L opens the financial dashboard for November, **Then** Trust received shows CAD 1,000 and Fees collected shows CAD 600; the CAD 1,000 is not in Fees collected.
- **Given** Maple invoiced in CAD and USD, **When** Client L opens Tax collected for November, **Then** she sees one total per tax name for CAD and one for USD, never added, and each total drills to its invoices.
- **Given** an invoice for Client B is 40 days past due with CAD 800 owing, **When** Client F opens overdue ageing, **Then** the CAD 800 is in the 31–60 bucket and under Client B in overdue by client; AG-06 shows no second ageing report.
- **Given** Maple has a firm-service case "Résumé review" for Client B, **When** Client L groups fees by Service, **Then** the case's fees show under "Résumé review" with no programme.
- **Given** Client B's CAD 150 consult was paid at booking and marked Attended on 12 Nov, **Then** paid-consult revenue counts on 12 Nov, and the CAD 150 paid at booking shows in Trust received on the booking date.

---

### 9. Edge Cases & Validations

- **Cross-tenant attempt** → any read/export/schedule scoped by `firm_id` under RLS; a forged firm id or a cache-key collision can never surface another firm's number (BR-1). Cache keys include `firm_id` + permission-scope.
- **`view.own` user requesting a firm-wide figure** → server computes over own records regardless of any client flag; a filter cannot widen scope (BR-2).
- **Mixed-currency total** → each currency is totalled on its own; amounts are never converted and never added across currencies (BR-4, R18).
- **Money stored in minor units (current code)** → the Reporter presents major units with explicit currency; it never emits raw integer cents/paise.
- **Timezone / DST boundary** → "this month," aging "as-of," on-time, and overdue computed in the firm zone (DST-aware); a report run at a DST transition uses the zone, not a fixed offset (BR-6).
- **Stale aggregate vs live drill** → dashboard may lag ≤ TTL; the drilled list is live; reconciliation holds within the window (BR-11). A user drilling immediately after a change sees the live record even if the tile hasn't re-aggregated yet.
- **Dropped/duplicated domain event** → incremental rollup may drift; nightly reconciliation corrects it; duplicate events are idempotent on the rollup (keyed by source event id).
- **Empty / no-data metric** → explicit zero/empty state with context ("no leads in range"); a metric whose source is unavailable shows "unavailable," not 0 (BR-12).
- **Huge export** → streamed/async, never built unbounded in memory; audited; no silent truncation (chunked). *(changed v1.7 — AG7-D10)*
- **Scheduled report to a now-revoked-permission owner** → re-checked at run; data degrades to the owner's current scope; never leaks; failure (Mailer down) retries + Notification, never silently lost; idempotent per run-date.
- **Drill-through to a record the viewer can't open** → blocked by the target module's own permission re-check; no escalation via chart (BR-8).
- **Country deactivated after data exists — WITHDRAWN by FD-68.** *(A firm's country is immutable after provisioning, so no such event exists; every historical and current row shares the one stamped country.)*
- **Exchange rates moving** → no effect on any report, because no rate is used (R18).
- **Two users sharing a dashboard with different permissions** → each gets their own permission-scoped render and cache key; one's cache never serves the other.
- **Rep left the firm mid-period** → they still appear in that period's per-rep report and per-person table, marked "(Inactive)" (or "(Deleted) Name" if the firm has since deleted them), with the credit for items they closed; the rows still add up to the firm total. A later period in which they had no activity does not list them (AG-14-31).
- **Open items still owned by an inactive user before reassignment** → the item is not on any row of the workload view (active users only, plus "Unassigned"), so the person rows can total less than all open work until an admin reassigns or skips it; the owner filters in the operational lists still find it (AG-14-16).
- **User with no corporate records opens the Corporate workspace** → tiles show the explicit empty state (BR-12), not zero-guessed values and not an error.
- **Workspace switched while a scheduled report or export is built** → a scheduled report or export uses the workspace/segment saved with it, never the viewer's current workspace at run time; workspace never widens scope (BR-16).
- **Concurrent rollup update under load** → atomic increment / event-id-idempotent upsert; no lost or double-counted updates.

**Validation doctrine.** All input (filters, schedule config, export params, view/metric definitions) is validated by **schema** (Zod/class-validator), not ad-hoc `if/else`. Reject early with a clear, localised message; never persist/act on validation failure.

---

### 10. Permissions (LOCAL `agent/*`)

Default-deny; additive; always evaluated within the caller's `firm_id`.

> **Honesty note.** Today the codebase exposes reporting through **two** endpoints with **borrowed** keys: `agent/dashboard:list` (the firm summary; renamed `agent/report:view.own`, was `agent/report:view` before v1.10) and `agent/prospect:list` (the sales-performance endpoint rides on the prospect-list key; renamed `agent/prospect:view.own`) — SA-06 Appendix B *(changed v1.8 — SA6-D10)*. There is **no `agent/report:*` namespace**, no export/schedule/own-vs-all split for reporting, and no record-level scoping of dashboards. The keys below marked **NEW** do not exist yet; sales-performance and the firm summary must **move onto** the dedicated `agent/report:*` keys.

| Permission Key | Status | Description |
|---|---|---|
| ~~`agent/report:view`~~ | **retired v1.10 — SA6-D10** | No plain view key. Access to reports is holding `agent/report:view.own` and/or `agent/report:view.all`; what either shows is limited by the viewer's visibility (§3.6). Legacy `agent/dashboard:list` (the firm summary endpoint) maps to `agent/report:view.own` |
| `agent/report:view.own` | **NEW** *(also the target of legacy `agent/dashboard:list`, v1.10)* | See only the viewer's own records' metrics. **Default: on all six starter roles** *(changed v1.9 — SA6-D1)* |
| `agent/report:view.all` | **NEW** | See firm-wide metrics across all reps/officers. **Default: Owner, Admin and Case Manager only**; a firm may add it to other roles. List rows and drill-through still follow the viewer's record visibility (SA6-D6) *(changed v1.9 — SA6-D1)* |
| `agent/report:view-financial` | **NEW** | View firm-wide financial analytics (revenue/AR) — separable from operational dashboards. **Default: Billing / Finance** (Owner and Admin also see financials through `view.all`) *(changed v1.9 — SA6-D1)* |
| `agent/report:view-compliance` | **NEW** | View compliance/adherence analytics |
| `agent/report:export` | **NEW** | Export dashboards/widgets/lists; personal data in full; audited *(changed v1.7 — AG7-D10)* |
| `agent/report:reveal-pii` | ~~NEW~~ **withdrawn — AG7-D10** (WITHDRAWN in SA-06 Appendix B) | No reveal step; personal data is never masked |
| `agent/pii:export-unmasked` | ~~NEW v1.7 (AG7-D7)~~ **withdrawn — AG7-D10** | No masked or unmasked export variants; exports are governed by `agent/report:export` and audited |
| `agent/report:schedule` | **NEW** | Create/edit/pause scheduled reports |
| `agent/report:configure` | **NEW** | Configure dashboards/widgets/metric definitions; publish firm-shared views |

**Enforcement.** Route-level (`@RequirePermissions`) **and** object-level (`firm_id` + RLS) **and** the viewer's client / case / prospect / task visibility (SA6-D1, SA6-D6). **`view.own` vs `view.all` is enforced server-side and is part of the aggregate query and the cache key** — the dashboard never trusts the client to scope, and a `view.own` cache entry can never be served to a `view.all` request or another user. `export`/`schedule`/`configure` are checked against their **own** keys (not borrowed from `prospect`/`dashboard`). Financial and compliance views are **separately gateable** (a Billing / Finance user may have financial but not the sales dashboard). Entitlement/plan gating (§11) layers on top.

---

### 11. Scalability · Security · Performance (per function)

**Scalability / Expandability.**
- **Config-driven, not code-driven:** metrics (`MetricDefinition`), dashboards, widgets, saved views, schedules, and the **currency list (`CAD | USD`, X-6)** are **data** — a firm reshapes its reporting without a deploy; a new metric is a definition, not a hand-written controller query.
- **Country-aware & pack-driven:** every domain rollup still **carries** a country dimension — stamped, constant within a firm, and the axis the platform aggregates on across firms (SA-9). Inside a firm it is not a segmenter (FD-68); program, service line, rep and office are (§3.1–3.5).
- **Read/write separation scales independently:** rollup workers (write side) scale on the queue; dashboard reads scale on the read replica + cache; the two never contend.
- **Aggregate model extends, not migrates:** a new analytics domain is a new `RollupAggregate` domain + event subscription, not a schema rework of the read path.
- **Target: a large tenant at 100k → 1M records** with sub-second dashboards (reads never touch raw tables).

**Security (security-by-design).**
- **Tenant isolation — reports NEVER cross tenants (BR-1).** Every aggregate/dashboard/schedule/export is `firm_id`-scoped under **PostgreSQL RLS (enabled + forced)**; cache keys include `firm_id`; object-level checks back up RLS. *(Honest target: today isolation is application `clientId` filtering with no RLS — RLS + the `firm_id` rename are NEW, §12.)*
- **Record-level permission is part of the query (BR-2, BR-8).** `view.own`/`view.all` scoping is server-side and in the cache key; drill-through re-enforces the target module's own permission so no record is reachable via a chart that the viewer couldn't open directly.
- **PII in exports.** *(changed v1.7 — AG7-D10)* Personal data is never masked in reports, scheduled reports or exports; exports are governed by `agent/report:export`, never include another tenant's data, and **every export is an audited egress event** (actor, scope, filter, row count) (BR-9). Personal data is never written to system logs or traces; passport and financial numbers are never put into the content of emails.
- **Scheduled-report leakage prevented (BR-10).** A schedule renders with the **owner's** scope, re-checked each run; a low-privilege recipient never receives high-privilege data; every send is audited.
- **Input validation everywhere:** schema validation on every filter, schedule, export, and definition — no manual chains.
- **Audit of sensitive actions:** export, schedule create/edit, shared-view publish (BR-9 / AG-14-29).

**Performance (highest priority — this module's whole point).**
- **Replace the unscalable `salesPerformance()` (scale-debt).** Today per-rep performance is computed **in memory over all fetched rows** (`findMany` → JS `Map` loop) — it will not scale. **NEW:** move to **DB-side aggregation / pre-computed rollups** (grouped queries + incrementally maintained rollup tables) off the read replica; the Reporter reads rollups, **never per-row in app memory** (§3.0, §3.11, AG-14-3). *(Note: `DashboardService.firmSummary()` already pushes its arithmetic to DB `count/aggregate/groupBy` — good, but it is single-firm-scalar, single-currency, no FX, and still live-per-request; it folds into the rollup/cache model with multi-currency + record-level scoping added.)*
- **Materialized rollups + counters (NEW):** firm-scoped, time-bucketed aggregates, money keyed by currency, maintained incrementally off domain events on **Bull**, reconciled nightly; headline tiles read fast counters.
- **Cache-invalidation contract (NEW).** **Cached:** rollup reads, dashboard tiles, funnel/aging (and the per-currency totals of financial figures), in **Redis**, keyed by `(firm_id, permission-scope, metric, filter-hash)`. **Invalidated by:** `lead.*`, `prospect.*`, `client.created`, `case.*`, `invoice.*`, `task.*`, deadline events (targeted per-firm eviction, not global flush). **Staleness:** dashboards may lag ≤ **60s** TTL even absent an event; **drill-through lists are always live** (BR-11).
- **Indexed + paginated, always:** indexes on `(firm_id, domain, bucketDate)` + rollup dimension keys; no unbounded fetches; dashboards/lists/exports paginated/streamed.
- **Async for heavy work:** **exports** and **scheduled-report renders** run on the queue (never blocking the request); UI shows progress; large exports stream/chunk.
- **Plan / entitlement feature-gating (NEW).** Advanced analytics (e.g. scheduled reports, custom dashboards; forecasting is Release 2 — AG-14-8) MAY be entitlement-tiered; when a firm lacks an entitlement the feature is **hidden or shown disabled with an upgrade affordance** (never a hard mid-flow error), and the **server enforces** the gate (UI hiding alone is not security).
- **Budgets:** dashboard read p95 ≤ 300 ms (from cache/rollup); export/schedule async; no synchronous full-table scans.

---

### 12. Reference Note — what exists today vs NEW vs CHANGED

> Kept scrupulously honest — no "already enforced" claim that isn't true today.

**EXISTING (current codebase — audited read-only).**
- **`DashboardService.firmSummary()`** (legacy `agent/dashboard:list`, renamed `agent/report:view.own` — SA6-D10, v1.10) — a single firm-wide scalar summary (active cases, cases-closed-this-month, cases-by-status, active prospects, pipeline value, won-this-month, conversion rate, revenue-collected-this-month, retainers-signed, tasks-overdue, upcoming-deadlines). **Good news:** it already pushes arithmetic to the DB (`count`, `aggregate`, `groupBy`) rather than looping in memory — a sound pattern to build on. **Limits:** single-firm scalar (no dashboards/widgets), **single-currency** (sums `dealValue`/`totalAmount` with no FX), **no record-level scoping** (firm-wide only, no `view.own`), live-per-request (no rollup/cache), money in raw minor units.
- **`ProspectSalesPerformanceService.salesPerformance()`** (rides on legacy `agent/prospect:list`, renamed `agent/prospect:view.own` — SA6-D10) — per-rep leads/converted/conversion-rate/pipeline-value + attributed collected revenue from paid invoices linked to the prospect **or its converted case**. *(Changed 21 Oct — AG02-D14(11):)* the attribution rule changes to the client's original prospect (`ClientFile.originProspectId`, BR-7). **The *mechanism* is scale-debt to REPLACE:** it does `prospect.findMany({ where:{clientId} })` over **all rows**, builds JS `Map`s, and loops — **O(all-rows) in-memory aggregation** that will not scale to a large tenant.
- Tenant scoping is **application-level `clientId` filtering**; cross-cutting **AuditLog / Notification** modules exist.

**CORRECTIONS to any prior over-claim (stated honestly).**
- **There is no aggregation/rollup/cache layer today** — the rollup engine, materialized aggregates, counters, and the cache-invalidation contract are all **NEW**.
- **`salesPerformance()` is NOT to be kept "as the backbone."** Its attribution rule is replaced by BR-7 (AG02-D14(11)); **replace** its in-memory mechanism with DB-side rollups (AG-14-3, §11).
- **Reporting permissions are mostly NEW.** Only `agent/dashboard:list` (now `agent/report:view.own`) and the borrowed `agent/prospect:list` (now `agent/prospect:view.own`) exist under their legacy names; the entire **`agent/report:*` namespace** (view / view.own / view.all / view-financial / view-compliance / export / schedule / configure; `reveal-pii` withdrawn — AG7-D10) is NEW, and the two existing endpoints must move onto it.
- **Tenant isolation is `clientId` application-filtering today** — **`firm_id` + RLS (enabled+forced)** for reporting is NEW; "reports never cross tenants" is the *target*, currently backed only by app-side filtering.
- **Money is single-currency, stored in minor units** — per-currency roll-ups and major-unit presentation are NEW (BR-4, R18).
- **No record-level dashboard scoping today** — `view.own` vs `view.all` for analytics (and permission-scoped cache keys) is NEW.

- **No Individual / Corporate workspace, client-type segmentation or corporate dashboard exists in the reporting described above.** The firm summary and sales-performance reads listed under EXISTING are single, firm-wide figures; the workspace, the All workspace, the client-type segmenter and the Release 2 corporate dashboard are all **NEW**. *(Not re-checked against a newer `dev` commit; §12 is as of v1.4.)*

**NEW (requires build).**
- **The read/aggregate architecture** (§3.0): rollups + counters maintained incrementally off events + nightly reconciliation; `MetricDefinition`-as-data; Reporter reads aggregates, never raw tables on the hot path.
- **Sales/pipeline analytics beyond the scalar summary** (definitions in AG-2-87): lead and funnel counts, engage and win rates, time-in-stage bottleneck, how clients were won (`wonVia`), **revenue per source and per person to paying clients**, the per-person table. Forecast, quota and leaderboard are not built (AG-14-8). *(Changed 21 Oct — AG02-D10(7), AG02-D14(9))*
- **Case/delivery analytics**: case load, **stage durations**, on-time %, **deficiency** (Filings submitted with Submit anyway, time to fix), time to submit / time to decision cohorts (the firm's own timing, never IRCC's).
- **Financial analytics**: revenue billed/collected by service/program/office, **overdue ageing + overdue-by-client**, **Trust received apart from Fees collected**, **Tax collected**, **one total per currency** (never converted, never summed across currencies).
- **Productivity analytics**: workload per rep/officer, task throughput, call volume, time, over/under-load flags.
- **Compliance analytics**: deadline adherence, upcoming horizon (at-risk items only where the firm has switched at-risk marks on, AG-16-32), past-target trends, audit-event volume.
- **Role-based dashboards** (seeded defaults) with **server-side record-level scoping**; **filters/segmentation + saved views**; **drill-through** (reconciling, permission-honest).
- **Scheduled reports** (`ReportSchedule`) via **Scheduler + Mailer**, rendered with the owner's scope, idempotent, audited, locale/timezone-correct.
- **Export** (CSV/XLSX) — permission-scoped, not masked *(changed v1.7 — AG7-D10)*, money per currency, async, **audited egress**.
- **Workspace and client-type scoping (AG-14-32/33):** the workspace-following dashboards, the **All** workspace, and the client-type segmenter on every rollup. **Release 2:** the corporate dashboard (AG-14-34).
- **`agent/report:*` permission namespace**; **`firm_id` + RLS**; **plan/entitlement feature-gating**.

**CHANGED (deliberate corrections, summarised).**
- Tenant key **`clientId` → `firm_id`** with **RLS enabled+forced** for all reporting reads.
- `salesPerformance()` **mechanism replaced** with DB-side rollups/aggregation; attribution through `ClientFile.originProspectId` (BR-7).
- `firmSummary()` **folded into** the rollup/cache + dashboard model, gaining multi-currency, record-level scoping, and widgets.
- Reporting endpoints **re-mapped** off `dashboard:list`/`prospect:list` onto the dedicated `agent/report:*` keys (`dashboard:list` → `agent/report:view.own`; `prospect:list` → `agent/prospect:view.own` for the sales view).
- `Currency` enum → **`CAD | USD`**; money presented in **major units** with the currency shown, one total per currency.

---

### 13. Open Questions / Founder Decisions

**Pending from the AG-02 review (20 Oct 2026) — settle in this epic's review:**
- **AG02-P34 — Export file retention (AG-02 D8.48).** Moved from AG-02: how long a finished export file is kept is this epic's open item 7, "Export retention" (`:691`), and `ExportJob` has a retention TTL (`:482`). One answer covers list exports from AG-02 too; no number has been set.
- **AG02-P99 — CLOSED v1.15 — AG14-D2 (the product owner, 14 Nov: "A: Report key").** The report key decides who sees firm-wide figures: `agent/report:view.all` (Owner, Admin, Case Manager by default); every role sees its own with `agent/report:view.own`; `agent/prospect:view-dashboard` is not added. AG-2-87 rule 1 is restated in AG-02.

**Locked / proposed defaults (confirm):**
1. **Seeded role dashboards.** Ship six seeded defaults (Owner / Case Manager / Rep / Case Officer / Billing / Finance / Compliance). *Proposed: yes for the demo; custom-dashboard builder is a fast-follow.*
2. **Own-vs-all scoping model.** *(decided v1.9 — SA6-D1)* `agent/report:view.own` is on all six starter roles (reps and officers see only their own records' metrics); `agent/report:view.all` is on Owner, Admin and Case Manager only; Billing / Finance sees firm-wide financial reports through `agent/report:view-financial`; firms may widen a role. Server-enforced, in the cache key.
3. **Cache staleness tolerance.** Dashboards may lag ≤ 60s; drill-through always live. *Proposed locked; confirm the 60s TTL.*

**Still genuinely open (need a founder decision):**
4. **Reporting currency and exchange-rate source.** *(decided 22 Oct — AG04-D20, R18; closed)* There is no reporting currency and no exchange-rate source. Money is shown as one total per currency and is never converted.
5. **Entitlement tiers.** *(decided v1.11 — SA3-D19; closed 10 Oct)* Saved views, scheduled reports and export are **Advanced reports** (sellable); the rest is standard (§3.12). Custom dashboards are already deferred (below). (a) ~~are forecasting and multi-currency reporting standard or Advanced?~~ **Decided 10 Oct (the product owner): both standard, every plan** — no gating needed. *(21 Oct: forecasting is now Release 2, AG-14-8 — AG02-D14(9), R19.)* (c) **Decided 20 Oct (AG02-D15(3)):** lead and prospect list export and saved list views are on every plan, outside Advanced reports (§3.12). (b) ~~should exporting compliance and audit-adherence reports stay available on every plan?~~ **Decided 10 Oct (the product owner): no exception** — export is part of Advanced reports on every report; the firm's full data download (SA3-E1) stays available on every plan. *Revisit only if the Immigration SME confirms the regulator requires these reports as files.*
6. **Scheduled-report delivery scope.** Confirm the rule that a schedule renders with the **owner's** permission scope (not the recipient's) — and whether a role-recipient is allowed at all (vs named users only) given the leakage surface.
7. **Export retention.** How long are generated export artifacts retained before purge (PII-egress retention policy)?

**Open questions added 25 Oct (money slice):**
10. **Tax collected timing** *(MS-D21(9))*. Which date puts an invoice in a period (issue or payment) and whether credit notes are deducted. Not a product decision: the firm's accountant confirms. Open — ask the product owner to confirm with the accountant.

**Named deferrals (explicitly Release 2 or later):**
- **Corporate dashboard — Release 2** (AG17-D38, AG17-D51): tiles listed in AG-14-34; Release 1 uses the LMIA board and saved filters (AG-17).
- **Custom dashboard / widget builder** (drag-build your own) — seeded role defaults ship now.
- **Custom `MetricDefinition` authoring by firms** — platform-seeded metrics ship now.
- **Anomaly detection / alerting on metrics** (e.g. "conversion dropped 20% WoW") — manual review ships now.
- **Cross-firm benchmarking** (a firm vs anonymised peers) — explicitly out for the LOCAL plane; would be a separate, privacy-reviewed platform capability, never a tenant-crossing report.
- **Materialized-view DB engine vs application-maintained rollups** — start with application-maintained rollups + nightly reconcile behind the same read contract; promote to DB materialized views if read cost demands (a swap, not a redesign).

> **Domain-correctness items routed to the Immigration-SME; founder is final authority:** the on-time definition (AG14-D3: target filing date) per program; which deadlines count toward "adherence" and their regulatory basis; the canonical deficiency taxonomy for deficiency analytics; the correct processing-time milestones (opened → submitted → decision) per program; and the bilingual (FR-CA) phrasing of report labels and disclaimers. This BA spec defines structure and behaviour; the immigration *values* are confirmed there.
