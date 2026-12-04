## What and why
R1.60 (deposit request on signing) j_60 W4: a person must see a client's prepared deposit request and act on it. The actions exist on the API (#4480) and part 1 (#4804) lists a client's requests, but no screen showed them (QA-835, qa's R1.60 verdict: "the client's Money page lists no trust requests"). This is **FO-7s3r part 2** (BACKLOG row FO-7s3r, "Part 2 (screens)").

* **Client's Money page** (`/money/parties/:kind/:id`, `trust/party.tsx`): a "Trust requests" table under Trust, only where trust shows, newest first, 50 a page with Show more. Columns: Request (DR- number or "Deposit request (not sent)", linking to the request page; purpose and date below), Status, Amount, Estimated tax, Total due, Paid. A Prepared request reads **"Prepared, waiting for you"** (R6, Ask me first).
* **Send, Edit amount…, Don't send…** (`trust/requests/prepared-actions.tsx`) on a Prepared request, only for a holder of `agent/payment:record`; others read the row (R9). Send → `POST …/send`; Edit amount → a dialog with the deposit and the estimated tax → `PATCH …/:id`; Don't send → a dialog asking a reason → `POST …/cancel`. Each answer refreshes the Money queries, so the row reads again.
* **Refusals in the API's words:** Send with the trust details empty (B7, `NO_TRUST_DETAILS`) shows the API's "Add your trust payment details…" and names **Getting paid** in plain text, no link: the link is held for FO-7s1 part 3, which builds `/money/settings/getting-paid` (Lead 10 on this PR, 7382866029: no link to a page not built yet); a retainer no longer signed (R17, `RETAINER_NOT_SIGNED`) shows its words and offers Don't send. An empty reason or a bad amount comes back on the field.
* **Request page** (`/money/trust/requests/:id`, `requests/detail.tsx`): while PREPARED the same three actions replace "Cancel request…", and the estimated tax and total due (the server's `totalMinor`) are shown.
* **Contract** (`requests/contract.ts`): `statusWords`, `PreparedRequest`; the request read's `estimatedTaxMinor` and `totalMinor`.
* No new rule on the screen, no API change, no migration, no new key.

**Stacked on #4804** (part 1, the list route, merged into this branch at 3e848fb3a): until #4804 merges, this PR's diff also shows part 1's files; part 2's own diff is `3e848fb3a..HEAD`. This PR is labelled only after #4804 merges (then a merge of main here leaves part 2 alone).

## Plan (as built)
1. `prepared-actions.tsx`: the three actions with the API's refusals. 2. The table on the party page. 3. The actions and figures on the request page. 4. `tests/check_fo7s3r_trust_request_list_browser.ts` on an isolated copy, requests prepared by the app itself (retainer sent and signed on paper).

## Checks and results
* Done when (row FO-7s3r Part 2): `tests/check_fo7s3r_trust_request_list_browser.ts` **20/20** (exit 0) on isolated copy :4571 at this head's code, after the fresh review's fix (19/19 at 5671d86df on :4568; 19/19 at 88a9350cb on :4565; 14/14 at dc5f87a63 before review round 1's five lines), each line a pass and a fail: (L) Ada's row "Deposit request (not sent)", "Prepared, waiting for you", CAD 1,000.00 + 130.00 = 1,130.00, with Send, Edit amount…, Don't send… for the Owner / a Case Officer (holds `agent/invoice:show`, not `agent/payment:record`) reads the row with none of them; (B7) Send with empty trust details shows "Add your trust payment details" and names Getting paid in plain text with no link (Lead 10), the request stays PREPARED with no number / with the details filled Send numbers it DR-0001 and the row reads Sent; (E) "abc" refused on the field, nothing stored / CAD 1,200.00 + 156.00 stored, the row shows 1,356.00; (D) Don't send with no reason refused in the API's words ("This is required."), stays PREPARED / with a reason Cancelled, no number; (P) the request page offers the three while PREPARED and no Cancel request…, with estimated tax and total due / not to the Case Officer; (R17) Send on a retainer no longer signed shows the API's words and offers Don't send, stays PREPARED / that Don't send with a reason cancels it, no number; (A, review round 1) after Send or Don't send, on the list and on the request page, the answer stays once the row has refreshed and focus is on it; (S, fresh review) with the amount changed by a colleague after the page was read, the Sent answer names the total sent, never the page's old one; (K) keyboard only (Tab to Edit amount, Enter, type, Enter saves), axe-core 0 serious or critical on the page, the refusal, both dialogs and the request page at 1024 and 1440, no sideways scroll, no script error.
* The walk: `tests/journeys/j_60.ts` **23/23** on the same isolated copy (again 23/23 on :4565 after round 1's fixes) (W4 now passes; QA-835's case: 22/23 on main).
* Fail first: on main the page has no `[data-trust-requests]` (j_60 W4 FAIL, QA-835). The fresh review's line S: on 5671d86df's code (copy :4570) 18/20, the old total (CAD 1,230.00) said for CAD 1,356.00 sent. Round 1's answer lines: the new check on dc5f87a63's code (a copy built from it, :4566) is 16/19, the three A lines failing (answer gone, focus on BODY).
* Mutation: the key check removed from the table (`acts` always true) → "L fail" fails, 13/14 (rebuilt copy :4562). Restored.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a shared contract: `list.ts`'s route), so per the skill only the touched files' suites ran here: `check_fo7s3b_ledger_browser` 26/26 and `check_fo7s3a_p3_trust_requests_browser` 33/33 (the two neighbours of `party.tsx` and `detail.tsx`), exit 0 each, at dc5f87a63; the PR's GitHub check runs the rest.
* tsc: `typecheck.mjs` PASS, no new type errors (15 known, 0 fixed; web 0); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Stop after 3 tries on any one failing check (brief rule).
* Live AI off; no network; **cost US$0**.

## Review
* Round 1 at dc5f87a63: reviewer **Changes** (2 Important, 3 Nit, 2 Pre-existing; journey score 7.5/10, one criterion at 0). Report `product/screens/FO-7s3r/review-part2-1.md`.
  * Important 1 (the answer and focus lost after Send or Don't send: the row's actions unmount with it): fixed in 88a9350cb, the page keeps the answer in a status line and moves focus to it after the refresh (`useActionAnswer`); three check lines, failing on dc5f87a63.
  * Important 2 (R17 untested): fixed in 88a9350cb, a pass and a fail.
  * Nit 3 (raw "Prepared" under the badge; "Trust request" vs "Deposit request"): fixed in 88a9350cb. Nit 4 (stale comment; "Saved" on `changed: false`): fixed in 88a9350cb. Nit 5 (the "K fail" label): fixed in 88a9350cb (named for what it checks).
  * Pre-existing 6 (Getting paid not built): ruled by Lead 10 (7382866029): Getting paid in plain text, no link; the link and its test are FO-7s1 part 3's. Pre-existing 7 ("Deposit on signing: Deposit on signing", part a1's purpose): left, the API's words; not this row.
* Round 2 at 64987fff7 (diff since dc5f87a63): reviewer **Approve** (0 Important, 2 Nit; journey 9.5/10). Report `product/screens/FO-7s3r/review-part2-2.md`. N1 (the same answer twice kept focus where it was: React skips an equal state) and N2 (the answer lines waited a fixed 1.2 s) fixed in the next commit, with Lead 10's Getting paid ruling; that commit needs a diff-only review (REVIEW.md §6: two rounds used, so a fresh reviewer's whole-head review, or the Lead's round-3 line).
* Fresh reviewer (REVIEW.md §6, whole part-2 head) at 5671d86df: **Changes** (1 Important, 2 Nit, 2 Pre-existing; journey 8.5/10). Report `product/screens/FO-7s3r/review-part2-3.md`.
  * Important 1 (the Sent answer showed the page's old total, not the one sent, after a colleague's edit): fixed in the next commit, the answer reads the send route's `totalMinor` and `currency`; check line S fails on 5671d86df (18/20) and passes now (20/20).
  * Nit 2 (`GETTING_PAID_PATH` in this body, removed from the code with Lead 10's ruling): fixed in the body. Nit 3 (400 px: the table scrolls on its own): the house `Table`, the open question below.
  * Pre-existing 4 (Send takes no expected amount: a person can agree to one total and a colleague's edit sends another; #4480's route): question for the tech lead below, a row for the route. Pre-existing 5 (the request page's headline gives the amount without the tax; untouched line): left.
  * Reviewer's question (at 400 px the Actions column scrolls inside the table; the page does not): left as the house table pattern (`Table` scrolls on its own); a question for the tech lead if it should change. Breaker: not asked (the row: "breaker only if the Lead asks"; part 2 calls routes already proven, no new money rule).
* Copilot answers (review 6188194784 at b7ecdf9d3): (1) comments recording review rounds and a lane in `prepared-actions.tsx` and `detail.tsx` (STANDARDS.md: comments say why, never status, sessions or lanes): fixed in the next commit, comments only; types clean, `check_fo7s3r_trust_request_list_browser.ts` 20/20 and `check_fo7s3a_p3_trust_requests_browser.ts` 33/33 through `run-suites.sh --only`. (2) the description on GitHub still names an "Open Getting paid" link: agreed; this file is the up-to-date description (plain text, no link, Lead 10's ruling); editing the PR description is refused to this lane.

## Walk
j_60 by screens and routes on the isolated copy, 23/23: signed on paper → bell → the Money page lists the Prepared request with its three actions (W4) → Send refused for empty details → Edit amount → Send → DR- number → Don't send → the deposit recorded, Paid (W12, R1.58's first step).

## On the demo
Once merged: a client's Money page (Money › a client) under Trust shows "Trust requests"; a deposit request prepared from a signed retainer offers Send, Edit amount… and Don't send….

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3r is the only row building this table; FO-7s3a part 3 built the one-request page with Record trust deposit and Cancel only), open PRs ("FO-7s3r", "Trust requests", "prepared-actions": only #4804, part 1 of this row), `main` df6bc0902 (`party.tsx` has no trust request list; no `prepared-actions.tsx`) and `qa/BUGS.md` (QA-835 names this gap); none.

Docs read: none (no new library API; TanStack Query `useInfiniteQuery`/`invalidateQueries`, Playwright and axe-core as used across this app)

Card unchanged: no module card covers `web/src/modules/client-money/`; the API's card is untouched (no API change).

Completes: R1.60

## Questions for the tech lead
* Send carries no expected amount (#4480's `POST …/send` takes `{}`), so a person who read one total can send another after a colleague's Edit amount; the answer now says the sent figure, but nothing stops it. Recommendation: a runtime row giving Send an `expectedTotalMinor` (409 when it differs, the page reads again), as FO-7b's issue does with versions.
* Answered: the Getting paid link (Lead 10, 7382866029 on this PR): plain text, no link, held for FO-7s1 part 3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJr9RVU8T9NYdWb7kro
