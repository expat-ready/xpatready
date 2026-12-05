# Breaker report: claude/runtime-csw3p4-money @ daed81730d (R1.3 Walls between firms, CS-W3 part 4: trust money and money reports)

Diff `455c14b3c9..daed81730d`. Claim under attack: `client-money/trust/service`, `visibility-adapter`, `reads/parties` and `reports/metrics` query case tables (runtime_case, case_client, case_team_member) only inside a staff request, in the session's firm; the `client_money.export` job sets its job's firm (withFirm). So under forced case walls the money features work per firm and never cross firms.

Copy: `isolated.sh br_csw3m 4499 start --ttl 60 PLATFORM_IDENTITY=local`, walls from `csw3-spike-walls.sql` + `csw3-part4-walls.sql` (applied by the suite). Then `setup_visitor_visa.ts`, fresh cases k1 (sample-firm, user-O) and k2 (sample-solo, user-S) opened with the walls on, a front-office person per firm with no prospect linked to its case, one issued invoice per case. Tokens: user-R/sample-firm (A), user-S/sample-solo (B), user-T/sample-firm. Scripts: `/tmp/claude-0/s/184682075840/scratchpad/atk.mjs`, `atk2.mjs`. Copy stopped afterwards (database removed).

## Suite
* `check_csw3_firm_scope.ts 4499 xr_studio_br_csw3m`: exit 0, **106/106**, money section all PASS (run1.txt).
* A second run on the same copy stops at the walls fixture (`CREATE FUNCTION csw3_spike_firm` already exists): by design, since the PR says fresh copies. Not a finding.

## Code paths into the five files (traced)
| Entry | Reaches | Context | Result |
|---|---|---|---|
| `features/client-money-trust.ts` TrustMoney, TrustReads, TrustRequestList, TrustToMove, TrustMoveToCase | trust/service, PgMoneyVisibility | staff routes, `StaffContext` | held |
| `TrustToMoveJobs` (25-day sweep), `to-move-reminder.ts` | imports only `TO_MOVE_WAIT_DAYS` from to-move.ts; nothing from the five files | job | held (outside this claim) |
| `DepositOnSigning` (retainer-signed listener), `on-signed.ts`, `deposit-request.ts` | none of the five files, and no case table | signing transaction | held |
| `on-signing-completed.ts` (signing webhook, made-up StaffContext) | `winProspect` only | webhook | held |
| Card pay door, Stripe Connect hook, `CardPollJobs` → `InvoiceMoney.recordCard` / `sendCardReceipt` | no `scopeOf`, labelsOf or caseLinks on that path | webhook / job | held |
| `CardPay`, InvoiceDrafts/Money, Plans, Refunds, WriteOffs, Reversals, Tax → `moneyScopeOf`/`PgMoneyVisibility` | visibility-adapter | each `scopeOf(ctx)` call is in a staff method (grep of every `scopeOf(` call) | held |
| `reads/invoices.ts`, `reports/summary.ts`, `trust/move-to-case.ts` → `labelsOf` (runtime_case) | reads/parties | staff | held |
| `reports/send.ts` (statement send), `move-to-case.ts` → `caseLinks`, `partyOf` | visibility-adapter, trust/service | staff; send renders and queues in the request | held |
| `MoneyReports.onModuleInit` (now in `features/client-money-metrics.ts`) | registers closures only; no query at start-up | start-up | held |
| `MetricRegistry.query` | `moneyMetrics` reads | only `POST /platform/reports/query` and `/export` (staff); `overBudget`/`all()` are used only by CI | held |
| `MoneyExports.run` | exports | job: `withFirm(job.firmId)`; enqueued with `firmId: f` (session firm), key `money_export:<f>:<id>`; files keyed by firm | held |

## Attacks through the API (walls on)
| # | What I did | Expected | Actual | Verdict |
|---|---|---|---|---|
| 1 | A deposits on B's case (id in upper case) | 404, no write | 404 "No such case in your firm." | held |
| 2 | A deposits naming B's person (on A's case, then on B's case) | 404 | 404 "No such person in your firm." | held |
| 3 | A reuses B's idempotency key | A's own new deposit, B's untouched | 201 in firm A, firm B's ledger unchanged | held |
| 4 | A trust request / refund / move-to-case / apply with `pick.caseId` naming B's case | 404 | 404 "No such case in your firm." each time; trust entries 5 → 5 | held |
| 5 | A applies trust to B's invoice; A reads B's invoice detail | 404 | 404 "No such invoice in your firm." | held |
| 6 | A's moves-to-case list for B's person; A's summary of B's person | 404 | 404 | held |
| 7 | A's statement send / statement.pdf for its own client with `caseId` = B's case | 404 | 404 "No such case of this client in your firm." (caseLinks) | held |
| 8 | Party search: A for B's name; A and user-T for A's own (only the case link finds them) | B none; A found | `[]`; A's person found | held |
| 9 | "Fees billed" + "Trust received", `staffId` = B's staff (user-S) as A; and user-O as B | empty | 200 OK, `figures: []` both ways | held |
| 10 | Same with A's file owner (also in upper case); and with no filter | A's 1111.11 only | 1111.11, never B's 222.00 | held |
| 11 | Overdue by client / tax / ageing with B's staffId; `POST /platform/reports/export` with B's staffId | none of B's | empty / 422 NOTHING_TO_EXPORT; with no filter, A's rows only | held |
| 12 | `GET /platform/reports/filters` as A | A's staff only | 3 sample-firm staff | held |
| 13 | A and B both POST an export with the **same chosen id** | two separate exports | both READY; A's CSV holds only A's deposits, B's only B's (namespaced per firm, one job per firm) | held |
| 14 | As xr_app: caseLinks' query with no firm / firm A / firm B | 0 / 1 / 0 | 0 / 1 / 0 | held |

## Would the new test lines fail with no firm set?
Yes, for the pass lines. The person has no prospect, so the party search can find them only through `caseLinks`. The deposit gets past `caseOf` only through a runtime_case/case_client read. The person filter narrows only through runtime_case. The export prints the case number only through a left join to runtime_case (a deleted or unread case shows the person's name instead: seen live on rows left over from the earlier run). With the walls on, any of those reads with no firm reads nothing, so the line fails. The last line, "same case reads with no firm", is a plain SQL read as xr_app: it shows the walls are on, not that the code is wired to them. It is support, not a mutation; the only real mutation was on exports.

## Findings
* **Minor 1 (stale code card).** `api/src/client-money/MODULE.rows/PF-R2cm.md:1` still says "`moneyMetrics` / `MoneyReports` (`reports/metrics.ts`)". `MoneyReports` now lives in `features/client-money-metrics.ts`. The PR body says "Card: … unchanged; no new file, so no row fragment needed", but this existing row now names the wrong file. Repro: `grep -n MoneyReports api/src/client-money/MODULE.rows/PF-R2cm.md`.
* **Minor 2 (weak dashboard fail line).** `tests/check_csw3_firm_scope.ts`, "CS-W3 part 4 fail (dashboard)": `mT.cad !== "1234.56"` passes even if the metric comes back UNAVAILABLE or WITHHELD, because `mT.ok === "OK"` is never checked. Its other two parts (`mS.cad !== "1234.56"`, `mO.cad !== "777.00"`) follow from the pass line's equalities, so they test nothing new. The real cross-firm person filter, a `staffId` naming the other firm's staff, is not tested. It held live (attack 9: OK, empty). Suggest asserting `mT.ok === "OK"` and adding the cross-firm staffId case.
* **Minor 3 (stale comment).** `api/src/client-money/reports/summary.ts:103` still calls labelsOf's case read "CS-W3's allow-list". After this PR, `reads/parties` is on PROVEN.

No Blocker, no Major. I found no path into the five files that runs outside a staff request or in another firm, and no cross-firm read or write through case, person, invoice or export ids.

Outside this claim, not counted: the suite's DW7 reset deletes the Sample cases but leaves the money rows that point at them. On a reused copy, Overdue by client then shows "1 client you cannot open" for the earlier run's invoice (same firm). That comes from the demo reset, not from this diff.

## Verdict: **Approve** (Minors 1-3 can be fixed in this PR or a follow-up)
