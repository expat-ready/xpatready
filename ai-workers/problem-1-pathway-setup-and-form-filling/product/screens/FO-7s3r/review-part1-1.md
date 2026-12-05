# FO-7s3r part 1 (runtime): review round 1

Reviewed commit: `b50bb84688e3e1d3d6f3d9d3cff4e3edeedc3748` (branch `claude/lucid-hypatia-eqw1fx`, base `9f090ab46`; diff `git diff origin/main...b50bb8468`).
The branch head `62be17502` adds only a PR-body record; the code is the same.
Reviewer: a fresh reviewer context, following root `REVIEW.md`. This is round 1, a full review. The change is a money read, so it counts as risky under §5.

**1 Important, 2 Nit, 0 Pre-existing**

There is no screen in part 1, so the screen-review dimensions and the journey test do not apply. No journey score is given; the part 2 review scores j_60 W4.

## What was checked against the code
* **The status rule matches `GET requests/:id`.** `list.ts:62-63` (SQL CASE) gives the same order and comparisons as `reads.ts:44-46`. A cancelled request is Cancelled. A request that is not sent is Prepared if it was prepared and Waiting if not. A sent one is Paid when paid >= amount + coalesce(estimated tax, 0), Part paid when paid > 0, and Sent otherwise. Paid is the same sum within the firm over `money_payment.trust_request_id` (`list.ts:60`, `reads.ts:39`). The rule is the same today. It is now written twice, once in TS and once in SQL (see Important 1).
* **The cursor.** It is the tuple `(created_at, id)`, compared with `<` against `order by created_at desc, id desc` (`list.ts:67-68`), so ties are broken by id. `created_at` is `timestamptz` with microsecond precision (`prisma/schema/client-money.prisma`, MoneyTrustRequest), and it is written and read back in UTC with `.US`, so no precision is lost. The status filter sits in the same WHERE as the cursor, and the next cursor is the last row of the filtered page, so paging with a filter is consistent. A forged cursor can only narrow the list, because the firm and party predicates always apply. It fetches `limit pageSize+1` and returns `next` only when the extra row exists.
* **C5, firm walls and trustShows on every path.** Every row carries `q.firm_id = f`, the party, and the exported `seen(scope,"q")` (the same function the ledger and balances use). The payment sum is limited to the firm. `partyOf` is firm-scoped, so firm B's party is a 404. `trustShows` runs before any read (`list.ts:52`). The route has `@PermissionKeys("agent/invoice:show")` (`routes.ts:39`). Nest matches the literal `requests` before `requests/:id`, and a GET does not collide with `POST requests`.
* **Input checks.** Unknown keys return 422 naming the key (`list.ts:44`). A repeated or bracketed param reaches the handler as an array or object and returns 422 "Give <field> once." (`list.ts:27-30`). The party regex is followed by the UUID check, and a missing, empty or `lead:` party returns 422. A case that is not a UUID returns 422, and a valid one is lowercased. pageSize must be 1-50 and anything else returns 422. A status outside the six words returns 422 naming the field. All checks run before the scope lookup and the transaction.
* **The test runs:** `npx tsx --tsconfig api/tsconfig.json tests/check_fo7s3r_trust_request_list.ts` gave **25 passed, 0 failed** on 127.0.0.1:54329.
* **Would each test fail if its rule broke?** Mostly yes, but not for Paid, Part paid or Waiting (Important 1):
  * Order and figures: yes.
  * C5: the injected scope and the real adapter (Dan) would both catch a missing `seen`.
  * Firm B 404: yes.
  * 403: an `@AnyStaff` swap would return 200 and fail.
  * Cursor: groups of three requests share a `created_at` (`g/3`), so dropping the id tie-break would repeat or skip rows.
  * pageSize=51 and a bad cursor: yes.
  * The bad status: yes.
  * `case=`: ignoring the case filter would return Ada's three requests and fail.

## Findings

### 1. Important: the copied status rule is not tested for Paid, Part paid or Waiting
* **Bug class:** "test proves nothing" / duplicated rule.
* **Where:** `api/src/client-money/trust/list.ts:62-63` re-derives the rule from `reads.ts:44-46` in SQL. The test (`tests/check_fo7s3r_trust_request_list.ts`) records no payment on any request and creates no Waiting request. Its check at lines 142-143 (`status=Part paid` gives an empty page) passes whether or not Part paid is derived correctly.
* **Why it matters:** the row and the MODULE line claim "status in the read's six words". The tests prove three of them (Cancelled, Sent, Prepared). The tax-inclusive "Paid" is the comparison that already shipped wrong once, which is why R1.60 a2 has the "breaker a1 r7 M1" comment at `reads.ts:42-43`. Mutating `list.ts:63` to `when r.paid >= r.amount_minor then 'Paid'`, or swapping the Paid and Part paid branches, would still pass all 25 checks. This is a money PR, so the claim needs proof (§5).
* **Fix:** in the check, record trust deposits through the route (`POST …/trust/deposits`):
  * pay part of one sent request, so it is Part paid;
  * on a sent request that was prepared with estimated tax, pay exactly the amount, so it is still Part paid (fails if tax is ignored);
  * then pay amount + tax, so it is Paid.

  Add one Waiting request, for example created while the trust details are empty, or inserted unsent and unprepared. Then:
  * for every listed item, assert its `status` equals `GET /requests/:id`'s `status`, as a pass/fail pair;
  * assert `status=Part paid` and `status=Paid` each return exactly the expected item.

  If the builder prefers to keep one copy of the rule, it can instead move the status CASE into a shared SQL fragment used by both reads. The test is still needed.

### 2. Nit: two guards in the code have no line in the check
* **Bug class:** untested guard.
* **Where:** `list.ts:52` (trust not showing gives 404) and `list.ts:27-30` (a repeated `party=…&party=…` gives 422 "Give party once."). Both are correct by reading, but no line in the check exercises them.
* **Fix:** add one request with trust answered NO and nothing held (expect 404), and one with the party param repeated (expect 422 naming party).

### 3. Nit: the empty-page case check does not cover requests on a case
* **Bug class:** one-sided filter test.
* **Where:** `tests/check_fo7s3r_trust_request_list.ts:193-194` proves that `case=` excludes requests with no case. No request on a case is ever listed, so the case half of C5 (`q.case_id = any(scope.cases)`) and the filter keeping a matching request are untested in this list.
* **Fix:** add one request with a `case_id` in the reader's cases and assert `case=<that id>` returns exactly it. Optionally, also assert that a reader without that case gets an empty page.

## Questions (left-out work, P-582)
* The list always returns `estimatedTaxMinor`, `totalMinor` and `retainerVersionId` (null or the amount for a request that was not prepared). The one-request read returns them only when the request is prepared (`reads.ts:48`). This matches the row's item list. Part 2 should rely on `totalMinor` being present in the list only, not on the detail.
* No index on `(firm_id, person_id/company_id, created_at, id)`. Fine at R1 sizes; noted for a later row if the list grows.

Verdict: Changes b50bb84688e3e1d3d6f3d9d3cff4e3edeedc3748
* Important 1: the list's copied status rule has no test for Paid, Part paid or Waiting (list.ts:62-63). Add deposits and a Waiting request, and assert the list status equals GET requests/:id's.
