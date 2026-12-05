# R1.60 part b: break report (trust money, API only)

PR #4559, head `056f173273dd4c8c061ebdab40cc050232eadcb9` (branch `claude/runtime-r160-b`). Spec: `screens/R1.60/rules.md` R12-R14, B4, R16, gap G3.
Method: the PR's own harness (`tests/check_r160_deposit_catch_up.ts`, re-run: 48/0) copied into a gitignored scratch script under `studio/var/` (removed after). Scratch databases `xr_studio_brk_<pid>` on 127.0.0.1:54329, every migration, Sample seeds, the app's real route `PUT /api/front-office/money/trust/answer` through PF-4's guard, retainers signed by the real Signed offline (FO-5). Dropped after; none left. Live AI off, fake mail, US$0. No app code changed, nothing committed.

## Findings

### M1 (Major): the Owner's Yes writes a deposit request on a merged-away person (FO-9b part 2m broken), and that request can never be sent or paid
- **Steps:** firm A, trust UNANSWERED. Sign a retainer on paper for person P (deposit row CAD 1,000.00). Merge P into another person Q (P has no money yet, so the merge is allowed; `fo_retainer.signer_person_id` STAYS on P, `duplicates/merge/columns.ts:33`). The Owner answers Yes.
- **Expected:** "no money is ever written on a merged-away person" (`client-money/live-party.ts` header). The PR's own comment says such a retainer is held: `trust/deposit-request.ts:18` "one that cannot be prepared (a merged-away client, a fault) ... one `trust_money.request_held` line names it".
- **Actual:** one PREPARED `money_trust_request` with `person_id` = P (`merged_into_id` set). `request_held` lines: 0. `depositRequestsPrepared` counts it. A Needs you item points to it. Send then answers **409 PARTY_MERGED** and a deposit on it answers **409 PARTY_MERGED**. The request is stuck until a person cancels it. B4 then keeps that version for good, so no catch-up ever prepares the right request for Q.
- **Why:** `prepareDepositOnSigning` (`trust/on-signed.ts:89-104`) never calls `liveParty` before its insert (`on-signed.ts:101`). Part a1 has the same gap, but there the window is the signing itself. Part b opens it for every retainer signed at any time before Yes: weeks or months in which a merge is allowed because the party has no money yet.
- **Evidence:** scratch run: `A1 detail: Mia request party [ '<id> merged=true' ]`, `held: 0`, and the Send and deposit both 409 `party-merged`.
- **Fix:** inside the savepoint in `prepareSignedBeforeYes` (`deposit-request.ts:27-29`), or at the top of `prepareDepositOnSigning` before the insert, call `liveParty(tx, firmId, signed.personId ?? signed.companyId)`. Its 409 is caught and held with the existing `trust_money.request_held` line. Add a case to `check_r160_deposit_catch_up.ts`: a merged-away signer is held, no request is written, and the next retainer is still prepared.

### M2 (Major): with many signed retainers, the Owner's Yes times out (500), and trust can never be turned on
- **Steps:** firm B, trust UNANSWERED, N retainers signed on paper, each with a CAD 1,000.00 "On signing" first row. The Owner answers Yes.
- **Expected:** Yes is saved and N requests are prepared. At worst a bounded batch, or a clear refusal. Never a 500 that leaves the firm unable to answer.
- **Actual:**
  - N = 20: 222 ms. N = 600: **2,620 ms** (200, 600 prepared).
  - N = 1,400: **500 Internal server error at 5,053 ms**. The answer stays UNANSWERED and 0 requests are written.
  - The retry gives the same 500 at 5,018 ms. Every Yes now fails, so this firm can never turn trust on.
  - A paper signing made during that Yes waited on the share lock for the whole 5 s (`signing: ok at 5065 ms`). The signing's own transaction has the same 5 s default, so a slightly longer Yes would fail the signature as well.
- **Why:** `TrustMoney.write` (`trust/service.ts:381`) is `this.db.$transaction(fn)` with Prisma's default 5,000 ms interactive timeout. The catch-up (`service.ts:115`) costs about 4-10 ms per retainer on a local database, because each one runs roughly 10 statements:
  - in the read, `signedFees` once per retainer (`front-office/retainers/signed-read.ts:41`);
  - the billed check (`deposit-request.ts:25`);
  - savepoint and release;
  - the FOR SHARE lock, the facts read, `money_text_ok`, the insert, the audit line and the notification.

  Against a networked database, the ceiling is a few hundred retainers.
- **Fix:**
  - Give `setAnswer`'s transaction an explicit timeout sized for the catch-up, e.g. `$transaction(fn, { timeout: 60_000, maxWait: 5_000 })`, applied to this call only.
  - Make the read set-based: the fee rows in one query (not one per version), and the billed check in one `source_fee_row_id = any(...)` query for all deposit rows before the loop.
  - Optionally, a firm-wide cap with a stated refusal or a follow-up job.
  - Add a check with a few hundred signed retainers that asserts 200 and a time bound.

### m1 (minor): a concurrent Bill this naming the deposit row and the Yes can both commit
By reading. Bill this takes `pg_advisory_xact_lock('money.bill-retainer:<retainerId>')` before its billed read (`invoices/drafts.ts:229-231`). The catch-up's billed check (`deposit-request.ts:25`) takes no such lock. So a draft line for the deposit row and a PREPARED request for the same row can both commit, which is what departure 2 says it prevents ("asking twice"). The window is narrow, and Yes is once per firm. **Fix:** take the same advisory lock per retainer before the billed check.

### m2 (minor, spec reading): "unpaid" read as "on no invoice line"
Declared as departure 2. Noted for the Lead only. `rules.md` R13 says "deposit row is unpaid". R15 says the deposit row "is still billed by Bill this, and paid from trust", so a billed row with a trust request is the module's normal flow, not a double ask. A row on a draft that was never issued, or on a voided or credited invoice, is unpaid, but it never gets a request. Bill this treats any line as billed (`drafts.ts:231-232`), so the row also never returns to Ready to bill. **Suggested:** the Lead confirms the reading, or the check becomes "on a line of an issued, not voided, invoice that is paid".

### m3 (minor): the answer's body hides retainers that were not prepared
A retainer refused by a1's `notPrepared` (a currency trust does not take, or an amount over the limit) writes `request_not_prepared` but appears in neither `depositRequestsPrepared` nor `depositRequestsHeld`. The Owner reads "0 prepared" with no hint. Each later No → Yes writes another `request_not_prepared` line for the same version (audit noise). **Fix:** count them in the body (`depositRequestsNotPrepared`), or skip versions that already have a `request_not_prepared` line.

## What held
- **Two Yes at once from two tabs of the Owner's session:** one prepared 3, the other prepared none. One request per version.
- **Yes → No → Yes, three times:** no new request, no second request on any version (B4), and nothing for a cancelled request (the PR's own case).
- **A signing during a Yes (600 retainers):** the signing waited on the share lock, then read YES. The late retainer got exactly one request. When the Yes rolled back (1,400 retainers), the late signing correctly prepared none, because trust was not on. The share-lock reasoning holds both ways under READ COMMITTED. Both signing paths key by the current signed version (`signing/service.ts:325`, `retainers/service.ts:784`).
- **Who may trigger it:** only the Owner (Case Manager 403, PR case). `trust_answer` has no other writer in `api/src`. The firm comes from the session, not the body.
- **`depositReceived`:**
  - true after a deposit, false after a RETURNED reversal, true again after a second deposit, and still true when a cancel is refused (409 PAID) on a part-paid request;
  - false when firm B asks for firm A's version, also in capitals.
- **No `money_invoice` row** is written by any path in these runs.
- **Firm walls** in `pgSignedRetainers` (firm on the retainer, version and fee rows). Not signed (CLIENT_SIGNED, SENT) and consultation agreements are excluded. WITHDRAWN, SIGNED and SIGNED_OFFLINE are final, so a signed retainer cannot be undone on main.
- **Not reachable here:** a currency trust does not take. Fee rows never change once written (the `fo_retainer_fee_row_write` trigger refused the plant), and a1's `notPrepared` covers it.

Breaker: Changes 056f173273dd4c8c061ebdab40cc050232eadcb9
