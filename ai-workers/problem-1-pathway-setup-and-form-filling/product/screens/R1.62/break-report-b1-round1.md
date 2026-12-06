# Break report: PF-4ps part (b1), round 1 (permissions): GET /api/portal/stream

PF-4ps = the client portal screens (R1.62, the client portal). Branch `claude/loving-cray-reznhf` at `b3da70622e`, base `0a84675873`.
Breaker, 6 Dec 2026. Scope: concept §6 "New in (b1)", BR-7 (last update), BR-6 (session states), §4 Case page ("the stream
filtered by `caseId`"), and the lead's brief. "Not built" items were not tested.

**Harness.** A scratch copy of `tests/check_pf4ps_portal_stream.ts`'s fixture (a scratch database on 127.0.0.1:54329, every
migration, PF-3's Sample seed, a small Nest app with PF-4's and PF-4p's guards, PF-12's interceptor (the firm wall), FO-14's
Engagement and real Messages on the local channel). Added: Client M (firm A) with an account and own case C-2026-00099,
merged into Client A later. The script is `/tmp/claude-0/s/834694432735/scratchpad/brk.ts`; it drops its database at the end.
No isolated copy and not :4400. The shipped suite passes at this head: 30 passed, 0 failed.

## Findings

### Major 1: `?caseId=` filters after the newest-20 cut, so a case's updates vanish from its own page
* **Did:** Client B had one sent update on their own case B1 ("B secret on B1"). Staff then sent B 21 general updates.
  Called `GET /api/portal/stream?caseId=<B1>` with B's token.
* **Expected:** B1's update. The Case page shows "Updates on this case" as "the stream filtered by `caseId`" (concept §4,
  line 49). `?caseId=` "keeps that case's updates" (stream.ts:12).
* **Actual:** `200 {"lastUpdate":"…","updates":[]}`. The unfiltered stream holds 20 updates, all general.
* **Where:** `stream.ts:46` takes `streamFor`'s list, and `streamFor` is capped at `ENGAGEMENT_EVENTS = 20` across all of the
  person's updates (`front-office/activity/service.ts:84-87`, `LIMIT ${take}` at :94). Then `stream.ts:52` filters that list.
  So a client with two cases loses the quieter case's updates as soon as the busy case (or general updates) passes 20.
  The Case page then says there are no updates. BR-7's "at most 20" is the Home stream's limit; the filter should take
  the newest 20 *of that case*.
* **Repro:** in `brk.ts`: `for (i<21) sent(PB,{text:"B general "+i})`, then `stream(tB, "?caseId="+B1)` gives `updates: []`.

### Minor 1: some odd `?caseId=` values get 422 instead of the one 404
* **Did:** `?caseId=` plus 101 characters gave 422 "caseId: This is too long: at most 100 characters." `?caseId=<own>&caseId=<B1>`
  gave 422 "caseId: This must be text."
* **Expected (brief):** "any other value is the same 404 as /api/portal/cases/:id". That route answers 404 for any path
  id, whatever its length (`service.ts:142`).
* **Actual:** 422 for these values. Nothing leaks: no id, case number or existence signal. The repeated key giving 422 is
  asserted by the suite on purpose (ST6), so this is only a wording gap between the brief and `stream.ts:13-14` + `:34` (`max(100)`).
  `caseId[]=` and `caseId[x]=` arrive as unknown keys `caseId[]` / `caseId[x]` (Express 5's simple parser), so they
  correctly get 422 "not allowed here".

### Minor 2: a personal read with no `Cache-Control: no-store`
* **Did:** read the response headers of `GET /api/portal/stream`.
* **Actual:** `etag: W/"c8-…"` and no `Cache-Control`. The body is the firm's private messages to the client. The sign-in doors set
  `no-store` (`routes.ts:44`, `:52`). Shared caches do not store responses to requests that carry `Authorization`
  (RFC 9111 §3.5), so the exposure is the browser's private cache on a shared computer. `/me` and `/cases` have the same
  gap (existing pattern, not new in b1). Listed for the cookie follow-up (concept §7 Q1).

## Observations (not b1 findings)
* **Held, locked or abandoned firm:** with `platform_firm.status` set to PAYMENT_HOLD, SECURITY_LOCK or ABANDONED, the client
  still reads the stream (200). The cause is the guard's `firmAllows` stub (`client-identity/firm-allows.ts:6`, "until PF-27
  lands this stub allows every action"). That is documented and pending in PF-27, not in b1's files. DELETED → 401 FIRM_CLOSED holds.
* **Merged records, case not yet re-pointed:** after M was merged into A, M's update on M's case shows on A's stream with no
  case named (`caseId`/`caseNumber` null), and `?caseId=<M's case>` gives 404. Once `case_client.fo_person_id` is re-pointed
  (CS-K2's ClientMergePort, per FO-9b `columns.ts:45`), the case is named and the filter works. This matches `/cases`,
  so nothing leaks either way.

## What held (each tried, with the result)
* **Other clients' data:** Client B's and firm B's updates never appear for A. Each of these gives the identical
  404 "No such case.", the same body as `/cases/:id`: B's case id, firm B's case id, a random UUID, `abc`, an empty `caseId=`,
  a bare `?caseId`, a leading `%20`, a trailing `%00`, a leading zero-width space (`%E2%80%8B`) and `;x`. No case number or
  personal data appears in any refusal.
* **Letter case and encoding:** an own case id in capitals, and in `%2D`-encoded form, filters correctly. An upper-case path
  `/API/PORTAL/STREAM` is still guarded (401 without a token, 200 with A's token, A's own data only). A trailing slash
  without a token gives 401. `/api/portal/%73tream` gives a plain 404 with no data.
* **Query tricks:** `__proto__=x`, `__proto__[caseId]=…`, `constructor=x`, `caseid=` / `CaseId=` (wrong case), a 5,000-character
  unknown value and a 200-character key each give 422, naming the field (the name is cut to 64 characters). A 20,000-character
  URL gives 431 from Node. `?&&&` gives 200 (no fields).
* **Tokens:** each of these gives 401 TOKEN_REFUSED: a forged `sub` (B's account id with A's signature), a different key,
  `alg:none`, a cut signature, a staff token, `a.b.c`, and 8,000 characters of junk. An expired token gives 401 TOKEN_EXPIRED.
  Two bearer values in one header give 401 NOT_SIGNED_IN. A lower-case `bearer` is accepted (as for the other portal reads).
* **Account states:** SUSPENDED → 401 CLIENT_PAUSED; REVOKED → 401 CLIENT_REVOKED, each in its own words and with no data.
  Signed out → 401 (suite ST7). A merged-away person's still-live token → 401 CLIENT_MERGED. The survivor reads the merge
  tree's updates (FO-14 as merged).
* **Firm wall:** a firm B person pointed at firm A's person by SQL (FK triggers off) adds nothing to A's stream
  (`treeOf` and `delivered` both filter on the firm). C's own token then gives CLIENT_MERGED.
* **Fields:** `activity` is never sent. Each item has exactly `at, date, text, caseId, caseNumber`.
* **Load:** 50 concurrent filtered reads all gave 200. No 500 in any attempt.

## Findings by severity
* **Blocker:** none.
* **Major 1:** `?caseId=` filters after the newest-20 cut (`stream.ts:46,52`; `service.ts:84-94`). Repro above (21 general
  updates, then `?caseId=<own case>` gives `[]`).
* **Minor 1:** a 101+ character or repeated `caseId` gives 422 rather than the one 404 (`stream.ts:34`). Repro:
  `?caseId=` plus 101 × "a".
* **Minor 2:** no `Cache-Control: no-store` on the personal stream read (`stream.ts:73-74`; same as `/me` and `/cases`). Repro:
  read the headers of a 200.
