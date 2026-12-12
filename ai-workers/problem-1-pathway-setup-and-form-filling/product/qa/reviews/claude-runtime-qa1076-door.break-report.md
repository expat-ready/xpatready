# Break report: PR #6632 QA1076-DOOR (client's firm from the item, filing or review round in the path)

Head 6b62b3172eadc81bf4597b4ae546836bbfbed583, branch claude/runtime-qa1076-door. Permissions only (an API fix, not a screen).
Copy: `isolated.sh br_qa1076 4485 start --ttl 60 AI_LIVE=off`, now stopped (database dropped). Never :4400.
Set-up: `tests/qa/check_qa1076_client_two_firms.ts 4485 xr_studio_br_qa1076` gave 15/15 PASS. It left user-P (Client A)
with case A in the Sample firm and case B in the Sample solo firm, each with a filing, form items and a review round.
I then added user-Q (Client B) with one case in the Sample solo firm only, opened by user-S. So user-Q is a client in
one firm and has no case in the Sample firm.
Ids: IA = firm A item f88fa491…, FA = firm A filing a85c7ad7…, RA = firm A review round 5c8002e2…, MU = a made-up id
00000000-0000-4000-8000-0000000000ab. Headers: `x-actor: user-Q` or `user-P`, base `localhost:4485/api/runtime`.

## Findings

### Minor 1: a client can now tell that an item or filing id exists in a firm they have no case in (403 versus 404)
- What I did: as user-Q (a client in the solo firm only), I called the firm A ids and then the made-up id:
  `curl -X GET .../items/$IA -H 'x-actor: user-Q'` → **403** "Only the case officer can do this."
  `curl -X GET .../items/$MU -H 'x-actor: user-Q'` → **404** "No such item."
  The same split shows on `POST items/:id/sign-steps/print`, `PATCH items/:id/channel`, `GET filings/:id/addable-forms`,
  `POST filings/:id/ready` and `PUT filings/:id/application-number` (403 for FA, 404 for MU).
- Expected: another firm's row answers exactly like a made-up id (404). The case path already does this:
  `GET cases/<case A>` as user-Q → 404 "No such case.", and `GET cases/$MU` → 404.
- Before this PR: the door tagged user-Q's request with user-Q's own firm (ofClient). FORCE row security
  (`pf12_firm` on filing_item and filing) hid the firm A row, so `findUnique` found nothing and the route answered 404.
  Test section 3 shows this hiding: firm A's officer gets 404 on firm B's rows.
- Now: `doorFirm` (case-firm-door.ts:112-115) tags the request with the row's firm, so the row is visible. The handlers
  look the row up before they check the role: sign-steps.ts:64-65 (item, then `reach(..., "officer")`), readiness.ts:46-48,
  form-additions.ts:67, filing-record.ts:45. So the role refusal (403) now also shows that the row exists.
- Effect: a client in one firm, or with no case at all, can check whether a guessed item or filing id exists in any firm
  on the platform. No data, firm name or case id comes back, and v4 UUIDs cannot practically be guessed.
  This already happened inside the client's own firm (an id in user-Q's firm gives 403, the made-up id 404). The PR
  extends it across firms. Review rounds do not show it: review-rounds.ts:237 checks the role before looking the round up.
- Severity: Minor (existence only, only for clients, the ids cannot be guessed). A possible fix (I changed nothing):
  for a client, check the role before the lookup, as review-rounds and the case routes do, or answer 404 to a client whose
  own cases are not in the row's firm.

### Minor 2 (observation, not a regression): user-P, whose cases are in two firms, still gets 409 on a malformed child id
- `GET .../items/not-a-uuid -H 'x-actor: user-P'` → 409 CLIENT_IN_TWO_FIRMS. The same happens for
  `.../items/<IA>%2F..%2F<MU>`. user-Q gets 404 for both.
- Why: CHILD_IN_PATH matches only a well-formed UUID, so anything else falls back to ofClient, which is the old
  behaviour. The 409 tells user-P only about user-P's own cases, so this is not a leak. It is a leftover of the fix and
  is out of its stated scope. No action needed.

## What held
- No 2xx and no data for a client on any route under items, filings or reviews, whether the row was in the client's
  own firm, in another firm or made up. I tried every route as user-Q and as user-P: GET item, answer-sheet, pdf-copy,
  screens entered and unentered, sign-steps print and signed, channel, signed-scan (multipart), addable-forms (and /x),
  form-additions, ready, review, warnings pass, application-number, record corrections, fee-receipt (multipart),
  reviews read, open, checks, decision and reapprove. Every one answered 403 or 404. form-additions with an empty body
  gives 400 because the body is checked before the filing is read, the same as before; it does not tell whether the row
  exists. Test section 1 confirmed nothing is recorded (no sign step, filing status unchanged).
- The tag is the case's firm (`runtime_case.firm_id`), never a value the caller typed. Every child handler still
  calls `reach(..., "officer")`, so moving the firm tag gives a client no extra access.
- Path variants. An uppercase UUID matches and is lower-cased (403, as lowercase). A query string is stripped in
  `pathOf`, and so is a trailing `/`. A trailing extra segment, `//`, `/../` and `cases/../items/...` give the router's
  404. `/API/RUNTIME/...` falls through to the web app's HTML (it is not an API route). An encoded `%2F` does not match
  CHILD_IN_PATH, so it falls back as before.
- A made-up child id: the lookup returns null and the request runs with no firm tag. The route answers 404
  ("No such item." / "No such filing."), or 403 on reviews and answer-sheet, where the role is checked first. Never 409.
- Staff: the change sits only in the client branch of `doorFirm`. Staff still use `ofActor` and sessionPerson. Each
  firm's officer reads their own item (200). Firm A's officer gets 404 on firm B's item, filing and round (test section 3).
- SQL functions. As xr_app, `case_firm_of_item/filing/review` return only a firm uuid, or null for an unknown id. A
  non-uuid argument is refused by the type. xr_app still sees 0 rows of filing_item and runtime_case directly, and its
  `SET ROLE xr_case_lookup` is refused. All three functions are SECURITY DEFINER, STABLE, not executable by PUBLIC, with
  search_path pinned and pg_temp last. The new policies are only for xr_case_lookup reads (`USING (true)`, FOR SELECT),
  and its column grants are only (id, case_id).
- Telling whether an id exists: review rounds give 403 for both an existing and a made-up id, and case paths give 404
  for both. Only items and filings show the difference described in Minor 1.

Not tried: PF-25 firm-host routing (an earlier tag that disagrees → notInFirm) and a valid staff session (x-staff-session)
together with a client's x-actor. I had no sign-in on the copy, and the diff touches neither path.

Breaker: Approve 6b62b3172eadc81bf4597b4ae546836bbfbed583
