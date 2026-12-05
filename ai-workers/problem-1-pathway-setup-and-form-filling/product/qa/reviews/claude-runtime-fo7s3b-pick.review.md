# Review round 1: FO-7s3b part 3 (R1.58, Pay from trust with another payer's money as a deliberate pick)

Branch `claude/trusting-feynman-b5unzp`, head `dcc08c8aaece1ef508daacd562774b66cada07fd` (origin/main merged onto feature commit `0dbd779860`). Reviewer: Opus, round 1, full review of the feature diff. Risky PR (money), REVIEW.md §5.

**0 Important, 3 Nit, 0 Pre-existing**

## What was checked
* **`trustOthers` (api/src/client-money/trust/money-out.ts:89-99).** It returns nothing when the invoice has no case. It reads only `e.case_id = invoice case` and `e.currency = invoice currency`, and leaves out the Bill-to (`coalesce(person, company) <> own`). `held` is the lower of the sum on that case and the payer's newest `balance_after_minor` in that currency, read the same way as `held()` (money-out.ts:63-73). Payers holding 0 or less are dropped. It only reads: `applyTrust` is unchanged. It takes both parties' locks, reads `held(payer, cur, caseId)` again under them and refuses with "Only CAD X is available." (money-out.ts:124-125). The database's pick guard (migration 20261122170000_fo7ts_part3:247-265) still refuses a pick from another case or in another currency. The route (trust/service.ts:310-316) still checks that the case is visible (C5) and the reason. Holds.
* **Detail read (reads/invoices.ts:160-172; reads/actions.ts:28-30).** `trustOthers` is read only on an issued, owing invoice while trust shows. Names come from `labelsOf` with no case. An invoice on a case is visible only through that case (visibility.ts:19), so no party outside scope is named. PAY_FROM_TRUST is still gated on `agent/invoice:issue`. Holds.
* **Panel (web/.../trust/pay-from-trust.tsx).** Another payer is never chosen by default: `source` starts as OWN only when `availableMinor > 0`, otherwise null (l.48, reset on open). Pay with nothing chosen is refused. A pick with no reason is refused on the panel, and the server checks the reason again (`PickIn.reason`, 200 characters, one line). `pick` is sent only when `picked` is set (l.91). After NOT_AVAILABLE the new figure goes to the picked payer's own slot. Holds.
* **No other action moves trust money (P-603).** The diff adds no write path. `applyTrust`, refunds and move-to-case are untouched. Holds.
* **Done when.** I reran `tsx studio/tests/check_fo7s3b_ledger_browser.ts 4781 xr_studio_rv_pick` on an isolated copy `rv_pick` on :4781 (`AI_LIVE=off PLATFORM_IDENTITY=local`; never :4400; stopped after): **40/40, exit 0**. R4a, R4b, R4c and r10 each have a pass and a fail. The database row shows payer, case, `picked_other_funds_by`, the reason and `_at`. I did not rerun the three mutations. Their stated red results match what the assertions check.
* **Extra walk (mine, not in the PR).** In the browser I picked Client C's money and typed a reason. Meanwhile another person took all of Client C's money through the API. Pay then read "Only CAD 0.00 is available.". After the read again the choice list was gone (0 radios), "Available … CAD 0.00" showed, and Pay was off. Nothing was written. A deposit of the Bill-to's own money on that case was refused: "This case is another client's. Nothing was saved." (trust/service.ts:379). So today only the case's client holds money on a case.

## Findings
1. **Nit: stale choice state.** pay-from-trust.tsx:54-56. If the picked payer drops out of `others` after a read again, `source` keeps its key, but `picked` becomes null and `fromAvail` falls back to the Bill-to's `available`. A Pay with no radio ticked would then send no `pick` and use the Bill-to's own money. This cannot happen today: the Bill-to and another payer never both hold money on one case (service.ts:379, shown in the walk above), and the button stayed off. It becomes a real problem the day a second party may hold money on a case. Fix: when `source` is neither OWN nor a key in `others`, set it to null (an effect on `others`) and treat it as "nothing chosen".
2. **Nit: plain words before a choice.** pay-from-trust.tsx:123 and :150. With nothing chosen, the panel header reads "Available from Client P …: CAD 0.00" and the amount hint reads "Up to CAD 0.00, the lower of what is available…". Meanwhile the line below offers "Use CAD 500.00 held for Client C…". Fix: before a choice, show "Choose whose money pays this invoice." in place of the figure and the hint.
3. **Nit: a claim no test proves.** money-out.ts:98. The PR claims "the lower of what it holds on that case and its whole balance". No case covers a whole balance below the case's sum, so dropping `Number(r.whole)` from the `Math.min` stays green. Impact is limited: the route checks the amount again under the lock. Fix: one API assertion where another case's reversal leaves Client C's whole balance below the case sum (P-634).

## Questions (left-out work, P-582)
* Taking another case's money from this panel (`pick.caseId`, the other half of r4) is not offered. The panel comment says so. The Lead should confirm an X-row exists for it.

## Journey test (reviewer role; the one score for this check)
Journeys: (1) a Billing person pays Client P's invoice from Client C's money on the same case: main path, keyboard Tab and Space. (2) Pay with nothing chosen. (3) A pick with no reason. (4) Over the available amount after another person took some. (5) Another person took all of it. (6) A USD invoice on the same case. Data was checked in the database after each one.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | R4a: CAD 400.00 paid; database row correct |
| Next step obvious | 1 | "Whose money pays this invoice?", the reason field appears only after a pick (screenshot fo7s3b-pick-panel-1440.png) |
| Plain words | ½ | Nit 2 (CAD 0.00 before a choice) |
| Feedback and state | 1 | Refusal words and new figure (R4c); in my walk (5) the choice was cleared and Pay turned off |
| Correct data | 1 | payer, case, by, reason, at; nothing written on any refusal |
| Error recovery | 1 | R4c: the lower amount pays |
| Accessibility and screen sizes | ½ | axe 0 serious on the pick panel at 1440, keyboard reach; panel with a pick not checked at 375 px |
| Speed | ½ | No noticeable wait; LCP/CLS not measured with JOURNEY_STRICT |
| Visual quality | 1 | Panel clear, the Bill-to's own line shown as off with CAD 0.00 |
| Trust and sources | 1 | "Unconfirmed: no counsel", who and when stated |

**Journey score: 8.5/10, pass (8 or more, no 0).** Not tested: a real screen reader, an unaided walk by an intended user (D17/D20 stay with the founder), 375 px with the pick open.

Reviewer: Approve dcc08c8aaece1ef508daacd562774b66cada07fd
