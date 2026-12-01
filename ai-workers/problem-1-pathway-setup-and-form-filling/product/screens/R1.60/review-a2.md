# R1.60 part a2: review round 1 (PR #4480, head 6dbe6b74fedbbffdc2e63685566a95ec0e674b50)

Reviewer (Opus), 1 Dec. Round 1, a full review of the exact head (REVIEW.md §6). This is a money PR, so it counts as risky (REVIEW.md §5).
What I judged it against: `screens/R1.60/rules.md` part a2, which means R7, R9, R10, R11, R17, B5, B6, B9 and cases 8-11 and 16.
What I read: `git diff origin/main...6dbe6b74` (13 files), the PR body, `tests/journeys/j_60.ts`, the trigger `money_trust_request_write` (migration 20261130131500), `money_payment_write`, `on-signed.ts` and the fo_retainer status enum.
No code was changed and nothing was committed.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran (this copy, never :4400)
| Command | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_send.ts` | **44 passed, 0 failed**, exit 0 (its own scratch database) |
| `npx tsx --tsconfig api/tsconfig.json tests/check_fo7t_trust.ts` (#3033's ordinary requests, after the Paid change) | **62 passed, 0 failed**, exit 0 |
| `tests/journeys/j_60.ts` on an isolated copy `rvj60` at :4437 (runtime range), built from this head | **19/23**. W5, W6, W7, W8, W8b, W9 (fail and pass) and W12 all pass. The 4 red steps are W3b and W4 (no screen yet: the Needs you label gap, and FO-7s3a part 2) and W11 pass/fail (part b, R13). Each one names its part. |
| `tsc -p api/tsconfig.json --noEmit` | Not proved here: the local tsc ran out of memory (8 GB heap). The `types` CI job was skipped on this draft head, so it must be green when the PR is marked ready. |

## How the rules are met (checked, no finding)
- **R7 / B7, trust details missing** (`service.ts:175-176`). Send is refused with 409 NO_TRUST_DETAILS ("Add your trust payment details …"). The request stays PREPARED with no number: the refusal is thrown inside the transaction, before the `sentAt` write. Case 8 fail and j_60 W5 prove it.
- **B5, the number at Send.** `service.ts:179` sets `sentAt`. The trigger (`OLD.sent_at IS NULL AND NEW.sent_at IS NOT NULL`) runs `money_trust_on` again and calls `money_take_number(…'TRUST_REQUEST')`, and the code reads back the returned `number`. A Don't send request can never get a number: the trigger freezes every column of a cancelled row, and case 11 shows Send and Edit both get 409 CANCELLED.
- **B9, no card and no pay link.** The `deposit_request` wording (`samples/fo7t-trust-wording.txt:46-54`) has the number, total, tax, deposit and trust details, and no link or card. Case 8 checks there is no "card", no URL and no attachment.
- **Amounts.** `on-signed.ts:88-89` stores amount + tax = the total, including when prices include tax (the amount is the row minus the tax inside it). So Send's `r.amount + tax` (`service.ts:180-189`) and the read's `due` never count the tax twice. Edit amount caps each figure and their sum at MINOR_MAX (`service.ts:58-60`), which fits the integer column. Both figures are whole numbers and the sum stays far below 2^53. Case 10 covers the 7 bad bodies.
- **Locking and concurrency.** Send, Edit amount and Cancel all take `select … for update` on the request row (`service.ts:152`, `:329`). Prisma's default is READ COMMITTED, so two Sends at once run one after the other. The second one's FOR UPDATE re-reads the committed row, sees `sent`, and gets 409 ALREADY_SENT. One number, one audit line, and one email, because the email goes only to the transaction that committed. Send against Edit, and Send against Don't send, run in sequence the same way. Trust being turned off mid-flight is also caught by the trigger's own `money_trust_on`. A payment can never land on a PREPARED request: `money_payment_write` requires `sent_at IS NOT NULL`. So Edit amount cannot pull the amount below money already received.
- **The email goes after the commit** (`service.ts:186-189`). `email()` never throws, and a failed send is reported as `NOT_SENT` without rolling the request back. This is #3033's pattern (see P1).
- **R9 / C5 and firm walls.** The scope is read before the transaction (the r9-M1 shape). `heldPrepared` returns 404 when trust does not show, the row is another firm's, or the caller's scope does not hold the case or party. The checks run in that order, before any state check, so an unseen request looks exactly like a missing one. Both routes need `agent/payment:record`. Case 9 shows 403 for the Case Manager and Case Officer, 404 for firm B, 404 for an out-of-scope caller, and a pass once the party is in scope. The G5 adapter is firm-scoped: `v.firm_id = $firm` and the join on `firm_id` (`signed-read.ts:14-15`).
- **R10, Edit amount.** It works on PREPARED requests only (B6: #3033's unsent request gets 409 NOT_PREPARED). The body is strict and the currency must be the request's own. Each change writes one audit line with before and after values, and re-entering the same figures writes nothing. Once the request is sent, Edit gets 409 ALREADY_SENT.
- **R11, Don't send.** This is #3033's cancel route. A reason is required. The audit line has `dontSend: true` and the summary says the request has no number. A replay of the signing after a cancel writes nothing (B4). A request that was sent and then cancelled keeps its DR- number.
- **R17 and failing closed.** Without a reader, Send gets 409 RETAINER_CHECK_UNAVAILABLE (`service.ts:173`). If the version is no longer signed, Send gets 409 RETAINER_NOT_SIGNED with R17's exact words and `offer: ["cancel"]`, and nothing is cancelled automatically. The app wires in the real adapter (`features/client-money-trust.ts:67`). Its route case proves the wiring, and an adapter that always answers "signed" fails the contract.
- **Paid and Part paid for #3033's requests** (`reads.ts:44-46`). `due = amount + (tax ?? 0)`, and #3033's requests never have a tax (`money_trust_request_estimated_tax_check` allows a tax only when `prepared_at` is set), so their status and "more than requested" note are unchanged. check_fo7t_trust passes 62/62. No other read works out a trust request's Paid status (grep for `Part paid` in `api/src` finds only this one).
- **R1, no invoice.** Case 15 runs in this check: no `money_invoice` row is written, and no invoice code is reachable from Send or Edit.
- **§9 judgement rules.** Every file in the diff belongs to the row (rule 12). Nothing is bought or signed up for (rule 80). The figures are labelled Sample and "Unconfirmed: no counsel" is stated.

## Findings

**1. Nit: `api/src/front-office/retainers/signed-read.ts:14-16`. Bug class: over-broad check.**
The adapter answers from the retainer's status and ignores which version it was asked about. So any version of a retainer that is SIGNED or SIGNED_OFFLINE answers "signed", including a draft version from before an edit. The port's own sentence is "a signed version". This is safe today: part a1 only keys requests by the version that was signed, and a signed status is final. The fix is to add `and v.n = r.current_version` (signed versions are write-once, so the current one is the signed one), and to add a contract case: "an earlier version of a signed retainer answers false".

**2. Nit: `api/src/client-money/trust/service.ts:193-197`. Bug class: inconsistent state guard.**
Edit amount only checks that trust shows (`heldPrepared`). So it still takes a new amount when trust is answered NO, or when the retainer is no longer signed, even though Send refuses both. R10 asks only for PREPARED, so this is within the rules. But the person is editing a request that cannot be sent. The fix is to run `trustOn` in `editAmount` too (or say in the answer that it cannot be sent yet). The FO-7s3a screen can also grey out Edit.

**P1. Pre-existing: `service.ts:186-189` (and #3033's `createRequest`, `service.ts:136-138`). Bug class: no retry after a side effect fails.**
If the client has no email address, or the mail fails, the request is still Sent with a DR- number (`email: "NO_ADDRESS" | "NOT_SENT"`), and a second Send gets 409. Nothing can send it again. For a deposit request B4 makes this worse: a second deposit request cannot be prepared for the same version. The person has to use an ordinary #3033 trust request instead. This is #3033's design, copied on purpose, and the answer does say `NO_ADDRESS` / `NOT_SENT`. Fix it in a later row ("send again"), for example together with G4's pay link row.

## Questions (left-out work, P-582: for the Lead's X-rows)
1. **The Needs you item is not cleared** after Send or Don't send (`NotificationPort` only has `notify`). The PR names this. It needs an X-row.
2. **"Send again" for a sent request whose email failed** (P1). Recommend one X-row covering both #3033's and the deposit requests.
3. **G5 when AG-05's undo lands.** The adapter reads the retainer's status without a lock (`signed-read.ts:14`). Once "Marked signed by mistake" exists, the undo and Send can race. Recommend that AG-05's row takes `for share` on `fo_retainer` here, or that the undo locks the deposit request, and that it adds Finding 1's version check.
4. **The BACKLOG row for part a2** is missing on main (the PR's Question 1). I agree with the recommendation: add it, using the PR's Done when line.
5. **j_60's W12 label** still says "#3681's read compares the amount alone: its named gap for part a2". This PR closes that gap. The file is qa's, so qa should reword it when part b lands.

## Journey test (reviewer role, journey-test skill)
This PR has no screen: the Money › Trust list and its buttons belong to FO-7s3a. So I walked the journey through j_60's route and database steps on my own isolated copy (:4437), not in a browser. I did not run the screen criteria (axe, widths, keyboard, visual) because there is nothing to render. A real screen reader and an unaided walk by an intended user stay with the founder (D17/D20).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W5-W9 and W12 pass. The person sends, edits and cancels, and the client's payment then reads Paid. |
| Next step obvious | 1 | Each refusal names the next step: "Add your trust payment details …", R17's "Cancel this request with a reason, or sign the retainer again", `offer` on both. |
| Plain words | 1 | The 409 texts and the email are plain sentences ("Please pay CAD 1,130.00 … This includes CAD 130.00 estimated tax …"). |
| Feedback and state | 1 | The read says Prepared → Sent → Part paid → Paid, with `totalMinor`. Every refusal says "Nothing was sent / changed". |
| Correct data | 1 | Checked in the database: figures, one audit line each, one email, the DR- number only at Send, no number after Don't send, no invoice. |
| Error recovery | ½ | Missing details: fill them in, then Send works. A double Send is safe. But an email that failed cannot be re-sent (P1). |
| Accessibility and screen sizes | N/A | No screen in this PR. |
| Speed | 1 | The route steps answer at once on the isolated copy (whole journey well under a minute, including signing). |
| Visual quality | N/A | No screen in this PR. |
| Trust and sources | 1 | Sample figures labelled, tax "Unconfirmed: no accountant", no AI. |

**Score: 7½ of the 8 criteria that apply here (9/10 scaled). It passes, and no criterion is 0.** It is not a screen score: the screen's journey score belongs to FO-7s3a's check.

## Verdict
No Important finding is open. The two Nits and P1 do not block, and the Questions are for the Lead.

Reviewer: Approve 6dbe6b74fedbbffdc2e63685566a95ec0e674b50
