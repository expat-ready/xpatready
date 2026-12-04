# FO-7s3r part 1, review round on the #4804 fix push (diff only)

PR expat-ready/xpatready#4804, branch `claude/lucid-hypatia-eqw1fx`. Diff-only review (REVIEW.md §6, P-303) of
`git diff 9be8f146076cd2153fca3c9479510410b4bfa610..9d60517b58114794c16b4deb7ea2e5970263eeac`. The earlier round
approved 9be8f1460. Nothing outside this diff is reviewed. Reviewer: a review agent that did not build the change.

**0 Important, 1 Nit, 0 Pre-existing**

## What the diff changes
Two commits, three files:
* `c110896339`: `prototype/studio/api/src/client-money/trust/list.ts`. The query of GET /api/front-office/money/trust/requests
  now goes through `parseInput(query("party","case","status","pageSize","after"), …)` (PF-28 (a), "every front-office
  body or query reaches a zod parse"), the same pattern as `platform/import/engine.ts:76,412`. The hand-written `one()`
  helper is removed. The 40-character cut of an unknown key's name (break part 1 Minor 2) still runs before the schema.
  `ListQuery` changes from a type to a schema value; nothing else imports it (grep: the only other `ListQuery` names are
  local consts in other modules). `tests/check_fo7s3r_trust_request_list.ts:219-221` adds one fail line: `status` given
  twice gives a 422 naming status.
* `9d60517b58`: `product/qa/reviews/claude-lucid-hypatia-eqw1fx.pr-body.md`, one record line only.

Nothing else changed. The route (`trust/routes.ts:40`) still passes `@Query()` unchanged, and the new `query: unknown`
signature accepts it.

## Checks run
* Postgres on 127.0.0.1:54329 was down. I started the cluster that already existed (`pg_ctl … start` on
  `.tools/solution-1-prototype/pg18-data`, nothing installed).
* `npx tsx --tsconfig api/tsconfig.json tests/check_fo7s3r_trust_request_list.ts`: **36 passed, 0 failed**, exit 0
  (the new line `FO-7s3r 5 fail (PF-28): a filter given twice is a 422 naming it` is PASS).
* I did not re-run `check_pf28_inputs` because it needs an isolated server copy on :4487. The builder reports 50/51 → 51/51.
  The CI shard decides.
* A direct probe of `TrustRequestList.list` with a stub database (a scratch script, not committed). It covers every point in the brief:

| Query | Result | Same as before the fix? |
|---|---|---|
| valid `party` only; valid party+case+`status=Part paid`+pageSize=10 | reaches the database | yes |
| no `party`, `party=""`, query `undefined` | 422 `fields.party` "Name one client as …" | yes |
| `case=""`, `status=""`, `pageSize=""`, `after=""` | 422 naming each field with the route's own words | yes (the query schema does not trim, so the values stay as given) |
| `status` of 500 chars | 422 `fields.status` "status is one of: …" | yes |
| `party`/`status`/`after` over 500 chars | 422 naming that field, "This is too long: at most 500 characters." | status 422 and the field name are unchanged; only the wording is new (before, a long value failed the field's own rule) |
| `party` twice; `status[a]=1` (an object) | 422 naming the field, "This must be text." | status 422 and the field name are unchanged; only the wording is new (was "Give party once.") |
| `party` and `status` both twice | 422 naming both fields | better: before, only the first one was named |
| unknown key of 100 chars | 422 naming the key cut to 39 chars plus "…" | yes (Minor 2 kept) |

The schema refusals have the same status and shape as every other door that uses `parseInput` (422, `code: "INVALID"`,
`fields: {name: words}`, title "Check the details"). This is a root-cause fix: the query now passes a real schema, so
`check_pf28_inputs` sees the parse. The fix does not add the route to the allow-list.

## Findings
1. **Nit** (two refusal shapes on one door). `api/src/client-money/trust/list.ts:44` against `:43,47-50`. The schema's
   refusals (a repeated or over-long value) come back with title "Check the details" and type `…/problems/invalid`, with
   no `errors` array. The route's own refusals (`bad` → `badField`, `invoices/drafts.ts:48`) come back with
   "Some details need fixing", type `…/problems/validation` and an `errors` array. Status, `code` and `fields` agree,
   and the web client (`web/src/modules/client-money/trust/requests/contract.ts:35`) never sends a repeated key, so no
   user sees this. The fix: none needed now. If wanted, a later money-wide row could make `badField` use `problem(FIELD_ERROR_STATUS, …)`.

The earlier Important findings: none were open at the approved SHA 9be8f1460. This push adds none.

## Questions (left-out work, P-582)
None. The full `check_pf28_inputs` run on the PR head is left to CI (shard 13).

Verdict: Approve 9d60517b58114794c16b4deb7ea2e5970263eeac
