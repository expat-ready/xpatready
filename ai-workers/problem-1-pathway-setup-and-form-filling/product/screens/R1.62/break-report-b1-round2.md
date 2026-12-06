# Break report: PF-4ps part (b1), round 2 (permissions): GET /api/portal/stream

PF-4ps = the client portal screens (R1.62, the client portal). Branch `claude/loving-cray-reznhf` at `bb1ae358f2`. This round
covers only the diff since round 1 (`b3da7062..bb1ae358`): `front-office/activity/service.ts` (`streamFor(firmId, personId, caseId?)`,
`delivered(…, caseId)`), `platform/client-identity/stream.ts` and the suite. Breaker, 6 Dec 2026.

**Harness.** `/tmp/claude-0/s/834694432735/scratchpad/brk2.ts` uses round 1's fixture: a scratch database on 127.0.0.1:54329,
a small Nest app with PF-4's and PF-4p's guards, PF-12's interceptor, FO-14's Engagement and real Messages on the local channel.
It adds Client M with own case M1, and calls `Engagement.streamFor` directly through `app.get(Engagement)`. No isolated
copy and not :4400. The background run-suites process was left alone. The shipped suites pass at this head:
`check_pf4ps_portal_stream.ts` 34 passed, 0 failed; `check_fo14_activity.ts` 61 passed, 0 failed.

## Round 1 findings, re-run
* **Major 1 (filter after the newest-20 cut): fixed.** B had one sent update on B1, then 21 general updates.
  `?caseId=<B1>` gives 200 with B1's update and case number C-2026-00077. The id in capitals gives the same result. The
  unfiltered stream still holds 20. The cap now applies per case: after 25 updates on A1, `?caseId=<A1>` gives 20, newest
  first ("A1 n24" … "A1 n5"), all on A1. `lastUpdate` is the person's, as documented.
* **Minor 1 (422 for some odd values): fixed where it was meant to be.** `caseId` of 101, 600 or 7,000 characters gives the one
  404 "No such case.". A repeated `caseId` (same value twice, or own + foreign) is still 422 "caseId: This must be text.".
  PF-28's rule asks for that and the suite checks it on purpose, so it is not a finding.
* **Minor 2 (no `no-store`): fixed.** `Cache-Control: no-store` appears on a filtered 200 and on the 404 refusal.

## New code path, attacked
* **Another client's case:** `?caseId=` set to B's B1, to firm B's C1, to the nil UUID, or to a random UUID gives the
  identical 404 body. Average time over 40 calls: own 11.5 ms, foreign 8.5 ms, random 9.3 ms. Foreign and random cannot be
  told apart, so the timing gives away no case's existence. (Own is slower only because it returns data.)
* **Merge tree:** M was merged into A while M1 still pointed at M. `?caseId=<M1>` gives 404. Once `case_client` was
  re-pointed to A, it gives 200 with "M on M1" and C-2026-00099. M's own live token gives 401 CLIENT_MERGED. B was then
  merged into A with B1 not re-pointed: A's `?caseId=<B1>` gives 404. Firm B's C was pointed at A by SQL (a cross-firm
  merge, FK triggers off): A's `?caseId=<C1>` gives 404.
* **A row naming a case that is not the person's own** (forged by SQL, because FO-14's POST refuses it): an ACCEPTED update for A
  on B1, and one for B on A1. A's `?caseId=<B1>` gives 404. A's `?caseId=<A1>` does not hold B's row, because the
  person-tree condition still applies. Unfiltered, A's own forged row shows with `caseId`/`caseNumber` null. That matches
  round 1's merged-record observation and is not new.
* **Odd values at the portal:** an empty `caseId=`, a bare `?caseId`, `null`, `undefined`, `%00`, a trailing `%0A`, `{uuid}`,
  and a UUID with no hyphens each give the one 404. None reaches SQL, because `stream.ts:45` tests `UUID` first.
* **Odd values straight into `streamFor`** (the port takes them on trust):
  * `undefined` gives the person's whole stream (FO-14 as merged).
  * Each of these gives an empty answer with `lastUpdate` null, so it fails closed: `null`, `""`, a number, an
    object with `toLowerCase`, an array, `<uuid>' OR '1'='1`, `<uuid>\n` (`UUID` has no `m` flag).
  * The nil UUID gives 0 updates. A case id in capitals is lower-cased and filters correctly.
  * A wrong firm (`streamFor(FB, PA, A1)`) gives 0.
  * The value is bound as a parameter (`${caseId}::uuid`), never pasted into the SQL. Nothing threw.
* **Other callers of the new branch:** the only callers are `PORTAL_STREAM` (`features/platform-client-portal-stream.ts:10`,
  useExisting Engagement) and `ClientStream.read`. `streamFor(FA, PA, <B1>)` returns only A's own rows, because the
  person-tree condition bounds it. A future caller that passes a foreign case would therefore see nothing beyond what the
  person's stream already holds. The comment at `service.ts:85` states that the caller checks the case is the person's own.
* **FO-14's staff read unchanged:** `GET people/:id/engagement` gives `{ lastSeen, activity, lastUpdate }` as before. Both
  `delivered(…, 1)` and `delivered(…, 1, createdAt)` keep their positional arguments, and the new parameter defaults to null.
  The FO-14 suite passes (61/0).
* **Load:** 50 concurrent filtered reads, alternating A on A1 and B on B1, all gave 200. Neither client saw the other's
  words. No 500 in any attempt.

## Observations (not findings)
* `streamFor` runs (in `Promise.all`) before the ownership check, so a foreign `caseId` costs one bounded query whose answer
  is then discarded. Nothing leaks and the timing is flat (see above).
* `MODULE.rows/FO-14.md` still names `streamFor(firmId, personId)`. The new row `MODULE.rows/PF-4ps-b1.md` documents the
  third argument.

## Findings by severity
* **Blocker:** none.
* **Major:** none.
* **Minor:** none new. Round 1's Major 1, Minor 1 (the length part) and Minor 2 are fixed at `bb1ae358`.

No Blocker or Major.
