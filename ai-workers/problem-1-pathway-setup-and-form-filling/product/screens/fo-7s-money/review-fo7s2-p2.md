# Review: FO-7s2 part 2 (R1.57, card payment of invoiced fees): the client's pay page, Stripe's return page, Copy pay link

Round 1, the full review. Branch `claude/wizardly-lamport-xqwm0a`, head `bb8f845264ca601516c46f154879b5842428b0f8`, against `origin/main` `7b671f0ae` (the merge base). The PR is risky: it touches money, a public page and a shared contract (REVIEW.md §5). The reviewer did not build it. I followed root `REVIEW.md` with the screen-review and journey-test skills (reviewer role).

**Summary: 1 Important, 3 Nit, 0 Pre-existing.** The product code does what the PR says, and I found no bug in it. One commit also deletes four files from another row's evidence (I1).

## What I checked
* **Diff.** 16 files: +498 / −12.
* **Server code this PR calls.** It is already on main: `api/src/client-money/card/{pay,routes,failures,fake-pay-page}.ts`.
* **The PR's own check on my own isolated copy** (`rev`, port 4790, `AI_LIVE=off PLATFORM_IDENTITY=local`, fresh database). `check_fo7s2_pay_browser.ts` gave **37/37**.
* **My own probes** in a scratch Playwright script, on the same copy:
  * a staff browser opening the pay link;
  * 400, 1024 and 375 px, and 512 px as a stand-in for 200 % zoom;
  * the return page opened with nothing paid;
  * a malformed token, and a bad token on `/done`;
  * a double click on Copy pay link;
  * a long right-to-left line description.
* **Graph.** I ran `graph.mjs`.
* **Clean-up.** The copy is stopped. The working tree is unchanged apart from this file.

## Findings
**I1 (Important, rule 12 from `rules/review-judgement-rules.md`: stage paths by name, and every file in the diff belongs to the row; bug class "unrelated files staged").**
* **Where:** commit `bb8f845` ("check_fo7s1_invoices_browser DW3 expects Copy pay link") also deletes four tracked PNGs: `product/screens/J-57/screenshots/w1-card-payments-1440.png`, `w2-invoice-pay-link-1440.png`, `w3-pay-page-1440.png` and `w9-money-payments-1440.png`.
* **Why it matters:** they are J-57's journey evidence, not FO-7s2 part 2's. Neither the commit message nor the row names them. `FO-7c/review-part2a.md:60` still cites them. AGENTS.md rule 8 says records keep their facts.
* **Failing scenario:** once this merges, J-57's evidence and the FO-7c review's reference point at files that no longer exist, and nothing records why.
* **Fix:** `git checkout 7b671f0ae -- ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/J-57/screenshots/` in a new commit. If the shots really should go (the earlier review found three of them are identical "Page not found" images), remove them in J-57's own row.

**N1 (Nit; bug class "header not set server-side").** `api/src/platform/http/web-static.ts:35` sends `Referrer-Policy: no-referrer` with the HTML only for `/link` and `/sign/…`, not for `/money/pay/…` (my probe: the HTML answer has no such header). The page adds a `<meta name="referrer">` once React has rendered (`pay-page.tsx:25-31`), and every fetch and the Stripe redirect go out with no referrer (P3 asserts this). The browser's default policy never sends the path to another site, so no token leaks. Even so, `pay-page.tsx:7`'s "as FO-7c's door" claims more than the code does. Fix: add `money/pay/` to that test in web-static, as FO-6cs did for `/sign/`.

**N2 (Nit; bug class "layout break").** `pay-link.tsx:27` puts its `basis-full` notice inside the header's action row (`detail.tsx:82`). After a copy, "Use a credit note" and "Download PDF" drop below the green notice, so one row of buttons becomes two rows with a notice between them (screenshot `detail-1440`, scratch only). Fix: show the notice after the action row, as `pdfProblem` does at `detail.tsx:88`.

**N3 (Nit; bug class "claim not under test").** `workspace.tsx:51-52` adds `/money/pay` to `PUBLIC` and `SIGN_LINK`: the page is never stored in a tab list and never takes over the shown tab. I checked this by hand: a signed-in staff tab opened the link, the token was not in sessionStorage, and no staff menu or tabs showed. No check asserts it, though. Fix: add one line to `check_fo7s2_pay_browser.ts` that reads sessionStorage after opening the link in the `so` tab.

## Concept fit (concept-pay-page.md, backlog row FO-7s2)
| Concept or Done-when line | Result |
|---|---|
| Card offered: firm, invoice, due date, lines, amount due, one "Pay CAD … by card" button, no amount field, no saved card | Met (P3) |
| Card not offered: "Online payment is temporarily unavailable", the details plus the "Message with your payment: INV-…" Copy button, else the contact line (AG-6-49 r1a/b) | Met (P2) |
| Account down between the read and the click shows the offline details | Met (P3, stubbed 409 `CARD_NOT_OFFERED`) |
| `/done`: "Payment received — your receipt is on its way", "being confirmed", invoice still Open, no second session | Met (P4) |
| Card pays: P-916 (card payment of an invoiced fee into the firm's operating account, never trust) | Met (P6: `1:CARD:OPERATING:30000`, no trust entry, Paid, link closed) |
| Failed card: the invoice stays unpaid and the reason shows on the pay page and the staff detail | Met (P7) |
| Bad, replaced or settled link: one not-found page | Met (P5) |
| No pay link on a deposit invoice or a trust request (P-567 (3): card money never into trust) | Met (P8, and `check_fo7q_reads` for PAY_LINK, which `actions.ts:32` serves only from the server's list) |
| Loading shows a skeleton | Partly: the words "Loading the invoice…". The button still appears only once the state is known. Part 1 was scored the same way (BIC-18 Partly), so this is not raised as a finding |
| PDF link on the pay page; firm logo (PF-13 optional) | Not built. There is no public PDF route (see Questions) |

## Code (risky-path checks)
* **Copy pay link: shown and secured by the server.** It appears only from the server's `allowedActions` (`actions.ts:32`: an owing invoice, the key `agent/payment:online`, never a deposit). The server route checks the C5 scope, a locked firm and the deposit rule again. A double click made exactly one audit line (`invoice.pay_link_made`), because the button is busy while the call runs.
* **Public page: no session, safe redirect.** It sends no credentials (`credentials: "omit"`, no bearer). The token is checked against the server's regex before any call. `safeCheckoutUrl` follows only https `*.stripe.com` with no user or password, or this origin's `/api/public/fake-rail/pay/cs_fake_…` with no query. The pure lines in the check cover a look-alike host, plain http, another origin and `javascript:`.
* **`cardFailure`: the shared read's new field.** It is read inside the detail's existing scoped RepeatableRead transaction, only for an ISSUED invoice with something due. It adds two indexed lookups, with no request per row. `lastCardFailure` hides a decline that is older than the last payment.
* **Shared contracts are consistent across the API, the web `Action` enum and the three checks:** `Action` gains `PAY_LINK` and `InvoiceDetail` gains optional `cardFailure`.

## Graph
G3 lists `POST …/invoices/:id/pay-link` as "no test reaches". That is a limitation of the tool: the path is built from `${M}`, or with `encodeURIComponent`. P1 calls it through the button, and the API calls appear in the check. Not a finding.

## Journey test (reviewer role; the one score for this check)
These are the check's walks plus my probes, all headless Chromium. I did not run `JOURNEY_STRICT=1`, so LCP and CLS were not measured.

**Journeys:**
1. Client pays by card, 375 px (P6).
2. Card declined, then retry (P7).
3. Account not connected, so the client pays offline (P2).
4. Account goes down between the read and the click (P3).
5. Client returns to `/done` before Stripe's event (P4), and opens `/done` with nothing paid. As the concept says, it reads "Payment received… being confirmed", and the redirect pays nothing.
6. Replaced, unknown, malformed or settled link (P5, probe).
7. Wrong role: Case Officer, no button, the API answers 403 (P1).
8. Deposit invoice and trust request (P8).
9. Staff copies the link twice (one audit line per click).
10. Long right-to-left description at 400 px: wraps, no sideways scroll.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | P6: paid on the hosted page, booked to OPERATING |
| Next step obvious | 1 | One button per state; the offline block says how to pay and what to quote |
| Plain words | ½ | The staff notice reads "The client's last card payment was declined: Your card was declined." (the processor's second-person words inside staff words) |
| Feedback and state | 1 | Busy buttons, "Nothing was charged", "being confirmed" |
| Correct data | 1 | One CARD payment of the full amount, no trust entry, one audit line per link, declined leaves Open and full amount due |
| Error recovery | 1 | Decline lets the card be retried; account down falls back to the offline details; a bad link gets one clear page |
| Accessibility and screen sizes | 1 | axe 0 serious at 375 and 1440 px; keyboard reaches the button; no sideways scroll at 375, 400, 512, 1024 and 1440 px |
| Speed | ½ | No wait over 1 s seen; LCP and CLS not measured |
| Visual quality | ½ | Pay page clean; staff action row split by the notice (N2) |
| Trust and sources | 1 | "You pay on Stripe's secure page. <firm> receives the payment; your card is not saved."; no trust word anywhere |

**Journey score: 8.5/10, pass** (8 or more, no 0). To raise it: fix N2, rephrase the staff decline line, and run with `JOURNEY_STRICT=1`.

## Questions (left-out work, P-582)
1. **"Send pay link"** (backlog row FO-7s2, invoice detail) is not in this PR, and no route exists for it. Needs an X-row or to be named as FO-7s2 part 3.
2. **The pay page's PDF link** (concept "Card offered" row) needs a public, token-keyed PDF route that FO-7c does not have. Needs an X-row.
3. **The firm logo from PF-13** (optional in the concept) is not built.
4. **`api/src/client-money/card/pay.ts:39` still says the path is "Sample … until that part confirms it".** This part confirms `/money/pay`, so the comment is now stale.

## Could not check
* Real Stripe test mode (j_57 part 5).
* A real screen reader.
* A visible-browser walk by the intended user (D17/D20 stay with the founder).
* `JOURNEY_STRICT` timings.

Reviewer: Changes bb8f845264ca601516c46f154879b5842428b0f8

## Round 2 (diff only, P-277)

Head `198ad5d2ea4f52ca0be6f1fbdd78456f197674ff`. I read only `git diff bb8f845..198ad5d`: 10 files, +214 / −19. Seven are code or test files (`pay/contract.ts`, `pay/pay-page.tsx`, `invoices/detail.tsx`, `check_fo7s2_pay_browser.ts`). The rest are the restored J-57 shots and the round 1 reports. This is the last round allowed.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.** I1 is fixed. N2 and N3 are left as Nits, as the PR says. The fix for breaker M1 adds one new Important (I2 below).

### Earlier findings
| # | Status | Evidence |
|---|---|---|
| I1 (J-57 screenshots deleted) | **Fixed** | `git diff origin/main --stat -- product/screens/J-57` is empty; the four PNGs are back (a73382a) |
| N1 (no-referrer claim) | Fixed: comment only | `pay-page.tsx:6-8` now says what the code does. The server header is still not sent; left as a Nit, which is allowed |
| N2, N3 | Left as Nits | Listed in the PR; not outside the rules |
| Breaker M1 (false "Payment received") | Fixed for the cases reported: typed or forwarded `/done`, unknown link, decline then `/done`. "Amount paid by card" is gone | Check lines P4 fail ×2, P7 fail (break M1); my run |
| Breaker m1, m6 | Fixed | `[overflow-wrap:anywhere]` at `pay-page.tsx:98,126` and `detail.tsx:87`; `declinedWords` in `contract.ts:54`; the check covers 600 characters at 375 px and the full stop |

### New finding
**I2 (Important; bug class "wrong state on a money page / order of checks"; root cause, not symptom).**
* **Where:** `web/src/modules/client-money/pay/pay-page.tsx:123` (`if (a.declined)`) runs before the started-here check at `:130`. `declined` is `lastCardFailure` (`api/src/client-money/card/failures.ts:12-20`), which stays set until a payment row exists.
* **Failing scenario:** a client's first card is declined, then they pay with a second card. On Stripe's hosted Checkout the client retries on Stripe's own page, which sends `payment_intent.payment_failed` for the first card. With the fake rail, they come back to the pay page and click Pay again. Stripe then sends the same tab to `success_url` (`/done`) as soon as the second card succeeds. The concept's own premise (AG-6-17, "being confirmed") is that the event that books the payment may not have arrived yet. So the page reads an answer that still has `declined`, and it shows **"Not paid: the card was declined … Nothing was charged and the invoice is still unpaid. You can try again"** plus "Back to the invoice to try again", even though the card was charged. The page reads once (`staleTime: Infinity`, no re-read), so the words stay. The client is told the opposite of the truth about money, and is invited to pay a second time. Before the event is booked, the pay page still offers "Pay CAD … by card".
* **Repro (my copy rev2:4792, scratch `r2/race.mts`):** stub `GET /api/public/pay/<token>` with the real answer shape plus `declined: "Your card was declined."` (the answer before `checkout.session.completed` is booked). Set the mark that `markStarted` writes on the retry click, and open `/done` in that tab. Result: `data-pay-state="declined"`, "Not paid: the card was declined…". Screenshot `/tmp/claude-0/s/540728848680/scratchpad/r2/done-after-retry-375.png` (scratch only). Neither the check's P6 nor its P7 covers decline-then-success: P6 pays with no earlier decline, and P7 never pays.
* **Fix:** in the tab that went to the hosted page, trust the return, because the processor sends the tab to `success_url` only after a payment. Order the checks as 404 → `here` ("received, being confirmed") → declined → not-started. Then the PayPage clears the mark when it loads (`cancel_url`, Back, or a decline return lands there), so the round 1 case still shows "Not paid": decline, back on the pay page, then `/done` typed. `markStarted` sets the mark again on the next click. Add a check line: decline, Pay again, `/done` with the answer still showing `declined` (route stub) → "Payment received… being confirmed".

### Rerun
* `check_fo7s2_pay_browser.ts` on my own fresh copy (`rev2`, port 4792, `AI_LIVE=off PLATFORM_IDENTITY=local`): **42/42**. The copy is stopped and its database is dropped.
* The working tree is unchanged apart from this file.

### Journey test (reviewer role, round 2)
I re-walked journeys 2 and 5 on the new code: a typed `/done`, an unknown link, `/done` after a decline, and decline then retry then return (I2). The other journeys are unchanged from round 1.

| Criterion | Score | Change from round 1 |
|---|---|---|
| Task completed | 1 | |
| Next step obvious | 1 | |
| Plain words | ½ | |
| Feedback and state | 1 | `/done` no longer claims an unproven payment |
| Correct data | ½ | Down from 1: after a decline and a successful retry, `/done` says "Nothing was charged" (I2) |
| Error recovery | ½ | Down from 1: recovering from a decline ends on "try again" after the client has paid (I2) |
| Accessibility and screen sizes | 1 | The long decline reason now wraps at 375 px |
| Speed | ½ | |
| Visual quality | ½ | N2 left as a Nit |
| Trust and sources | 1 | "Amount paid by card" is removed |

**Journey score: 7.5/10, below the bar** (it needs 8 or more). It goes back to 9 once I2 is fixed.

Open Important: I2, `pay-page.tsx:123` (the `declined` check runs before the `here` check at `:130`). Failing scenario: decline, then pay with a second card, then return to `/done` before the payment event is booked. The page says "Not paid … Nothing was charged".

Verdict: Block 198ad5d2ea4f52ca0be6f1fbdd78456f197674ff
