# Break report: PF-F3 part 6 (R1.66, "a file is not served until its scan is clean"), file scan state in words

Code: `claude/runtime-pff3-state-words` at 6c590999d8a66e151bc07db36193001edd83cbd1 (the worktree's HEAD 224364f9c6 only changes the PR body).
Target: `GET /api/platform/files/state?key=` (`api/src/platform/files/scan/state-routes.ts`) and `FileStates.of` (`api/src/platform/files/scan/state.ts`).
Spec: BACKLOG PF-F3 item (6); plan in `product/qa/reviews/claude-runtime-pff3-state-words.pr-body.md`.
Scope: only the staff route and the service. The client's route is not built (PR question 1), so nothing about it is counted as a finding.

## How
A scratch script outside the worktree (`/tmp/claude-0/s/952995432880/scratchpad/brk6/break.ts`) is modelled on `tests/check_pff3_state.ts`. It boots a Nest app with PF-4's guard, ConfigReadGuard, the firm walls and the platform-files feature, on a scratch DB on Postgres :54329, and signs in with local sessions (firm A `sample-firm`, firm B `sample-solo`). Raw `node:http` requests keep odd paths and queries exactly as sent. Each scratch DB was dropped afterwards (none is left), and :4400 was never touched. The PR's own suite was re-run: `check_pff3_state.ts` passes 15/15.

## Attempts (firm B's token asking for firm A's QUARANTINED file unless noted)
| # | What I did | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Plain key | 404, same as no file | 404 `{"title":"Not found","detail":"No such file."}` | held |
| 2 | Key in upper case | 400 or 404, no leak | 400 in words | held |
| 3 | Spaces or tab around the key; NBSP or BOM (U+FEFF) around it | 404 for B; 200 for A | B 404; A 200 (JS `trim` removes them, `state.ts:21`), and the answer's key is the trimmed one | held |
| 4 | `case-documents/%2e%2e/<key>` | 400 | 400 | held |
| 5 | Trailing slash on the route (`/state/?key=`) | same as without it | B 404, A 200 (same guard) | held |
| 6 | Trailing slash on the key; key double-encoded | 400 | 400 | held |
| 7 | `key` repeated (an array), `key[]=`, `key[a]=` (an object) | 400, never a 500 | 400 (`FileKey.safeParse` on a non-string) | held |
| 8 | Firm A's id put before the key (`<A>/<key>`) | 404 | 404 (keys are relative to the firm; the query and the wall both use the session's firm) | held |
| 9 | `%00` after the key; Cyrillic `а` in place of `a`; full-width letters | 400, no DB error | 400 | held |
| 10 | Key of 300 characters / 301 / ~8 KB query | 404 / 400 / refused | 404 / 400 / 431 from Node's header limit | held |
| 11 | `%` and `_` as wildcards | 400 (the query is equality, not LIKE) | 400 | held |
| 12 | Matrix parameter `;key=`; `#fragment` | not routed / ignored | 404 from Nest's router / 404 "No such file." | held |
| 13 | Same key stored in both firms, A CLEAN and B QUARANTINED | each firm reads its own | A "Clean", B "Removed — infected file" | held |
| 14 | Existence oracle: B asks A's key vs a key no file has (status, body, length, ETag) | the same | the same status, body and ETag (`W/"2e-vc8…"`), 46 bytes | held |
| 15 | Existence oracle by timing: 400 calls each, interleaved | no usable difference | median 6.00 ms vs 5.85 ms (one equality query either way; noise) | held |
| 16 | No token, a made-up token, Basic auth, a token signed with another key | 401 | 401 (NOT_SIGNED_IN or TOKEN_REFUSED) | held |
| 17 | Expired token (clock moved +1 h) | 401 | 401 TOKEN_EXPIRED | held |
| 18 | Token without the second sign-in step | 401 | 401 TWO_STEP_REQUIRED | held |
| 19 | Suspended staff member; deactivated staff member; session revoked | 401 | 401 STAFF_NOT_ACTIVE (both) and SESSION_REVOKED | held |
| 20 | Firm on SECURITY_LOCK; firm DELETED; firm on PAYMENT_HOLD | 401, 401, read allowed | 401 FIRM_LOCKED, 401 FIRM_CLOSED, 200 | held |
| 21 | A token from our own staff's sign-in (system plane) | 401 | 401 TOKEN_REFUSED | held |
| 22 | Firm B's token plus `X-Support-Session`, `X-Firm-Id: <A>` and `X-Actor: user-R` headers | none of them change the firm | 404 (the firm comes from the session only) | held |
| 23 | Case Officer (user-O, the least-privileged role) | 200 (`@AnyStaff`, as planned) | 200 | held (as designed) |
| 24 | POST, PUT, DELETE, OPTIONS; HEAD | not routed; HEAD as GET | 404 from Nest's router; HEAD 200 with no body | held |
| 25 | `<script>alert(1)</script>` as the key; any 400 or 404 | no input echoed | fixed words; the key is never echoed in an error | held |
| 26 | Leaks on a QUARANTINED 200 | `key`, `state`, `words` only | exactly those three; no `EICAR`, size, sha256 or signature | held |
| 27 | 300 parallel requests from 2 firms, mixing hits and misses | no 500, no firm bleed | 100× 200, 200× 404, exactly as expected; 0 status 500 in the request log | held |
| 28 | Service: a non-string key (an object with `toString`) | 400 | 400 | held |
| 29 | Service: a firm id that is not a UUID, or an empty one | throws | throws a plain Error (`firmScope: … is not a firm id`). Not reachable from the route: the firm always comes from the session | held (not reachable) |

## Findings
None at Blocker, Major or Minor.

## Notes outside this PR (not findings)
* `/API/Platform/Files/State` (upper-case path) with a staff token gets 403 "Not for a link session" from `api/src/core.ts:101`. ConfigReadGuard's platform-path test (`core.ts:97`) is case-sensitive, unlike PF-4's `PLATFORM_PATH`. The request is refused, so nothing leaks, but the words are wrong. The behaviour was already there before this PR and is the same for every platform route.
* The 200 answer has no `Cache-Control: no-store` (only a weak ETag). This is the same on every route: no route in the app sets the header.
* The 400 and 404 bodies are `{title, detail}`. In the real app, main.ts's `ProblemErrors` adds `type` and `status`; the scratch harness, like the PR's own test, does not mount that filter.

## What held
Firm isolation, from both the `firmId` filter in the query and PF-12's wall: B never read A's state, whatever key trick was used. There is no existence oracle by status, body, length, ETag or timing. Every rule about sessions and staff status comes from the shared guard. Key validation never reached the database with a bad value, and nothing returned a 500. The answer carries the key, the state and the words only, and errors never echo the input.

Verdict: Approve 6c590999d8a66e151bc07db36193001edd83cbd1
