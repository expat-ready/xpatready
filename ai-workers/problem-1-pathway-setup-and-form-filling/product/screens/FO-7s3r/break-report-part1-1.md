# FO-7s3r part 1: break report, round 1 (API only)

Target: `GET /api/front-office/money/trust/requests` (key `agent/invoice:show`) at b50bb84688e3e1d3d6f3d9d3cff4e3edeedc3748
(`api/src/client-money/trust/list.ts`, `trust/routes.ts`, `features/client-money-trust.ts`). Promise: BACKLOG.md row FO-7s3r, Part 1.
Harness: a copy of `tests/check_fo7s3r_trust_request_list.ts` kept outside the repository (scratch database `xr_studio_brk7s3r_<pid>`,
the app's own wiring, local sign-in, real deposits through `POST /trust/deposits`), then extra probes. No app code was edited.
The shipped check passes 25/25 on this commit.

Environment note: during my first run, another agent was changing `list.ts` in the same checkout to test it with deliberate
faults (a `list.bak` file appeared in the shared scratchpad at the same minute). That run showed list status "Paid"
where `GET requests/:id` said "Part paid". I ran the probes twice more with `list.ts` matching b50bb8468 and the mismatch
was gone. It is not a finding, but runs in that checkout are not isolated.

## Findings

### Minor 1: every read scans the whole request table; no index matches the party filter
- Steps: add 100,000 requests for one other client in firm A (`insert … generate_series`), run `analyze`, then
  `GET …/requests?party=person:<Ada>` and `explain analyze` the same filter.
- Expected: the read uses an index on the party, so its time does not grow with other clients' requests.
- Actual: `Seq Scan on money_trust_request … Filter: firm_id = … AND COALESCE(person_id, company_id) = … Rows Removed by
  Filter: 105009`, 13 ms in the database and about 31 ms for the whole request, for a client with 3 requests. The time
  grows with the size of the whole table, across every firm.
- Where: list.ts:52 (`coalesce(q.person_id, q.company_id) = ${who.id}`). The indexes are on `(firm_id, person_id)` and
  `(firm_id, company_id)`, and an expression on both columns can use neither. This is well within the budget today. The
  ledger read (reads.ts) uses the same pattern.

### Minor 2: an unknown parameter's name is echoed back in full
- Steps: `GET …/requests?party=person:<id>&<script><script>…(200 times)=1`.
- Expected: 422 naming the field (this is what happens), with the echoed name kept short.
- Actual: 422 whose `detail`, `errors[0].field` and the `fields` key each hold the full 1,600-character name with its
  `<script>` tags. Only the server's header size limit (431 at about 16 KB) caps it. JSON is not dangerous by itself,
  but a screen that shows `detail` as HTML would be.
- Where: list.ts:41 (`bad(k, \`${k} is not a filter of this list.\`)`).

No Major found.

## What held (each tried through HTTP unless marked)
- Firm walls (PF-12): firm A naming firm B's person gets 404 "No such person in your firm", with or without a cursor
  that holds firm B's row id. Firm B naming firm A's client gets 404. `party=company:<a person's id>` gets 404. A
  well-formed id that does not exist gets 404. A cursor or `case` holding another firm's request id returns only the
  reader's client's rows, or an empty page.
- C5 (who may see what): with "everyone sees all" off, a Case Officer and another staff member who hold the key get
  200 with an empty page, and `GET requests/:id` gives them 404 for the same request. The Owner sees 3. A lead with no
  prospect and no case gets an empty page. Firm B's own lead who is not engaged gets an empty page.
- Keys: no token gets 401. A role without `agent/invoice:show` gets 403 (shipped check). An old token after a new
  sign-in gets 401.
- Repeated and array parameters: `party` twice, `status` twice and `after` twice each get 422 "Give <field> once".
  `party[]`, `party[a]`, `status[]`, `foo`, `__proto__[x]`, `constructor` and `hasOwnProperty` each get 422 naming that
  key. Nothing returned 500 anywhere.
- Party text: `PERSON:`, a leading `%20`, a trailing `%00`, 36 dashes, 32 hex digits plus 4 dashes, or empty each get
  422 naming `party`. An uppercase id gets 200 with the same 3 rows. An uppercase `case` id works. `case=` or
  `case=nope` gets 422 naming `case`.
- Status filter: `Part+paid` and `Part%20paid` are accepted. `Sent ` (trailing space), `sent` and an empty value get
  422 naming `status`. With trust off, an invalid status still gets a 422 before the 404.
- pageSize: `0`, `51`, `999`, `1e1`, ` 5`, `+5`, `-1`, `5.0`, `0x5` and empty each get 422 naming `pageSize`. `50`
  is accepted. `05` and `050` are accepted as 5 and 50, which is harmless.
- Cursor: years 1999 and 3000, 30 February, 24:00, second 60, an extra field, a quote inside the time, empty, or not a
  cursor each get 422 naming `after`. A far-future cursor gives the first page. A cursor at 2000-01-01 gives an empty
  page. A 20 KB cursor gets 431 from the server's header limit, not 500.
- Order and paging: 7 requests at two times 1 µs apart, read with pageSize=1, came back in 7 pages in exact
  (created_at desc, id desc) order, with no repeat and no gap. 51 requests come back as 50 + 1 and as 20/20/11
  (shipped check).
- Derived figures match `GET requests/:id` for every item at each step. A part deposit of 200.00 on a 500.00 request
  gives "Part paid". 600.00 gives "Paid" (paid 60000). Cancelled stays "Cancelled". A prepared request shows total due
  1,130.00 (amount + estimated tax), and still 1,130.00 once it is sent. The status filter counts agree with the items.
- Amount plus estimated tax cannot overflow the database integer: writes cap it at 2,147,483,647 (service.ts:61,
  on-signed.ts:104).
- Trust shown or hidden: answer NO with money held gives 200 with the rows. Answer NO with nothing held gives 404
  "No such trust record".
- The web contract's `.ts` import passes the web type check (`allowImportingTsExtensions` is on).

## Not a finding (by design or theoretical)
- `created_at` defaults to the time the creating transaction started. A transaction still open while someone pages
  could later commit a row older than a cursor already used. Request writes are short single transactions, so this
  was not reproduced.

Verdict: Approve b50bb84688e3e1d3d6f3d9d3cff4e3edeedc3748. No Majors.
