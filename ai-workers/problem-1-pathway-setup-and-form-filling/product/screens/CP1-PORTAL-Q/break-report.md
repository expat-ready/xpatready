# Break report: CP1-PORTAL-Q (R1.62, client portal: the signed-in client's door to the family-link questionnaire)

Break run (permissions) at `5ed059ab4adbf77f253adcb6c2e8ebbf71e62275`, branch `claude/runtime-portal-q`, 13 Dec 2026.
Isolated copy `brq` on :4439 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400. US$0. Sample family from
`studio/tests/runtime/cp1-family.ts`, used by scratch scripts that were not committed. The copy is stopped and its database dropped.
The row's own check, `tests/check_cp1_portal_q.ts 4439 xr_studio_brq`: **26/26 passed** on this copy.
Scope is the API doors in `api/src/portal-questionnaire.ts` and the to-do `door`. This was a permissions run, so the
keyboard, 1024 px and 200 % zoom checks of `/portal/:firmKey/cases/:id/questions` were **not run**.

## Findings

### m1 (Minor): a save that starts just before the case is closed is still stored on the closed case
- **What I did:** 12 workers looped
  `POST /api/portal/cases/<A>/groups/<P>/rows {"group":"personal_details"}` with Client A's Bearer token. After
  1.5 s, staff sent `POST /api/runtime/cases/<A>/withdraw` (200, `"status":"CLOSED"`).
- **Expected:** once the case is closed, every portal write is the one 404 and nothing more is stored.
- **What happened:** 371 requests: 61 were 201 and 310 were 404. **8 `client_fact_record` rows have `source_json.at` later
  than `runtime_case.closed_at`.** Closed at 03:50:55.871-05 (08:50:55.871Z); rows were stored at 08:50:55.889Z, .947Z and
  56.000Z. 10 of the 2xx responses ended after the close.
- **Cause:** `PortalQuestionnaire.familyLogin` (portal-questionnaire.ts:30-31) checks `own.open` once, before the write.
  The write path it hands over to (`Runtime.addRow`/`putAnswer` → `reach`, runtime.ts:180-195, 820-824) never refuses a
  closed case. Evidence: the family link itself, `PUT /api/runtime/cases/<closed c2>/answers/<p2>/person.family_name` with
  `x-actor: user-Q`, answers **200** and stores `"AfterClose"`. So the portal's "a closed case is 404" holds for a single
  request but not across the moment of closing.
- **Severity reasoning:** the window is about 130 ms, and only the case's own client can use it (no other client's data is
  reachable). That is why it is Minor.

### m2 (Minor): the same race happens when the case's portal is switched off
- **What I did:** the same 12-worker loop, then staff sent `PUT /api/platform/cases/<A>/portal-switch {"on":false}` (200,
  `"portalOn":false`).
- **What happened:** 317 requests: 52 were 2xx and 265 were 404. **6 rows have `source_json.at` later than the moment the
  switch-off response came back**, and 7 of the 2xx responses ended after it.
- **Cause:** the same check-then-write at portal-questionnaire.ts:30-31. The portal switch is read once in
  `ClientIdentity.case` (service.ts:146-151) and not again when the write is stored.

## What held (each tried with the HTTP status and body shown)
- **Another client, another firm, portal off, closed, unknown or malformed case id:** each is a 404 with the body
  `{"type":".../not-found","title":"Not found","status":404,"detail":"No such case."...}`, byte-identical across them. Cases
  tried: Client B's session on A's case; a `sample-solo` client (signed in through `/api/portal/session/local`) on A's case;
  Client A's second case while its portal was off (that case's client record was moved onto A with SQL); a closed case; a
  write to a closed case (404, same body).
- **Path tricks:** an upper-case case id returns 200 and the lower-case canonical id (intended). `A%2F..%2FB`, `..%2FB`,
  `A/../B` and `/PORTAL/cases/B` are all the one 404.
- **Subject ids from another case:** these were refused, and the SQL count of the planted values (`HIJACK`, `HIJACK2`,
  `Trav`) is 0:
  - `PUT answers/<B's principal>/person.given_names`: 404 "That person is not on this case."
  - `POST groups/<PB>/rows`: 404
  - `PUT answers/<PB>/parent_1/...`: 404
  - subjects `..`, `%2e%2e`, `P%2F..%2FPB`, `P%2F..` and an upper-case P: all 404
- **Reconfirm door:**
  - B's officer-recorded background answer, through A's case: 404 "No such answer on this case." The answer is still live.
  - The same in upper case: 404.
  - Through A's second case, whose login is user-Q (B's family-link login): 404.
  - A's own answer: 201, stored with `channel client_reconfirm`, `actor user-P`, `from` set to the officer's answer.
  - A second reconfirm: 409 stale.
  - An upper-case own id returns 409 "Nothing to re-confirm". This is runtime code the row did not change; it refuses
    safely and the web page sends lower-case ids.
- **Private adult (QD-21 A7, an adult the staff ticked as private):** with the spouse ticked private, the portal view has
  no part for the spouse or `S/…`, and does not contain the spouse's date of birth (`includes(dob)` is false). The spouse
  is listed in `private_people` only. Each of these is a 403 "…answers are private to them and the firm…":
  - reconfirm of the spouse's answer, with and without a value (the value is not echoed)
  - `PUT S/parent_1/...`
  - `POST groups/S/sibling/rows`
  - none-apply on `S/sibling` and on `S/travel_history`
  - `DELETE groups/S/rows/r1`

  The SQL count of the planted `PRIV*` values is 0.
- **Header and session tricks:**
  - Bearer token plus `x-actor: user-O` plus `?mode=agent&view=agent` returns the same view as the plain portal read: the
    client's view (SQR), with `private_people`, and never the officer's Agent view.
  - A staff token on the portal door: 401 TOKEN_REFUSED.
  - A portal token on `/api/runtime/cases/<A>/questionnaire?mode=agent`, with or without `x-actor: user-O`: 403 link-only.
  - An adult's own-link session on the portal door: 401 (suite Q6). That own link still reads only the adult's own parts.
- **Ended or paused sessions:**
  - Paused (`…/portal/suspend`): read and write are 401 `client-paused`, and nothing is stored (`Susp` count 0).
  - After unsuspend, the old token is still 401 and a fresh sign-in returns 200.
  - After `POST /api/portal/session/end`: 401 `session-ended`.
- **Nothing minted, sent or created:** `person_link`, `demo_message`, `msg_email` and `msg_outbox` counts were
  `0/0/0/6` before and after the whole run, which included the reconfirms, saves and switch changes.
- **Same view as the family link:** the portal view is byte-identical to the family link's client view (SQR,
  `x-actor user-P`). Saves are stored as `channel questionnaire, by user-P`.
- **Text extremes:**
  - An empty value: 400 "Give a value".
  - 12 000 characters of mixed é/中文/ع: 400 "An answer is at most 4000 characters."
  - `<script>…</script>`: stored as text, 200.
  - An object `{"$ne":1}` on a text fact: 200, stored. This is the runtime's own value check, the same one the family link
    uses (`putAnswer`); the row did not change it, so it is not a finding here.
- **Saving at the same moment:** 25 saves of one fact at once, all with `expectedId:null`: one was 200 and 24 were 409.
  The family link's stale-answer rule holds through the portal.

Breaker: Approve 5ed059ab4adbf77f253adcb6c2e8ebbf71e62275
