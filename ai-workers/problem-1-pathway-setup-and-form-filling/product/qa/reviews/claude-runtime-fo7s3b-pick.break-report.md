# Break report: FO-7s3b part 3, Pay from trust with another payer's money (a deliberate pick)

Head `dcc08c8aaece1ef508daacd562774b66cada07fd` (feature commit `0dbd779860`), branch `claude/trusting-feynman-b5unzp`.
Isolated copy `br_pick` on :4791 (`AI_LIVE=off PLATFORM_IDENTITY=local`), started and stopped by `tools/isolated.sh`; never :4400, :4771 or :4781.
Seeded the way `tests/check_fo7s3b_ledger_browser.ts` does (Sample firm, local sign-in, prospects for C5 visibility (who may see which client), a case opened by `user-O`, the invoice's case set as "Bill this" sets it).
Baseline: `check_fo7s3b_ledger_browser.ts 4791 xr_studio_br_pick` 40/40.
The attack scripts were kept outside the repository, in the session scratchpad; nothing in the product was changed.

Scope: the PR body's "Plan (as built)": the `trustOthers` read, PAY_FROM_TRUST offered for another payer, and the panel's choice, reason and `pick`.
The route `POST /trust/applications` and the database's pick guard come from FO-7t part 2 and FO-7ts part 3. I attacked them because this part relies on them; anything that predates this part is marked "pre-existing".

## Attempts (API, user-T Billing unless stated)
| # | What I did | Expected | Actual | Sev |
|---|---|---|---|---|
| 1 | Picked Client Q, who holds money only before a case, for Client P's invoice on case C | refused, nothing written | 409 "Only CAD 0.00 is available.", 0 written | held |
| 2 | Picked Q with `caseId` of case D; picked Q with `caseId: null`; picked case C's client with `caseId` of case D | refused | 409 "Only CAD 0.00…"; 409 "…only on the same case as the money. Nothing was saved."; 409 "Only CAD 0.00…" | held |
| 3 | Deposited Q's or P's money on case C (not the case's client) to plant a second "other payer" | refused or listed correctly | 422 "This case is another client's." Only the case's client can hold money on a case, so `trustOthers` lists at most one payer in practice | held |
| 4 | Picked another currency: USD invoice and the case client's CAD money (the builder's R4b), plus a CAD invoice while the case client held USD 200 too | USD refused; CAD pays CAD only | USD: not offered, route 409 "Only USD 0.00…". CAD invoice took CAD only; the USD 200 was never counted | held |
| 5 | Asked for more than held (50001 of 50000 left), and more than the balance due (CAD 200 on a CAD 100 invoice) | refused | 409 "Only CAD 490.00 is available." (after an earlier CAD 10); 409 "Only CAD 100.00 is due on INV-0004. Nothing was paid from trust."; 0 written | held |
| 6 | Reason missing, "", spaces, NBSP only, zero-width only, a control character, a newline, U+202E (direction override), 201 characters | 422 each, nothing written | 422 each with words on `pick.reason` or `pick`; ledger unchanged | held |
| 7 | Reason in Arabic, Chinese and Russian | stored as typed | 201; stored exactly | held |
| 8 | The Bill-to picks themselves (invoice billed to the case client, `pick.personId` = them) | refused, or paid as their own money | 409 "…nothing to pick: this money is the invoice's own party's, on its own case`. Nothing was saved." Correctly refused; the stray backtick in the database's words is pre-existing | Minor (pre-existing) |
| 9 | Forged a random personId, a person id sent as `companyId`, a person of the other firm, both ids, an extra `firmId` key, an upper-case id | 404 / 422, or the same person | 404 "No such person/company in your firm."; 422 "Name one payer…"; 422 "Unrecognized key"; the upper-case id is the same person, 201 | held |
| 10 | Picked on a draft; on a paid invoice; on an invoice with no case (other payer, with and without `caseId`) | refused; nothing offered | 409 "Issue the invoice first…"; 409 "Only CAD 0.00 is due…"; 409 "Only CAD 0.00…" / "…same case…". The detail read gives `trustOthers: []` and no PAY_FROM_TRUST on each | held |
| 11 | Called as Case officer (`user-O`, no `agent/invoice:issue`); and with no token | 403 / 401 | 403 "…(agent/invoice:issue)."; 401 | held |
| 12 | Six concurrent picks (CAD 300.00 to 300.05) from CAD 500, two sessions (Owner and Billing) | exactly one | 1×201, 5×409 "Only CAD 200.00 is available."; balance 20000 | held |
| 13 | The same amount twice at once | one, plus the duplicate question | 201 + 409 "…a moment ago. Pay it again?" | held |
| 14 | Cross race: the case client's own Pay from trust and two picks of the same money at once, together over what was held | at most what is held; no deadlock | 1×201, 3×409 "Only CAD 199.99…"; balance 19999 = the ledger's sum; the read then lists 19999 | held |

## Attempts (UI, keyboard only, other payer's name 120+ characters in Cyrillic, Hungarian, Icelandic and Chinese)
| # | What I did | Expected | Actual | Sev |
|---|---|---|---|---|
| 15 | Opened the panel, chose the pick (Space), typed a reason and reached Pay, all with Tab, at 1024×768 and at 200 % zoom (512×400 and 720×450 CSS px) | all reachable; no sideways scroll; axe 0 serious | all reachable, Pay visible, no page sideways scroll, axe 0 serious or critical | held |
| 16 | Same panel with the long name | the name wraps (`overflow-wrap:anywhere`, as the description and radio label do) | the reason label "Why use <name>'s money?" is cut off at the panel's right edge at 1024 px and at 200 %. `web/src/modules/client-money/trust/pay-from-trust.tsx:145` (the label has no wrapping). Screenshot: the scratchpad's panel-1024.png | Minor |
| 17 | Typed the reason "abc‮def" and pressed Enter | the server's words shown, nothing written | "This needs a visible letter…" in the problem box and on the reason; 0 written | held |
| 18 | Typed amount 300.01 with CAD 300 held, then Enter | refused on the panel | "Enter an amount up to CAD 300.00."; nothing sent | held |
| 19 | Pressed Enter twice quickly on Pay | one write | one entry, CAD 100.00; toast "Paid from trust: CAD 100.00 · Balance due: CAD 400.00 on INV-0008." | held |
| 20 | Reloaded mid-action (pick and reason typed); then Back and Forward | panel gone, nothing written | panel closed, 0 written | held |
| 21 | Reopened after paying | nothing chosen again | no source ticked, no reason box, amount empty, figure "CAD 200.00" | held |
| 22 | Pick chosen, reason typed; another person took all of that payer's money; then Pay | "Only CAD 0.00 is available.", nothing written | Refused correctly, 0 written. On the refetch the payer disappears from `trustOthers`, so the choice and the reason box vanish. The header switches to "Available from <Bill-to>: CAD 0.00" with "Only <Bill-to>'s own money … pays this invoice", while `source` still holds the vanished payer's key | Minor |

Note on 22 (latent, not reachable today, see 3): `picked` becomes null while `source` stays non-null. If the Bill-to also held its own money on the case, the next Pay would send a payment from the Bill-to's own money that the person never chose (`pay-from-trust.tsx:54-56`, `most`/`fromAvail` fall back to `available`). This cannot happen today, because only the case's client holds money on a case. Resetting `source` when the picked payer leaves `others` would close it.

## Performance (STANDARDS §9: budgets are for the sample data; scale is the team's, so this is a note only)
| 23 | 200,000 Sample ledger rows; `EXPLAIN ANALYZE` of `trustOthers` | an indexed lookup | the "whole balance" subquery filters on `coalesce(w.person_id, w.company_id)`, so it cannot use `(firm_id, person_id, currency, seq)`: a sequential scan, 200,026 rows removed, 30 ms per other payer. `api/src/client-money/trust/money-out.ts:88-90`. The detail read stays under 40 ms here | Minor |

## What held
* Another payer's money is never chosen for the person. Pay with nothing chosen and a pick with no reason are refused with nothing written. The reason, who and when are recorded by the database's own pick columns.
* Server: same case only, same currency only, at most what is held and what is due. The pick shape, the reason rules (blank, control, direction and zero-width characters, length), forged or foreign ids, draft and paid invoices, and the permission key all hold. Concurrent and crossing picks never over-draw, and no deadlock was seen.
* Read: `trustOthers` excludes the Bill-to, is empty on a draft, a paid invoice or one with no case, and matches what the route allows.
* UI: keyboard only, 1024 px, 200 % zoom, axe, reload and Back, double Enter, non-English reasons.

No Blocker or Major found.

Breaker: Approve dcc08c8aaece1ef508daacd562774b66cada07fd
