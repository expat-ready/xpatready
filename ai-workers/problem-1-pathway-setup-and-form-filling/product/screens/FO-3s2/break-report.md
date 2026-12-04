# FO-3s2 break report: Google calendar adapter + shared OAuth helper (R1.43, Amendment A)

Head 87a60d566dcc3a94f1f90b3ab4f9110ca178f5cb, diff from FO-3s1 (10a540f4) on the studio paths named in the brief. There is no route or screen yet, so I attacked the code directly. Throwaway scripts in `/tmp/claude-0/s/514181751702/scratchpad/fo3s2-break/` (`b1.mts`, `b2.mts`) import the modules and run with `npx tsx --tsconfig api/tsconfig.json` from the studio folder. They use the real AES-256-GCM box and an in-process fetch stand-in. One local `http` server on 127.0.0.1 tests the real `fetch` body stall. No network, no Google call, US$0. Paths below are relative to `prototype/studio/`.

Every result was re-run on a `git archive` export of 87a60d5 (`tree/` in that folder). During this pass the shared checkout moved to 0b8b50be and gained uncommitted edits to the adapter, helper and test, which touch m3, m4 and m7. Those edits were not reviewed here.

## Major

**M1. Google tokens and the client secret get past PF-23's scanner, and redaction misses some of their shapes.** The row's Done-when says "no token appears in any log line (PF-23's scanner)". DW8 only proves this for the test's own run, because there the tokens are passed to `scanText` as seeded values. The CI scanner over real `api.log` files (`scan-logs.ts:56` RULES) has rules for email, Bearer/Basic and JWT only.
- Repro (b1 §11): `scanText(JSON.stringify({note:"<a sample access token> and <a sample refresh token> <a sample client secret>"}),"api.log",[])` → `[]` (no finding).
- `redactText` (`redact.ts:44,49,50`) leaves these unchanged:
  - the client secret field written `client_secret:`, a space, then a sample client secret (Google's GOCSPX- shape)
  - `"client_secret":"GOCSPX-…"` (JSON text)
  - `clientSecret=GOCSPX-…`

  The cause is that `\b(secret|token)` never matches after `_` or a lower-case letter, and there is no `GOCSPX-` shape. The token request body itself is `client_secret=…`.
- The URL-encoded refresh token also stays when it is not after `?`/`&`: `refresh_token=1%2F%2F0g…&grant_type=…` and `{"refresh_token":"1%2F%2F0g…"}`.
- So does an authorisation code: `code=4/0Aean…`, and the field `code` in an object.
- Expected: the scanner fails a line carrying `ya29.`/`1//`/`GOCSPX-`, and `redactText` hides the client secret in text. Actual: none of the above is caught. The adapter itself logs nothing, so this is the safety net the row asks for, and it is missing.

## Minor

**m1. busy() reads some malformed or odd replies as free, although it promises "never a silent free"** (`google.adapter.ts:115-124`). Each of these returns `[]` or ignores the error:
- `calendars:{a:{busy:"lots"}}` → `[]`
- `calendars:{a:{}}` → `[]`
- `calendars:{a:{busy:[…],errors:{}}}` → the `errors` object is ignored
- a ticked id named `constructor`, `__proto__`, `toString`, `hasOwnProperty` or `valueOf` that is missing from Google's reply → `[]`, because `cals[id]` finds `Object.prototype` (b1 §4).

Expected PROVIDER_ERROR in every case; it needs `Object.hasOwn` plus `Array.isArray(c.busy)`. Real Google ids rarely look like this, so this is Minor. A wrong "free" means a double booking.

**m2. A patch of a deleted Google event may report success** (`google.adapter.ts:141-148`). The adapter treats any 200 as written:
- `PATCH` answered `200 {id:"evt1",status:"cancelled"}` → `{external_event_id:"evt1"}` with no error.
- `PATCH evt1` answered `{id:"OTHER"}` → returns `OTHER` as the event id.

Google keeps deleted events with `status:"cancelled"`, and the stand-in's 404 is an assumption. Unconfirmed live: DW9 should patch a deleted event. If Google answers 200, this becomes Major: the booking reads as synced and the host's calendar shows nothing. No new event is created (held).

**m3. Meet on patch** (`google.adapter.ts:138,145`):
- A patch with `meet:false` of an event that had Meet sends no `conferenceData`. The old Meet link stays on the host's Google event, the adapter returns no `join_url`, and the event now shows both the old Meet and the new place.
- A patch with `meet:true` sends a new `createRequest` with a fresh `requestId` on every reschedule. Per Google's field description, a new id asks for a new conference, so the link may change with each reschedule (unconfirmed live).
- `meet:true` with Google's `createRequest.status: pending` (no link yet) returns no `join_url` and no error.
- Any https host is accepted as the Meet link (`hangoutLink:"https://evil.example/…"` was returned).

**m4. The used-nonce store locks out every person after 10,000 takes, and it is per adapter instance, not per process** (`oauth.ts:51-60,68`; `google.adapter.ts:66`).
- After 10,000 valid states are taken (a junk code is enough, because `take` runs before the code is checked), another person's fresh state → STATE_INVALID for up to 10 minutes, process-wide (b1 §2, 838 ms to fill).
- Two `GoogleCalendarAdapter`s on the same box both accepted one state. b1 §1: the second instance sent a token request. Google's code reuse check is then the only guard.

PR question 4 says "per process". In fact it is per instance unless FO-3s4/3s5 pass one shared `nonces` to every instance.

**m5. Ids containing only dots become path segments** (`google.adapter.ts:140,153`). `encodeURIComponent` leaves `.` alone, and `fetch` normalises the URL:

| Call | Request sent |
|---|---|
| calendar `..` | `DELETE /calendar/v3/events/evt1` |
| event `..` | `DELETE /calendar/v3/calendars/primary/` (calendars.delete) |
| upsert calendar `..`, event `..` | `PATCH /calendar/v3/` |

- `deleteEvent` does not validate its ids at all: event id `""` is sent, and so is a 100,000-character calendar id.
- A 404 on the mangled path then reads as "already gone".

The `calendar.events` scope limits the blast. Expected: refuse `.`/`..`/empty ids, or encode them as `%2E`.

**m6. A refresh reply or `onTokens` failure escapes the CalendarRefused contract** (`google.adapter.ts:177-182`; `oauth.ts:116-119`):
- `expires_in: 1e13` → raw `RangeError: Invalid time value`, both at refresh and at exchange.
- A 5,000-character `access_token` (over `CalendarTokens.max(4000)`) is accepted into `conn.tokens`. It only fails later when the caller re-seals it.
- `onTokens` throwing → the raw caller error propagates (`"db down while storing ya29.NEWNEWNEW"`, not a CalendarRefused), and `conn.tokens` has already changed.

Expected: the token reply is read against `CalendarTokens`, and an `onTokens` failure is wrapped.

**m7. Time limits** (`google.adapter.ts:188-195`; `oauth.ts:109`):
- With the real `fetch`, headers sent and the body stalled → `PROVIDER_ERROR "not readable"` after 304 ms, not `TIMEOUT`. `healthAfter` (`ports/calendar.port.ts:111`) then leaves the health unchanged instead of DEGRADED.
- One call can take up to 4 request limits: early refresh, the call, refresh on 401, and the retry. Slow answers just under a 300 ms limit took health 1,002 ms. With the 5 s default, that is about 20 s before DEGRADED.

**m8. calendarList has no item cap** (`google.adapter.ts:97-106`). 50,000 items per page and the same `nextPageToken` every time → 10 pages and 500,000 entries returned. The loop stops at 10 pages and then truncates silently.

Names are also mapped loosely:
- `summary:{…}` → `"[object Object]"`
- `summary:""` → an empty name instead of the id
- control characters pass through: `"line1\nline2\u0007"`

**m9. The state is not tied to whoever completes the callback** (forward risk for FO-3s5). `exchange(code,state)` connects the person named in the state, whichever Google account consented. If A sends B the consent link, B's Google calendar connects to A's ExpatReady account, unless the callback route checks that the signed-in session is the state's person. The port gives no parameter for that check, so FO-3s5's row should add it as a test.

## What held

- **Forged or swapped states are refused.** Each of these → STATE_INVALID before any token request:
  - a forged, edited or empty state
  - a state over 4 KB
  - a state moved to another person or with an upper-cased firm id
  - a mailbox-purpose state at calendar
  - a MICROSOFT-provider state at the Google adapter
- **Expiry and code reuse:** at exactly 10:00 the state is refused, at 9:59.999 it is accepted; the same state again → STATE_INVALID; a used code with a fresh state → CODE_USED.
- **Refresh loops:** 401 forever → exactly 1 refresh and 2 API calls, then REVOKED, health FAILED; `expires_in: 1` gives one refresh per call; a bad `expires_at` recovers through the 401 path.
- **Busy blocks carry nothing extra:** summary, attendees and location are dropped. A block outside the range is kept as busy. Duplicate ids only duplicate blocks.
- **No leaks in errors:** token endpoint and network errors that quote the secret → fixed messages, with no secret or token in the message, the properties or the stack; `Secret` is safe under JSON, String and inspect; a bad input throws a ZodError without the value.
- **Redaction that works:** `ya29.`/`1//` in plain text, `&refresh_token=1%2F%2F…`, nested `access_token`/`refresh_token`/`verifier` fields.
- **Encoding and pages:** `/ ? # %` in ids are encoded correctly; a repeated `nextPageToken` stops at 10 pages; `null`, number and string items in the calendar list are skipped.

Verdict: Changes 87a60d566dcc3a94f1f90b3ab4f9110ca178f5cb
