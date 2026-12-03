## What and why
R1.60 (deposit request on signing) j_60 W4: a client's Money page should list their trust requests, including a Prepared deposit request, with Send, Edit amount and Don't send. The actions exist on the API (#4480) and one request has a page, but **no route lists a client's requests**. This is **FO-7s3r part 1** (BACKLOG row FO-7s3r, "Part 1 (runtime)"); part 2 (the screens) is the next PR.

* `GET /api/front-office/money/trust/requests?party=person:<id>|company:<id>&case=&status=&pageSize=&after=`, key `agent/invoice:show` (as `GET …/requests/:id`).
* **Who sees what (C5):** only the requests the reader sees through their case, or their person or company when the request has no case: the same condition as every trust read (`reads.ts` `seen`, now exported, not copied). A reader who sees none gets an empty page. Another firm's party is 404 (`partyOf`), and trust not showing is 404 (`trustShows`), as the other trust reads.
* **Order and pages:** newest first (`created_at`, then `id`), one cursor (the last row's time and id), at most 50 a page (pageSize 1-50, else 422 naming it).
* **Each item:** id, `DR-` number or null, status in the request read's six words (Waiting, Prepared, Sent, Part paid, Paid, Cancelled; derived from facts in the same order as `GET …/requests/:id`, never stored), amount, currency, estimated tax (null when none), total due = amount + estimated tax (Lead 3, 7269055139 on #3681), paid, purpose, retainer version, case, created time.
* **Filters refused in words:** party missing or not `person:`/`company:` + id, case not an id, a status outside the six words, an unknown or repeated parameter, a made-up cursor: each a 422 naming its field.
* **Web contract** (`web/src/modules/client-money/trust/requests/contract.ts`): `RequestList`, `RequestListItem`, `REQUEST_STATUSES`, `requestListPath` for part 2. Its one import now carries `.ts`, so the check reads the contract in Node (`web/src/modules/platform/complaints/contract.ts` does the same); web tsc unchanged.
* No migration, no new key, no write.

## Plan (as built)
1. Fail-first check `tests/check_fo7s3r_trust_request_list.ts` (fails on the base: no route, no `list.ts`). 2. `trust/list.ts` `TrustRequestList` over `reads.ts`'s C5 condition. 3. One GET in `routes.ts`; one provider in `features/client-money-trust.ts`. 4. The list's shape in the web contract.

## Files outside the row's touch list (named on purpose)
* `api/src/client-money/trust/reads.ts`: `seen` exported (one word), so the list uses the C5 condition the other trust reads use instead of a second copy.
* `api/src/features/client-money-trust.ts`: one provider line (the list needs the app's `PgMoneyVisibility`).
* `api/src/client-money/MODULE.rows/FO-7s3r-1.md`: the module card's row file (P-712).

## Checks and results
* Done when: `tests/check_fo7s3r_trust_request_list.ts` passes with a pass and a fail for each Part 1 line: **25 passed, 0 failed** (exit 0) at b50bb8468. Lines: (1) Ada's list newest first, Cancelled, Sent, Prepared; the Prepared one has no number, 1,000.00 + 130.00 = 1,130.00, its retainer version / Ben's request never in Ada's list; (2) outside C5 an empty list (an injected view, and the real adapter for a lead who is no prospect) / inside the view, the three / firm B's Owner naming firm A's client: 404; (3) without `agent/invoice:show` 403 / the Owner 200; (4) 51 requests page 50 + 1 and 20 + 20 + 11, newest first, no repeat or gap, ties on `created_at` broken by id / pageSize 51 and a made-up cursor: 422; (5) status outside the six words: 422 naming status; no party, another kind, a bad case: 422 / `status=Prepared` and `status=Part paid` filter.
* Fail first: on the base the check stops (0 passed, 1 failed).
* Mutation: the C5 condition removed → both "2 fail" lines fail; the cursor's id tie-break removed → both "4 pass" lines fail (a gap at the tie); the status-word check removed → "5 fail" fails. All restored.
* Neighbours (exit 0 each): `check_fo7t_trust` 66/0, `check_r160_deposit_send` 50/0, `check_fo7s3n_trust_request_label` 17/0, `check_fo7t_money_out` 51/0, `check_fo7tm_move_to_case` 17/0.
* tsc: `typecheck.mjs` PASS, no new type errors (15 known, 0 fixed); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Stop after 3 tries on any one failing check (brief rule).
* Live AI off; no network; **cost US$0**.

## Review and break
(filled after round 1)

## Walk
No screen in this part; j_60 W4 needs part 2's table and actions. The journey is walked by the check through the app's own routes (sign on paper → the Prepared request in the client's list → send → Sent with its number).

## On the demo
Nothing visible yet (part 2 draws the table). At :4400 the route answers for a signed-in staff member: `/api/front-office/money/trust/requests?party=person:<id>`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3r is the only row building the list; FO-7s3a's brief names it as missing), open PRs ("FO-7s3r", "trust request list": none but qa's #4599, which names the gap), `main` 9f090ab46 (`routes.ts` has no `GET requests`; no `list.ts`) and `qa/BUGS.md`; none. #4739 (R1.58 part 1d, `routes.ts`) merged before this branch (Lead 7, 17:00 IST).

Docs read: none (no new library API; Prisma `$queryRaw`/`Prisma.sql`/`Prisma.join` and Nest `@Query` as used across this app)

Card unchanged: the module card's frozen lines are not edited; the row's items are in `api/src/client-money/MODULE.rows/FO-7s3r-1.md`.

Context share: about 60% of this session.

## Questions for the tech lead
None yet. Part 2 (screens: the Trust requests table and the Prepared actions) follows this.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrbea3cKS4dvDtahUk
