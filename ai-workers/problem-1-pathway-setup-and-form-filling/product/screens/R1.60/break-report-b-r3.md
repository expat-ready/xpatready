# R1.60 part b: break report, round 3 (trust money, API only)

PR #4559, head `61db5bb8bee8e746c95ae8dc63c1f1f8ea041354`, diff only (`843e4aab..61db5bb8`): `client-money/trust/on-signed.ts` (bounded share-lock wait, `LISTENER_LOCK_WAIT` = 2 s), the check, a MODULE row. Read with round 1 (`break-report-b.md`) and round 2's review (`review-b-r2.md`).
Method: the PR's checks at head (`check_r160_deposit_catch_up.ts` **56/0**). Two scratch copies, under gitignored `studio/var/brk3/` and removed after:
- one of `check_r160_deposit_prepare.ts`, for the e-signature path;
- one of the catch-up check, for the real `TrustMoney.setAnswer` slowed by a NotificationPort that takes 1.5 s or 3 s per item.

Each ran on its own scratch database `xr_studio_brk3_<pid>` on 127.0.0.1:54329, dropped after (0 left). Mutations were run in a scratch worktree, also removed. Never :4400. Live AI off, US$0. No app code changed, nothing committed.
Note: the shared cluster on :54329 was stopped by an outside "fast shutdown" at 18:58:22 UTC during this run. I started it again with `pg_ctl` and left it running.

## Findings

### m1 (minor): nothing tests that the setting is put back, or that it stays local
- **Steps:** in a scratch worktree, (a) delete the restore line (`on-signed.ts:88`); (b) also change `set_config(..., true)` to `false` (`:86`), so a 2 s `lock_timeout` stays on the pooled connection for good.
- **Expected:** a check goes red. This is the exact risk the change brings (the bound leaking into the rest of the signing, or into the pool).
- **Actual:** (a) `check_r160_deposit_catch_up` 56/0, `check_r160_deposit_prepare` 52/0. (b) 56/0. Only removing the bound itself is caught (`:86` deleted gives 53/3: Jo's case at `check…:292-303`).
- **Why it matters:** with (a), every later lock wait in the same signing would be cut at 2 s. That includes `module_event_seq`, the database-wide advisory lock that the signing's last write takes (`signing/service.ts` `moduleEvent.create`). A wait there aborts the whole signing outside any savepoint. With (b), every request that later reuses that connection gets the same limit. The code at head is correct (see What held). Nothing guards it.
- **Fix:** add a probe listener in the check (`onRetainerSigned("zz-probe", …)`, registered after the deposit listener) that records `current_setting('lock_timeout')`. Assert `'0'` after a normal signing and after Jo's timed-out one. Also run a set of pool reads after Jo and assert `'0'`, plus one direct call with a caller's own `set_config('lock_timeout','7s',true)` that must read `7s` after it.

### m2 (minor): a signing held by a long Yes is only an audit line, and the line's words are now wrong
- **Steps:** the real Yes, slowed to 7.6 s (4 owed retainers), with a paper signing of a 5th retainer of firm B started 0.7 s in.
- **Actual:** the signing was saved in 2,060 ms (SIGNED_OFFLINE). The Yes returned 200 and prepared the 4 owed requests. The late retainer has **no request** and one `retainer.signed_listener_held` line, `fault: P2010`, summary "…a person makes what it would have made **(no catch-up yet)**" (`front-office/retainers/signed-hooks.ts:39-41`). No Needs you item goes to anyone. So the client's deposit request is gone unless someone reads the audit trail. The words "no catch-up yet" are now untrue: answering No and then Yes again does prepare it (measured: `depositRequestsPrepared: 1`). `P2010` does not say "trust was being turned on".
- **Also:** if the Yes then rolls back (for example, past its 60 s), the same line says a request was not made when none was owed. That is noise, not a loss.
- **Not missed silently:** in every order I tried there is either a request or a held line (see What held). This is about the line being seen, not about it being missing.
- **Fix:** in `on-signed.ts`, catch `55P03` around the FOR SHARE and throw a named fault (`TRUST_ANSWER_BUSY`). In the held branch, send the representative a Needs you item for that fault (the existing `DEPOSIT_REQUEST_PREPARED`-style port, or a held kind). Word the line "trust was being turned on at that moment: prepare the deposit request by hand, or have the Owner answer No and then Yes". Alternatively, the Lead accepts audit-only, as round 2's option (a) said.

### m3 (minor, carried from round 2, not in this diff): the 60 s Yes holds Bill this's lock past Bill this's own 5 s limit
- **Steps:** the real Yes, slowed to 15 s. 2.8 s in, four default-limit transactions each take `pg_advisory_xact_lock('money.bill-retainer:<owed retainer>')`, the key `invoices/drafts.ts:229` takes.
- **Actual:** the one whose retainer the catch-up had already locked waited the whole Yes, then failed **P2028 at 11,567 ms**. `InvoiceDrafts.create` does not map P2028, so Bill this answers 500 after hanging. The other three got their lock in 3-4 ms, because the catch-up had not reached them yet.
- **Also:** by reading, the same goes for a person edit (`people/edit.ts:78`, FOR UPDATE) against `liveParty`'s FOR KEY SHARE (`deposit-request.ts:44`).
- **Context:** Yes happens once per firm, and only a catch-up longer than 5 s gets here (hundreds of retainers). This is round 2's Question 1 (scale), not this diff.
- **Fix (later row):** map P2028 to 503 "Try again" in `InvoiceDrafts`, or run the catch-up in batches after the answer commits.

## What held
- **A signing never waits more than about 2 s, on either path:**
  - e-signature completion (real `SigningHooksController.receive`, fake provider) against a row held FOR UPDATE for 6.5 s: **2,113 ms**, `applied: true`, retainer SIGNED, evidence 1, `signing.completed` module event 1, prospect won, one held line (P2010), no request. The provider's redelivery of the same completion is `duplicate: true` and writes nothing.
  - paper signing against the real slowed Yes: **2,060 ms**, saved.
  - The listener has no other lock wait: the Yes reads only committed signatures, so the unique index on the version never queues behind it.
- **No leak:**
  - the probe listener after the deposit listener read `lock_timeout = 0` after a normal signing and after a timed-out one;
  - a caller's own local `7s` read `7s` after a normal call, and still `7s` after a timeout rolled back to a savepoint (waited 2,004 ms, `55P03`). PostgreSQL undoes a local setting on `rollback to savepoint`, and `signed-hooks.ts:32-35` always wraps the listener in one;
  - 40 pool reads and 10 new transactions afterwards all read `0` (both scratch runs).
- **The Owner's own catch-up still works:** it holds the row FOR UPDATE, so its own FOR SHARE in `prepareDepositOnSigning` is granted at once. Case 13 through the route passes (prepared 1, B4, the PARTY_MERGED hold). The slowed real Yes prepared all 4 owed retainers.
- **Yes and signing at once, every order:**
  - the signing's share lock first: the Yes waits for it with no bound (2,818 ms behind a 3 s share holder, 200), then reads the committed signature;
  - the Yes first: the signing reads YES if the Yes ends within 2 s, else it is held with a line;
  - afterwards, No then Yes picks the held one up.
- **M1 still fixed:** case 13's merged-away client is held, `PARTY_MERGED`, no request, and Eve's request is still prepared.
- **M2 still fixed:** a 5.5 s catch-up is saved (check). The real Yes returned 200 at 7.6 s and at 15 s.
- **Proven by mutation:** removing the bound turns Jo's case red (53/3).

Breaker: Approve 61db5bb8bee8e746c95ae8dc63c1f1f8ea041354
