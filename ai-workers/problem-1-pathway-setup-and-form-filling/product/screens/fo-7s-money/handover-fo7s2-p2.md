Shared contract changed: FO-7q's actions table (`api/src/client-money/reads/actions.ts`) gains `PAY_LINK`; the invoice detail read (`reads/invoices.ts`) gains `cardFailure`. No migration.

**What and why.** This is FO-7s2 part 2 for R1.57, card payment of invoiced fees (BACKLOG FO-7s2). Lead 23 asked for it on 5 Dec, under founder decision P-916: a client pays an invoiced fee by card through the firm's own connected account; the money is booked to operating, never to trust; a failed card leaves the invoice unpaid and shows the reason. It reuses the unfinished branch `claude/runtime-fo7s2-pay-page` (26 Nov, 2 commits, its check never run). That branch was stale (based on 25 Nov), so this PR starts from a fresh branch off main and carries over what still held.

* **The client's pay page** at `/money/pay/:token` needs no login and has its own plain frame. It shows the firm, the invoice, the amount due and one "Pay CAD … by card" button. There is no amount field and no saved card.
  - When the card is not offered, the page says "Online payment is temporarily unavailable", then shows the firm's operating details or its contact line. It never shows a card form (AG-6-49 r1).
  - **New:** after a declined card, the page shows "Your last card payment was declined: <the processor's reason> Nothing was charged and the invoice is still unpaid. You can try again." (FO-7c part 2b's `declined`).
* **The return page** at `/money/pay/:token/done` says "Payment received — your receipt is on its way" and shows the invoice as "being confirmed". The redirect itself pays nothing (AG-6-17).
* **Copy pay link** on the invoice detail:
  - It is shown only when the server's `allowedActions` include `PAY_LINK`: an owing invoice, the `agent/payment:online` key, and **never a deposit invoice** (P-567 (3)).
  - The old branch decided this in the browser, which broke BR-10 ("actions only from allowedActions") and missed deposits.
  - **New:** when the client's last card was declined, the staff invoice shows "Card payment declined" with the reason.
* **Safety:**
  - The page follows only Stripe's https pages, or this copy's own fake pay page on the same origin. The old branch's `fake-rail.example` allowance would have refused main's real fake page.
  - `/money/pay/<token>` is public in the workspace and, like `/sign/<token>`, is never stored in a tab list, because the address holds the link's token.
  - The page sends no Referer.

**Plan → done:** (1) carry over the old branch's 6 files onto main; (2) `PAY_LINK` in the actions table, plus `cardFailure` in the detail read; (3) the declined reason on both pages; (4) a same-origin rule for the fake page; (5) keep pay-link addresses out of the workspace tab lists; (6) extend the check with a real pay and a real decline on FO-7c2b part 2's fake rail.

**Done when:**
* `check_fo7s2_pay_browser.ts` passes on an isolated copy, with a pass and a fail test per rule:
  - **P6:** the card pays, giving one `CARD` payment of the full amount into `OPERATING`, no trust entry, the invoice Paid and the link closed;
  - **P7:** a declined card shows its reason and "Nothing was charged"; the invoice stays unpaid (no payment, status Open); the staff invoice shows the reason;
  - **P8:** a deposit invoice gets no Copy pay link and the API refuses one; a trust request gets no pay link and opens no card form;
  - **P1-P5, K:** link, offline, card, return page, one invoice per link, 375 px, keyboard, axe-core.
* `check_fo7q_reads.ts` (PAY_LINK pass and fail) passes.
* j_57 (expat-ready/xpatready#3692) is green twice on an isolated copy. **See the question below:** its Stripe test-mode steps cannot run in a cloud copy.
* The reviewer and the breaker Approve the head; `ci` and `pr-suites` are green.

**Stop after 3 tries** on the same test.

**Checks and results:** each run used a fresh isolated copy, never :4400, with live AI off.
* `check_fo7s2_pay_browser.ts`: **45/45 twice**, on two fresh copies, exit 0, at 574f0e6.
* `check_fo7q_reads.ts`: 56/56, exit 0.
* `check_fo7s1_invoices_browser.ts`: 36/36, exit 0. DW3 now expects Copy pay link.
* `check_fo6cs_signing_page_browser.ts`: 86/86, exit 0. This covers the workspace tab rule for signing links.
* `check_fo7s3b_pay_browser.ts`: 35/35, exit 0.
* `typecheck.mjs`: PASS, no new type errors (15 known), exit 0.
* `graph.mjs --check`: exit 0.
* `count-any --against origin/main`: 413, the same as the base, exit 0.
* `run-suites --changed` selects ALL, because `workspace.tsx` is shared. I ran the suites of the files I touched; the PR's GitHub check runs the rest.
* **j_57** (#3692's file, against this branch): **11/24**. Every failing step is labelled "part 5 (test-mode proof)": it needs a real Stripe test account (W1 ACTIVE from Stripe, W3 card offered, W4-W6 on Stripe's page, W9).
  - W2 "pay link by screen" (FO-7s2 part 2) now passes.
  - **What j_57 still needs:** (a) the Stripe test key, the account and the hosts (question below); (b) W6 reads `pub2.body?.lastFailure`, but FO-7c part 2b's door answers `declined`, so W6 fails even on Stripe until it reads `declined`; (c) optionally, a fake-rail mode, so that every step but "test mode" itself runs on a lane copy, as this PR's P6/P7 do.

**Duplicate check:** searched BACKLOG*.md (FO-7s2, "pay page", "pay link"), open PRs (`pay-link`, `pay page`, FO-7s2), main's code (`web/src/modules/client-money/pay/` absent; no `PAY_LINK` action) and `qa/BUGS.md`; found only the unfinished branch `claude/runtime-fo7s2-pay-page` (no PR), which this replaces.

**Docs read:** none (no new library API; Playwright and zod calls as in the old branch and the sibling checks).

**Mutation:** remove `f.deposit !== true` from PAY_LINK → check_fo7q_reads "FO-7s2 part 2 fail" and check_fo7s2_pay_browser P8 go red; remove `{card && a.declined ? …}` → P7 pass goes red.

**Touches outside the row's list (named):**
* `api/src/client-money/reads/actions.ts` and `invoices.ts`, because BR-10 keeps actions on the server and the reason belongs in the read;
* `web/src/components/workspace.tsx`, for the token safety above;
* `tests/check_fo7q_reads.ts`, because the Owner's list now includes PAY_LINK.

**On the demo:** after the merge, open an issued invoice at `/money/invoices/<id>`, press Copy pay link and open the link in a private window. With no connected account you see the offline details.

**Cost:** US$0. No Stripe call, live AI off.

**Review (2 rounds, Opus):**
* **Round 1 (bb8f845):**
  - Reviewer: Changes. **I1:** a cleanup after a local j_57 run deleted J-57's screenshots; restored in a73382a. N1 was fixed; N2 and N3 stay as Nits.
  - Breaker: Changes. **M1:** `/done` said "Payment received" after a decline or for a typed or dead link; fixed in 198ad5d. m1 and m6 were fixed; m2-m5 are listed below.
* **Round 2 (198ad5d):**
  - Reviewer: **Block** (the limit was reached with **I2** open). Breaker: Changes (**M2**, the same bug): after a decline, a second card's return to `/done` said "Not paid".
  - Fixed in 520cd08: the tab that went to the hosted page trusts the return, and the pay page clears the mark. m7 (Pay, then Back, then a typed `/done`) was fixed in 574f0e6. Each fix has a pass and a fail line.
  - **No review has seen 520cd08..574f0e6.**
* **Minors left (follow-up rows for the tech lead):**
  - m2: a pay page left open shows a stale amount; the server charges only what is due.
  - m3: after the invoice is settled elsewhere, a click shows "no longer valid" next to the still-visible Pay button.
  - m4: focus after Copy pay link.
  - m5: a double click makes two links.
  - N2: the notice sits in the action row.
  - N3: no check asserts `/money/pay` is kept out of the tab lists.
  - Out of scope for this part: "Send pay link" (R1.57-later), a PDF link on the pay page (needs a public PDF route), PF-13's logo, and a stale "Sample path" comment at `card/pay.ts:39`.

**Questions**
* **Question for the tech lead (round limit):** the reviewer's round 2 Block (I2) and the breaker's M2 are fixed in 520cd08, and m7 in 574f0e6. REVIEW.md §6 lets the tech lead choose a fresh reviewer for the whole head, or write `Lead allows round 3:`.
  - **Recommendation:** a fresh Opus reviewer plus a breaker on 574f0e6. The diff since round 2 is small: the order of the `/done` checks, the mark clearing, and 3 test lines.
* **Question for the tech lead (opening this PR):** this lane's `gh api` call to open the draft PR was refused by the session's permission settings, so the branch is pushed with no PR. Please open the draft PR from `claude/wizardly-lamport-xqwm0a`, using this body. Then mark it ready and add the label only after the fresh reviewer and the breaker Approve the exact head.
* **Question for the tech lead (j_57, Stripe test mode):** j_57's steps W1, W4, W5, W6 and W9 need a Stripe test secret key, the firm's test connected account (`J57_STRIPE_ACCOUNT`, P-824) and network access to `api.stripe.com` and `checkout.stripe.com`.
  - This cloud copy has none of them: the proxy refuses both hosts (403), and there is no key.
  - So "j_57 green twice" cannot be proven here. Everything else in j_57 that this part owns is proven on the fake rail.
  - **Recommendation:** run j_57 on the Mac copy with the sandbox key and the account, or give this environment the two hosts and a test key. Separately, j_57 still needs two edits, listed in the PR comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSCS9txoEACj7sDN28
