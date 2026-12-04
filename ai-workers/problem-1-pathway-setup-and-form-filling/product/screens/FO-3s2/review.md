# Review: FO-3s2 (R1.43 two-way calendar sync, part 2: the Google adapter and the one shared OAuth helper, Amendment A), round 1

Reviewed commit: `87a60d566dcc3a94f1f90b3ab4f9110ca178f5cb` on `claude/sleepy-darwin-sz536a-fo3s2`. Diff read: `10a540f42e..87a60d566d`, FO-3s2's own files only (the `ports/notifications.ts` lines come from the `main` merge and were not reviewed).
Reviewer: a fresh context that did not build this row. Rules: root `REVIEW.md`, `rules/review-judgement-rules.md`.
Risky PR (REVIEW.md §5): yes. It handles sign-in tokens (OAuth for an outside account), so every Important needs a fix or a one-line reason before Approve.

**2 Important, 3 Nit, 1 Pre-existing**

## What I checked, and how
* **Suites, run myself** in `prototype/studio`. `npx tsx tests/check_fo3s2_google_adapter.ts` gave **63 passed, 0 failed**. The DW6 timeout case took about 5 s.
* **`check_fo3s1_calendar_schema.ts`:** the local PostgreSQL on 127.0.0.1:54329 is **down** ("Connection refused"). Its 20 offline cases passed, including the round-2 nit lines for NEL, NUL, ESC, the zone and the user in the link. The database part did not run, including the rewritten foreign-key check (test:185-189).
* **No screen, so no walk at 1440 px and no journey test** (on the caller's instruction). Journey score: not applicable. No app was started, so no port was used.
* **PKCE (S256).** `oauth.ts:43-46` makes an 86-character verifier and a SHA-256 base64url challenge, and the consent link carries `code_challenge_method=S256` (test:174-176, 192).
* **The state** is sealed with the real AES-GCM box, its owner tied to (firm, person, `oauth-calendar`) (`oauth.ts:64,74,82`):
  * forged, edited, moved-person, other-purpose, empty and over-long states are all refused, and nothing reaches the token endpoint (test:182-188);
  * it is single use through the nonce (`oauth.ts:84`, test:195, 215);
  * a state older than 10 minutes is refused (`oauth.ts:84`, test:207).
* **Mutations, by reading.** Each of these turns a test red: dropping the nonce take (test:195 expects STATE_INVALID but would get CODE_USED), dropping the expiry check (test:207), and dropping the unreadable-calendar refusal (test:236).
* **Tokens are never in messages or logs.** Every `OAuthRefused` and `CalendarRefused` message is fixed text; at most it holds the HTTP status (`oauth.ts:114-118`, `google.adapter.ts:191-196`). Neither the helper nor the adapter logs anything.
* **Redaction (PF-23).** `redact.ts` gains the token field names and Google's `ya29.`/`1//` token patterns. DW8 runs PF-23's scanner over the real log lines, with a planted line that it catches (test:314-327). Also checked:
  * the new names `credential` and `verifier` also redact the licence-record body in `identity/routes.ts:29` and Cognito's `verifier`. That is safe: it can only hide more;
  * the existing check `check_pf23_observability.ts` (the builder reports 101/101) was not re-run by me, because it needs an isolated copy of the app.
* **Least scopes.** The adapter asks for `calendar.freebusy`, `calendar.calendarlist.readonly` and `calendar.events`, and refuses a consent where any of them was unticked (`google.adapter.ts:85-86`, test:211). I agree with the builder's question 1 (keep `calendar.events`, because AG-4-40 rule 2 allows a shared booking calendar).
* **Busy times.** Only start and end are kept, even from a reply that carries titles (`google.adapter.ts:121`, test:229). A ticked calendar Google cannot read fails the whole read, so it is never shown as free (`:119`). The free all-day case is Google's own filter, played by the stand-in (test:94). DW9 has to confirm that live.
* **Refresh and errors.**
  * The token is refreshed early in its last minute (`:188`) and once on a 401 (`:190`).
  * A refresh answered `invalid_grant` gives REVOKED, and health reads FAILED (`:172`, `:165`). No answer gives TIMEOUT, and health reads DEGRADED (`:173`, `:208-209`).
  * New tokens go to `onTokens` for the caller to re-seal (test:273).
* **Amendment A's grep test** (test:332-334) finds PKCE only in `platform/oauth/`.

## Done when
| Line | Pass | Fail | Holds? |
|---|---|---|---|
| DW1 forged state refused, nothing stored | test:189-190 | test:186-188 | Yes |
| DW2 reused code refused | test:202 | test:195, 198-199 | Yes |
| DW3 two calendars, titles dropped | test:224, 231 | test:225, 229 | Yes |
| DW4 all-day free does not block | test:232 | test:235 | Yes against the stand-in (Google does the filtering; DW9 confirms) |
| DW5 insert, patch, delete with SEQUENCE | test:247-256 | test:257-258 | Yes for times. A patch's Meet handling is not covered (Important 1) |
| DW6 revoked gives FAILED, 5 s gives DEGRADED | test:291 | test:280-288 | Yes |
| DW7 Meet only when chosen | test:264 | test:261 | Insert only (Important 1) |
| DW8 no token in any log line | test:318, 322 | test:320, 324 | Yes |
| DW9 manual sandbox proof (US$0) | none | none | **No: not done** (Important 2) |

## Findings
1. **Important: non-idempotent update, and a test gap.** At `api/src/front-office/calendar/google.adapter.ts:138` and `:141-143`, every upsert sends `createRequest` with a new `randomUUID()`, and that includes a PATCH.
   * **What Google does with that ID.** Its own docs (`@googleapis/calendar` 20.2.0 `build/v3.d.ts:492-494`, on `requestId`) say: "Clients should regenerate this ID for every new request. If an ID provided is the same as for the previous request, the request is ignored."
   * **Effect 1: the link changes.** A reschedule, or a retry under AG-4-42 rule 4, of a Meet booking asks Google for a **new** conference each time. The join link changes, and the link the booker already received stops matching the host's event.
   * **Effect 2: an unchosen Meet stays.** A PATCH with `meet: false` never clears an earlier conference. The event keeps a Meet that is no longer chosen, against AG04-D12 (only what runs the meeting) and AG-4-29.
   * **Why the tests miss it.** The stand-in (test:107-109, 118-119) makes a Meet only when the request has `createRequest`, and never models a conference that is already there. No test patches a Meet event.
   * **Fix.** Send `createRequest` only on insert, or use a `requestId` that stays the same for each booking event (for example `booking_id`), so a repeat is ignored. On a PATCH with `meet: true`, return the event's existing link. On a PATCH with `meet: false`, send `conferenceData: null` (with `conferenceDataVersion=1`).
   * **Tests to add.** Pass: patching a Meet event keeps the same `join_url`. Fail: patching to `meet: false` leaves no conference. Make the stand-in keep `conferenceData` across a patch.
2. **Important: a Done-when line is not met.** The row's Done-when includes "one manual sandbox proof with a real Google test account is recorded in the PR (US$0)". The PR body says DW9 is "**not done yet**".
   * **Why it matters more here.** The endpoints, scopes and reply shapes were read from Google's packages, not checked live (builder's question 2). DW9 is the only check against real Google, for example that a free all-day event really is left out (DW4) and that a patch with the booking's SEQUENCE is accepted.
   * **Fix.** Run DW9 and record it in the PR before merge. Or the tech lead writes a one-line resolution that moves DW9 to a named X-row (REVIEW.md §5, this is a risky PR).
3. **Nit: limit mismatch.** `google.adapter.ts:114` sends every ticked calendar in one freeBusy call. `BusyQuery` allows 100, but Google takes at most 50 per call (`v3.d.ts:1097-1100`, `calendarExpansionMax`).
   * **Effect.** A person with 51 to 100 ticked calendars gets PROVIDER_ERROR on every read. This fails safe: slots fall back to ExpatReady's own data.
   * **Fix.** Split the request into groups of 50, or cap `BusyQuery` at 50.
4. **Nit: hidden per-instance state.** `oauth.ts:68` uses a new `memoryNonces()` for each `oauthState`, so each `GoogleCalendarAdapter` keeps its own (`google.adapter.ts:66`).
   * **Effect.** If FO-3s4 or FO-3s5 builds the adapter per request, the single-use rule quietly stops working.
   * **Fix.** Use one nonce store per module as the default, or make `nonces` required, and say in the row file that the adapter is a singleton.
5. **Nit: misleading error code.** `oauth.ts:106-107` and `google.adapter.ts:208-209` call every `fetch` failure TIMEOUT, including a DNS, TLS or refused-connection failure.
   * **Effect.** DEGRADED is still right, but an operator reading TIMEOUT will look in the wrong place.
   * **Fix.** Keep TIMEOUT for the abort `TimeoutError` only, and report the rest as PROVIDER_ERROR or as an "unreachable" code.
6. **Pre-existing: weak test double.** `ports/secret-box.ts:115`: `fakeSecretBox.open` decodes base64url leniently, so with the test box a sealed value with a character added still opens. This is the builder's question 3. This suite uses the real AES-GCM box (test:151), so DW1 holds. Logged for a small row that makes the fake strict.

## Questions (left-out work, P-582: for the tech lead to add the X-rows)
* **FO-3s5, the callback route.** The grant returns the state's firm and person (`google.adapter.ts:88`). The callback must check that they match the signed-in session; otherwise "only the person connects their own calendar" (AG-4-40 rule 1) fails. The state keeps the verifier sealed in the URL rather than in the server session, which is sound only with that check.
* **FO-3s4, retries.** A POST insert that times out after Google wrote the event makes a duplicate when it is retried (AG-4-42 rule 4). Set a client-chosen event `id`, which Google accepts, or look the event up before inserting again.
* **FO-3s4, own events.** AG-4-41 rule 3 says events ExpatReady wrote itself are ignored, but freeBusy cannot leave them out. The booking side has to subtract its own bookings.
* **DW9 should also try** a patch after the host has edited the event in Google, which can raise Google's SEQUENCE above the booking's.
* **Builder's questions.** 1: agree. 2: covered by Important 2. 3: covered by Pre-existing 6. 4: agree, while there is one API process (P-562).

Verdict: Changes 87a60d566dcc3a94f1f90b3ab4f9110ca178f5cb
