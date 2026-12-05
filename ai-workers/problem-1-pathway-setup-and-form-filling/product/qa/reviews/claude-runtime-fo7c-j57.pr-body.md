tests only (a journey; no app code)

## R1.57-j57b (Lead 26, 5 Dec): W6 reads `declined`, and an optional fake-rail mode

**What and why.** FO-7s2 part 2 (#5084) sends a client whose card is declined back to `/money/pay/<token>`. There, `[data-pay-declined]` gives the processor's reason and says "Nothing was charged". #5084's hand-over said j_57 scored 11/24 on the fake rail, with W6 reading a field that does not exist (`lastFailure`). Three changes, all in `tests/journeys/j_57.ts`:
* **W6 reads the decline where FO-7c part 2b and FO-7s2 part 2 put it:** the door's `declined` (the processor's words), one audit line `payment.card_failed` on the invoice (the old check looked for `payment.failed`, which is the event's name, not the audit action's), and a new step for the client's pay page: `[data-pay-declined]` holds the door's words and "Nothing was charged", and the card button is still there.
* **Optional fake-rail mode, `J57_RAIL=fake`:** this is ignored when `J57_STRIPE_ACCOUNT` is set. On a local copy with no Stripe key, the server binds FO-7c2b part 2's fake rail and its own stand-in hosted page. The walk writes firm A's account ACTIVE by SQL (a stand-in, stated, as j_61 does), then pays with "Pay (test card)" and declines with "Decline (test card)". The browser blocks `stripe.com` and `fake-rail.example`.
* **Only Stripe can prove two steps, and they stay failing on part 5 in fake mode:** W1 (the account is ACTIVE as Stripe reports it) and W4 (Stripe's hosted page in test mode). In fake mode, a separate line, "W4 (fake rail)", records the fake page's pay. The Stripe test-mode lane (R1.57-j57a, walks-stripe.yml) is not touched: with `J57_STRIPE_ACCOUNT` set, every step runs as before, and W6 now reads the pay page after Stripe's decline.

**Done when:** on a fresh isolated copy with live AI off, `J57_RAIL=fake` j_57's W6 passes against the fake rail's decline, and every other step's result is the same or better. **Stop after 3 tries** (it took 2 runs to fix my own mistakes; the third run passed).

**Before and after** (each run on a fresh `isolated.sh j57b 4457 … PLATFORM_IDENTITY=local` copy, never :4400, live AI off, US$0). The page steps need FO-7s2 part 2, which is not on main, so the copies were built from **origin/main (577f4a0e6) merged with #5084's head (1225f7a51)** in a throwaway local branch, which was not pushed:

| Run | Score | Failing steps |
|---|---|---|
| Before: this PR's head 1f47a77, no Stripe | 11/24 | 13, all labelled part 5 (matches #5084's hand-over) |
| After, without the mode (default) | 11/25 | the same 13 plus the new W6 page step, all labelled part 5; no step got worse |
| **After, `J57_RAIL=fake`, run 1** | **24/26** | W1 "ACTIVE as Stripe reports it" and W4 "Stripe's hosted page (test mode)", both part 5 |
| **After, `J57_RAIL=fake`, run 2** | **24/26** | the same two |
| After, `J57_RAIL=fake`, main only (no #5084) | 12/26 | every failure names FO-7s2 part 2 or part 5 (a fail test: W6's page step is red without the declined notice) |

Each W6 step passes in fake mode: the decline sends the client back to the pay page; the invoice stays unpaid (30,000 due, no payment); `declined` holds "Your card was declined." with exactly one `payment.card_failed`; and the pay page says "Your last card payment was declined: Your card was declined. Nothing was charged and the invoice is still unpaid. You can try again." W3, W5 (the payment is received into OPERATING, no trust entry, one receipt, Paid) and W9 also pass on the fake rail now.

**Mutation (round 1 fix, run):** change the test's `FAKE_DECLINE` message to the app's fallback "The card was declined.", and both W6 reason steps go red (22/26). That shows they require the processor's own words. Also: remove `why.includes(words)` and the W6 page step no longer ties the page to the processor's words. The main-only run is the real fail case: without #5084's notice, W6's page step is red. If you put back `action = 'payment.failed'`, the W6 reason step goes red (0 audit lines).

**Checks:** j_57 runs as in the table above (exit 1 by design: the part-5 steps fail until R1.57-j57a's Stripe run). `typecheck.mjs` shows no error in j_57.ts; its 5 "new" errors are in other files of this 29 Nov base. Per P-270 I did not merge main, because there is no conflict. eslint on the file: clean.

**Duplicate check:** searched BACKLOG*.md (`j57b`, `R1.57-j57`), open PRs (`j_57 fake`: only #5084 and this one) and main's tests (no j_57.ts). Nothing found.

**Docs read:** none (no new library API; Playwright's `waitForURL` with a URL predicate, as in #5084's check).

**Item proof:** none from this PR alone: R1.57 is Proven only after R1.57-j57a's Stripe test-mode run.

**Cost:** US$0; no Stripe call (the fake rail, with the processor's hosts blocked). **On the demo:** nothing.

**Review (R1.57-j57b, Opus, diff-only; record `product/screens/J-57/review-j57b.md`; no breaker, test-only):**
* Round 1 (0b038c58): **Changes**. The reviewer re-ran the walk and also got 24/26. **I1:** the W6 reason steps checked only that some words were present, so the app's fallback would have passed. Fixed in ec06ff97: the words must be the processor's (the fake's `FAKE_DECLINE`, never `DECLINED`), and the trail's words must equal the door's. **N2:** fake-mode labels now name the SQL stand-in. **N3:** no 15 s wait when nothing was declined. After the fix: fake 24/26 twice, default 11/25.
* Round 2 (ec06ff97): **Approve**, 0 findings. Round 3 (records only: this body and the gate lines, j_57.ts unchanged): see the gate lines file.
* Copilot: no findings on this PR (it has not reviewed the draft).

---

## Earlier (part 0, 25 Nov)

tests only (a journey; no app code)

**What and why.** This is part 0 of R1.57's approved shape (`product/screens/FO-7c/shape-r1.57.md`, Lead 4 on #3633). Lead 5 split it out of #3633 (12:20 IST 25 Nov) to keep that PR under 800 lines (P-610).

`tests/journeys/j_57.ts` walks these steps:
* **W1, the payment account:** Active only as Stripe reports it, never seeded; the concept's Getting paid words; a non-Owner gets 403.
* **W2, the pay link:** full amount only; a part amount is refused; a trust request gives none.
* **W3, the client:** the door and the pay page.
* **W4, the card:** Stripe's hosted page in test mode, card 4242.
* **W5, booked:** to OPERATING, never trust, one receipt, the invoice Paid.
* **W6, a declined card:** 4000 0000 0000 0002; the invoice stays unpaid and shows Stripe's reason.
* **W7, account down:** the offline details.
* **W8, walls:** another firm gets 404; an unknown or settled link gets the same not-found.
* **W9, by screens to R1.58's first step:** Money › Payments.

It is written first (P-606): every step whose part is not on main fails, and its label names the parts it needs (`needs …`): FO-7c part 2a (#3633), part 2b, FO-7s2 parts 1-2, FO-7s3a part 1 and part 5 (test mode through `J57_STRIPE_ACCOUNT` and the walk's Stripe key).

**Done when:** `tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_57.ts j57 4457` runs to its summary on an isolated copy (`isolated.sh j57 4457 … PLATFORM_IDENTITY=local`, never :4400), and every failing label names a missing part. With #3633's code it scored **10/24**, with every part 2a step passing; it scores the same with a fake account id. Before #3633 merges, on main, the part 2a steps fail as well.

**Rules settled:** none here; this is a test file, and the rules belong to each part.
Card unchanged: no module card; a journey under `tests/journeys/`.

**Review:** two rounds, each a fresh reviewer. Round 1 was Changes, with five Majors fixed. Round 2 approved (journey score 8.5/10). Records are in `product/screens/J-57/`. The remaining Minors go to part 5.

**Question for the tech lead:** whether W9 needs FO-7s3a part 1 in R1.57's chain (comment above).

**Duplicate check:** no `j_57.ts` on main or in any open PR (#3633 held it until this split), and qa's journeys list has no J-57 draft.

**Cost:** US$0; no Stripe call without the test account. **On the demo:** nothing.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTnsPF3r4Y45mpnuq9
