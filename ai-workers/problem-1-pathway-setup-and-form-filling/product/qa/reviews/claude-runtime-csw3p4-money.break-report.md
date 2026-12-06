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

## Run 2 (after the merge of main, on 9568ad6a77)
Own isolated copy on :4497 (`brk_money`, PLATFORM_IDENTITY=local), started and stopped in the same command, twice (the second copy only to re-read attack 6 with fuller output); live AI off, US$0. Attack script in the session scratchpad, not committed.

**What main brought in since 92b378c4df (read, `git diff 92b378c4df 9568ad6a77 -- studio/api studio/prisma`):** new FO-7m monthly trust check (`client-money/monthly-check/*`, `features/client-money-monthly-check.ts`, migration `20261205060800_shared__fo7m_monthly_check`); FO-7s2 part 2's `cardFailure` on the invoice detail (`reads/invoices.ts` → `card/failures.ts lastCardFailure`) and `PAY_LINK` in `reads/actions.ts`; new start-up/timer entries only outside money (`audit-chain-anchor`, `platform-integrations` recurring jobs); the PF-118 demo-firm bypass (`platform_firm_demo`, system staff only); staff session refresh (PF-4br). `platform/firm-scope.ts` is unchanged. No new line on main reads runtime_case, case_client, case_team_member, money_trust_entry or money_invoice without the firm (grep of every added line), and no new `onModuleInit`/`recurring`/`asBypass` in a client-money file.

| Path from main | Firm source | Verdict |
|---|---|---|
| `MonthlyChecks.parts/save/history/csv` | `firmScope(ctx.firmId)` on every query; staff routes only (`agent/payment:record`); `money_monthly_check` has forced `pf12_firm` policy + firm-first trigger | held |
| `money_monthly_parts(f, …)` (SQL) | caller's rights (not SECURITY DEFINER), every table filtered by `firm_id = f` and walled; only the write trigger runs as xr_wall_reader, with `NEW.firm_id` (itself checked by the policy) | held |
| `lastCardFailure` (new read on the invoice detail) | `firmScope(f, …)` on audit_event and money_payment; called inside the firm's detail transaction | held |
| `PAY_LINK` action | pure function of facts already read in the firm | held |

## Run 2 attacks (copy 1: after `check_csw3_firm_scope`, walls on)
| # | What I did | Expected | Actual | Verdict |
|---|---|---|---|---|
| R1 | A deposits on B's case (upper-case id); B on A's case; A names B's person | 404, no write | 404 "No such case in your firm." ×2, "No such person in your firm."; trust entries unchanged | held |
| R2 | Party search: A for B's client (also upper case), B for A's | none | `[]` each; A finds its own (only through the case link) | held |
| R3 | "Fees billed" by person: A's file owner; `staffId` = other firm's staff both ways, and upper-cased | A's 1111.11 only; others OK and empty | 1111.11; 200 OK `figures: []` ×3 | held |
| R4 | B's trust ledger export id as A: status, upper-cased id, `/trust_ledger.csv` | 404 | 404 ×3; A's CSV never holds B's deposit | held |
| R5 | Monthly check parts (new): both firms' deposits back-dated, statement date 2 days ago | each firm's own trust only | A 30000, B 4440000, equal to the per-firm SQL sums | held |
| R6 | A saves a check; B reads history and history.csv; A sends `firmId: <B>` in the body | A's row in firm A; B sees none; extra field refused | 201, row firm = A; B's history 0 items, CSV without A's note; 422 INVALID, nothing saved (copy 2) | held |
| R7 | As xr_app: `money_monthly_parts(<B>)` with `app.firm_id = A`, and with no firm | 0 | `0/0` and `0` | held |
| R8 | Planted `payment.card_failed` lines keyed by A's invoice id: one in firm A (older), one in firm B (newer); A reads the detail; A reads B's invoice (also upper case) | A's words only; 404 | `cardFailure.words = "OWN-A"`; 404 ×2 | held |
| R9 | Wrong role: firm owner on `GET /system/integrations`, `POST /system/firms/<A>/demo`; client and no one on monthly check | refused | 403 FIRM_SESSION_REFUSED ×2 (no demo row written); 401 ×2 | held |
| R10 | 60 interleaved monthly-parts calls of both firms in parallel | each its own | no swap | held |

**Suite:** `check_csw3_firm_scope` on the fresh merged copy: exit 0, 106/106 (census included: ALLOW 20, PROVEN 43, SETS_FIRM 6 still hold with main's files).

**Findings (run 2):** none. No Blocker, Major or Minor. Outside the claim, not counted: R8 shows the card-failure read trusts any `payment.card_failed` line in the firm keyed by the invoice id; only the firm's own writers can make one.

## Verdict (run 2): **Approve**
