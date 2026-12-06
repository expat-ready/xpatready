# Review, round 1: claude/runtime-csw3p4-money at daed81730d (code commit 5227414a8b)

Scope: `git diff 455c14b3c9..daed81730d` only (stacked on #5109). Root `REVIEW.md` followed. This is a risky PR under REVIEW.md §5 because it touches money files, but it has no open Important.

**0 Important, 1 Nit, 0 Pre-existing**

## What was checked

### 1. Is each PROVEN file reached only from staff requests? (R1.3, walls between firms)
I traced every caller of each file's exports, including indirect ones (jobs, start-up hooks, the card webhook and poll, the client pay door, signing listeners):
* `client-money/trust/service`: `TrustMoney` is used only by `TrustController` (`trust/routes.ts:16`), and every method takes a `StaffContext`. Its case reads are `caseOf` (`service.ts:373`) and `scopeOf`. The other export that queries, `partyOf`, reads only fo_person, fo_company and fo_company_contact, never a case table, and its importers (`reports/send.ts`, `trust/list.ts`, `trust/reads.ts`, `trust/move-to-case.ts`) are all staff-request services. `deposit-request.ts` names `TrustMoney.setAnswer` only in a comment, and the signing listener (`DepositOnSigning`) does not import this file.
* `client-money/visibility-adapter`: every `PgMoneyVisibility` / `moneyScopeOf` binding (`features/client-money-{refunds,write-offs,trust,reversals,plans,reads,tax,reports,card,invoices}.ts`) feeds `scopeOf(ctx: StaffContext)` calls. The card path's job and webhook (`CardPollJobs`, `CardPayments`) call `InvoiceMoney.recordCard` and `sendCardReceipt` (`invoices/money.ts:148`, `:178`), which read no scope. `CardPay` calls `scopeOf` only in `makeLink` (staff, `card/pay.ts:96`), and its public door already runs under `withFirm` (`pay.ts:120`). The `caseLinks` fragment is placed into `reports/send.ts:153,165` and `trust/move-to-case.ts:68,93`, and both are staff-only.
* `client-money/reads/parties`: `PartyReads` is used only by `PartyReadsController`. `labelsOf` (which reads runtime_case) is called from `reads/invoices.ts` (InvoiceReads, staff routes), from `reports/summary.ts` (MoneySummary, plus `summaryIn` from `send.ts`, staff) and from `trust/move-to-case.ts` (staff). No job reaches any of them.
* `client-money/reports/metrics`: after the move, the app imports it only from `features/client-money-metrics.ts`. Its reads run only through `runMetrics`, called by `registry.query`, which is called only by `ReportsController.query` and `.export` (`platform/reports/routes.ts:82,108`, both `@AnyStaff`). The request middleware sets the firm (`firm-scope.ts:434/447`).
* `client-money/reports/exports` (SETS_FIRM): `run()` wraps the whole job body in `withFirm(job.firmId)` (`exports.ts:139`). `request`, `state` and `download` are staff-only and run no case query.

I found no caller outside a request that leaves the firm unset.

### 2. Would each new pass line fail if the code ran with no firm?
* The deposit line expects 201. That needs `scopeOf` (runtime_case through caseScopeWhere) and `caseOf` (runtime_case join case_client) to find the case. With no firm both read nothing, and the deposit is 404. The line also reads back the entry's firm_id.
* The party-search line uses a person who has no prospect, so only `caseLinks` (runtime_case join case_client) can find them. With no firm the search returns no id.
* The dashboard line needs exactly 1234.56 and 777.00. The person filter reaches the invoice only through `caseScope` and `runtime_case ... caseVisibleSql` (`metrics.ts:79-82`), so with no firm the figure is empty.
* The export line expects the deposit's own row, carrying the case number from the job's runtime_case join. With no firm the walled entry and case reads return no row. The builder's mutation (job run under another firm) failed both export lines.
* The closing line checks the witness directly: the same case reads as xr_app with no firm return 0, and as owner return 1.

Every line reads back a value that only a walled read can give, so none of the new lines is weak.

### 3. Registration move
`MoneyReports` was moved as written: same constructor, same `onModuleInit`, same `Injectable()` and the same `Inject` tokens in order `[MetricRegistry, Db, PlatformClock]`. The feature still exports `{ providers: [MoneyReports] }`. The only other importer, `tests/check_pfr2cm_metrics.ts:35`, was updated, and nothing else refers to the class.

### 4. Census
ALLOW went from 25 to 20, PROVEN from 39 to 43 and SETS_FIRM from 5 to 6, so 20 + 43 + 6 = 69, which matches the census line. The labels match the files. With `MoneyReports` gone from `reports/metrics.ts`, the NO_ENTRY check (`onModuleInit`) passes for that file.

### Suite run (reviewer)
I ran it on a fresh isolated copy, `rv_csw3m` on :4498: `check_csw3_firm_scope.ts`, exit 0, 106/106. The money lines are 89 to 98 and all passed. The copy was stopped and removed afterwards.

## Findings

1. **Nit**, `api/src/features/client-money-metrics.ts:4` (and the PR body, "in the caller's firm (ports/metrics.ts `runAs`)"). Bug class: wrong rationale in a comment. The comment says that "ports/metrics.ts runs each read in the caller's firm". In fact `runMetrics` (`ports/metrics.ts:164-188`) only passes `caller.firmId` in the read context and never sets the firm itself; `runAs`/`withFirm` is used only in the CI budget helper `overBudget` (`:225-228`). The live reads get their firm from the staff request's middleware (`platform/firm-scope.ts:434/447`). Fix: write "the reporting door's staff request sets the firm (firm-scope middleware)" in the comment, and correct the PR body the same way. The PROVEN claim itself is still right.

## Questions (left-out work, P-582)
* The PROVEN status of `client-money/reports/metrics` is shown with one figure (Fees billed narrowed to a person). Its other case reads (the client naming in the overdue table through PgMoneyVisibility, and the other figures' person filter) run in the same staff request, so I raise no finding on them. If the Lead wants each read site shown, that is a later row, not this PR.
* The PR body already names FO-7t part 1p (`trust/service`'s direct case read moving to `MoneyVisibilityPort.caseClientOf`) as later work.

Reviewer: Approve daed81730d

## Round 2: 92b378c4df (diff only, `git diff daed81730d..92b378c4df`, P-277)

**0 Important, 0 Nit, 0 Pre-existing**

Commits: 0dcfc9b170 (review r1 Nit 1), 92b378c4df (breaker Minors 1-3). Seven files: two code comments, one card fragment, one test line, the PR body, and the round 1 review and break report added to the branch.

### Earlier findings
* **Round 1 Nit 1 (wrong reason in a comment): fixed (symptom and cause are the same: the text).** `api/src/features/client-money-metrics.ts:3-5` now says that the reads run inside the door's requests (`POST /api/platform/reports/query` and its export), staff routes where the session's firm is set in `platform/firm-scope.ts`. That matches the code: `setRequestFirm` (PF-4's guard) and `FirmWallsInterceptor`'s `inRequest` set the firm. `ports/metrics.ts` is no longer named. The PR body's bullet for `reports/metrics` says the same and notes the correction.
* **Breaker Minor 1 (stale code card): fixed.** `api/src/client-money/MODULE.rows/PF-R2cm.md:1` names only `moneyMetrics` in `reports/metrics.ts`, and says `MoneyReports` in `../features/client-money-metrics.ts` registers it. A grep confirms that `MoneyReports` is declared only there. The PR body's Card line was updated to match.
* **Breaker Minor 2 (weak dashboard fail line): fixed.** `tests/check_csw3_firm_scope.ts:692-695` now needs `status === 200 && ok === "OK"` for all three reads, so an UNAVAILABLE or WITHHELD figure no longer passes. It adds the cross-firm person filter both ways: firm A narrowed to user-S and firm B narrowed to user-O must each give `cad === null` (the `billed` helper at `:687` gives null when there is no CAD figure). This is the breaker's attack 9 turned into a test line. The two parts that only repeated the pass line are dropped. The same-firm line (`mT.cad !== "1234.56"`) is kept as before. It is enough here because the invoice is the only 1234.56 figure on that day.
* **Breaker Minor 3 (stale comment): fixed.** `api/src/client-money/reports/summary.ts:103` now says "on CS-W3's PROVEN list since part 4". Only the comment changed.

### New in the diff
Nothing changes runtime behaviour: two comment edits, one documentation line, and one stronger test assertion. The builder reports `check_csw3_firm_scope` on a fresh copy after the fixes, exit 0, 106/106. The line count is unchanged because the fail line was replaced, not split. I did not re-run it, because the only change to the run is the assertion I read above. The PR body's "Review and break" section reports both earlier verdicts accurately. The breaker's out-of-claim note (the demo reset leaves money rows) is recorded there as not fixed here, which is right for this PR's scope.

No open Important. This is a risky PR (money paths, REVIEW.md §5 / LR-133), and every earlier finding is fixed.

Reviewer: Approve 92b378c4df

## Round 3 (diff-only after the merge of main, on 9568ad6a77)

**0 Important, 0 Nit, 0 Pre-existing**

Scope: `git diff f5156d8613 9568ad6a77` (the merge of origin/main, 332 files), read only for contact with this PR's claim (P-277, P-293).

* **The PR's own files are untouched by the merge.** `git diff 92b378c4df 9568ad6a77` on `client-money/reports/metrics.ts`, `reports/summary.ts`, `features/client-money-metrics.ts`, `tests/check_csw3_firm_scope.ts`, `tests/check_pfr2cm_metrics.ts` and `MODULE.rows/PF-R2cm.md` is empty. `git diff origin/main 9568ad6a77` holds only those six files and the four review records, so the merge resolved nothing by hand.
* **Census (CS-W3, walls between firms) holds on the merged tree.** `tests/fixtures/csw3/csw3-spike.sh census` lists 69 files. I checked the suite's census rules (`check_csw3_firm_scope.ts:754-762`) with a scratch script: none extra, none stale, no duplicates, ALLOW 20 / PROVEN 43 / SETS_FIRM 6. No PROVEN file has a start-up, timer or queue entry, and every SETS_FIRM file calls `withFirm(`. Main's new money code (`client-money/monthly-check/*`, the `reads/actions.ts` and `reads/invoices.ts` pay-link and card-failure changes) does not query a case table, so it is not in the census.
* **Nothing else on the money-report or firm-scope paths changed:** `platform/firm-scope.ts`, `ports/metrics.ts`, `features/client-money-reports.ts`, `features/front-office-reports.ts` and `tests/fixtures/csw3/` all have empty diffs. The one new line in `main.ts:250` is the signing webhook's raw-body door, which is unrelated. The new migrations define `money_monthly_*`, calendar, demo-firm, integrations and sealed-store functions. None of them redefines `money_invoice_total` (the only SQL function `metrics.ts` calls) or any `case_lookup` function.
* **Not run by me:** the database parts of `check_csw3_firm_scope.ts` (they need the Mac's Postgres at `/opt/homebrew`), and `tsc` (it ran out of memory in this sandbox). Section 1 of the suite now also applies main's six new migrations, so CI's run on 9568ad6a77 is the evidence for that.

No open Important. This is a risky PR (money paths, LR-133), and the earlier findings stay fixed.

Reviewer: Approve 9568ad6a77

## Round 4 (diff since 9568ad6a77, merge of main 79e20217a2)

0 Important, 0 Nit, 0 Pre-existing.

Diff only (P-277, P-293: round 2 onward reads only the new diff): `git diff 9568ad6a77 79e20217a2` (273 files). e7f1276dca is records only. 79e20217a2 is a clean merge of origin/main. What main's changes mean for this PR's claim (five client-money files ALLOW to PROVEN/SETS_FIRM; ALLOW 20, PROVEN 43, SETS_FIRM 6; MoneyReports start-up moved to `features/client-money-metrics.ts`):

* **No file under `api/src/client-money/` changes** (`git diff --stat 9568ad6a77 79e20217a2 -- …/api/src/client-money` is empty). `trust/service`, `visibility-adapter`, `reads/parties`, `reports/metrics`, `reports/exports` and `features/client-money-metrics.ts` are all byte-identical to round 3.
* **No new caller** of the five files: no added line anywhere in the merge imports or names them. The only added lines that mention `client-money` are the path filter in the new `.github/workflows/walks-stripe.yml` (`client-money/**`, `features/client-money-card.ts`, which sets when CI runs, not runtime code) and records rows (QA-838, R1.34).
* **Census:** main's api changes are in `features/platform-*`, `features/front-office-assessment*`, `front-office/*`, `platform/*` and `case-notes/routes.ts`. None of these is a file the census lists. `case-notes/routes.ts` only wraps route ids in `idParam` (QA-861): no new case-table query, start-up, timer or queue entry. The census still counts 69 files and has no extras or stale entries (check_csw3_firm_scope 106/106 on a fresh copy of 79e20217a2, from the caller's evidence).
* No new start-up, timer or queue entry in any PROVEN file, because no PROVEN file changed.

Evidence from the caller, run on an isolated copy of 79e20217a2 and consistent with the diff read above: check_csw3_firm_scope 106/106, check_pfr2cm_metrics 46/46, check_pfr1_reports 72/72, migration-slots PASS, graph.mjs --check 0, count-any 413 = base.

Verdict: Approve 79e20217a2
