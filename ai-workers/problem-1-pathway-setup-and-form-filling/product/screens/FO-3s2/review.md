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

---

# Round 2 (diff only, P-277)

Reviewed commit: `a6ef677cb8c26d256a3f867bbd891142932918ab`. Diff read: `git diff 87a60d566d..a6ef677cb8 -- prototype/studio` (5 files: `google.adapter.ts`, `oauth.ts`, `redact.ts`, `scan-logs.ts`, the FO-3s2 test). Nothing outside that diff is raised. Builder's answers: the PR body's "Review round 1" section. This is a risky PR (sign-in tokens), so each round-1 Important needs a fix or a one-line reason (LR-133).

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `npx tsx tests/check_fo3s2_google_adapter.ts`: **83 passed, 0 failed**.
* `check_fo3s1_calendar_schema.ts`: **not run**. PostgreSQL on 127.0.0.1:54329 still gives no response.
* `check_pf23_observability.ts` without an isolated copy: every offline PF-23 case passed (redaction, the JSON logger, jobs, alerts, the scanner's planted-leak fail case). The only two failures are the live part, because no server was running (status 0, no `api.log`). That covers the shared `redact.ts` change.
* `scan-logs.ts --self-test` passes. A full `scan-logs.ts` run over the kept logs in `var/` (2 server logs, 1,364 lines) found **0** findings.
* `tsc --noEmit` on `api/` **did not finish here**: the whole project ran out of memory even with a 6 GB heap (exit 134). It reported no type error before it stopped, so the type check is unproven here, not failed. `tsx` loads and runs all five changed files. CI's type check is the record.
* No screen, so no walk at 1440 px and no journey test. Journey score: not applicable. No app was started, so no port was used. No network and no Google call.

## Round-1 findings
| # | Round 1 | Now | How I checked |
|---|---|---|---|
| R1-1 Important: Meet on patch | open | **Fixed** (root cause) | `google.adapter.ts:159`: a PATCH with Meet chosen now sends no `conferenceData`, so Google keeps the existing conference; with Meet not chosen it sends `conferenceData: null`. `:160`: a new `createRequest` goes only when the answer has no Meet link. The stand-in now follows Google's requestId rule and keeps the conference across a patch (test:109-117). New pass and fail tests: a reschedule keeps the same `join_url` and sends no `conferenceData`; unchosen removes it; chosen again adds one (test:284-292). |
| R1-2 Important: DW9 not done | open | **Resolved with a reason** (LR-133) | The client secret for the Google test user arrives with plan move 5. DW9 is run and recorded in this PR body before the `review: approved` label, and the PR stays a draft until then (PR body, answer to Important 2 and question 5). **Condition on this Approve:** DW9 (US$0, sandbox) is recorded in the PR body before the label, together with the items left to it below. If DW9 shows a live difference, the fix is a new round. |
| R1-3 Nit: 50-calendar limit | open | Fixed | `:121-125` groups the calendars by 50. Test: 61 calendars are sent as 50 + 11, and the 61st calendar's busy time is kept. |
| R1-4 Nit: nonce store per instance | open | Fixed | `oauth.ts:71-76` keeps one store per process. Test: a state taken by one adapter is refused by a second one. |
| R1-5 Nit: everything was TIMEOUT | open | Fixed | `:239-242` and `oauth.ts:114-116` keep TIMEOUT for `TimeoutError`/`AbortError` only; a refused connection is PROVIDER_ERROR, and health still reads DEGRADED (test). |
| R1-6 Pre-existing: lenient fake box | logged | Unchanged, the builder's question 3 | Not in this diff. |

## The breaker's findings
| Finding | Now |
|---|---|
| **M1** (Major): scanner and redaction blind to Google's shapes | **Fixed.** `redact.ts:45` exports one `GOOGLE_TOKEN` covering the access token, the refresh token (plain and `%2F`-encoded), the client secret and the authorisation code. `scan-logs.ts:63` reuses its `.source` without the `g` flag, so the scanner has no `lastIndex` state. `redact.ts:50` adds the `client_`/`refresh_`/`access_`/`id_` field names. New tests use values made at run time and no seeded list. All the breaker's repro shapes are now caught or redacted. |
| m1: broken busy answers read as free | Fixed (`:129-131`): an own entry per calendar, an errors list that must be empty, and a busy list that must be an array. A `constructor` id is refused (test). `__proto__` coming from JSON also ends up refused, because `Object.assign` sets the prototype instead of an own key, so the read fails safe. |
| m2: a cancelled event or another id read as written | Fixed (`:166-167`); see Nit 1 for the order of the checks. |
| m3: Meet parts | Fixed: the patch (R1-1), the link must be on `meet.google.com` (`:252`), and a pending conference gives no link (the builder's question 6, to FO-3s4). |
| m4: the full nonce store refused everyone | Fixed: the entry that ends soonest makes room (`oauth.ts:56-59`). The reason given holds: a state whose entry was dropped early is still tied to one code, and Google takes a code only once. |
| m5: dot ids folded into another path | Fixed: `pathId` (`:262-265`) runs on every path, `deleteEvent` too. A test checks that no request is sent. |
| m6: a token reply outside the limits; `onTokens` throwing | Fixed: `expires_in` must be a whole number of at most a year (`oauth.ts:128`), `tokensFit` matches `CalendarTokens`' 4,000/3,000 limits, and `onTokens` is called before `conn.tokens` changes and is wrapped as PROVIDER_ERROR (`:200-208`). |
| m7: a stalled body; up to 4 time limits | A stalled body is now TIMEOUT (`:221-226`, `oauth.ts:118-121`). The overall bound across the 4 limits goes to FO-3s4 (question 6). That is reasonable for this row. |
| m8: calendar list without a cap; odd names | Fixed: at most 2,500 calendars or 10 pages, then a refusal, never a silent cut. Names must be text, control characters become spaces, and an empty name becomes the id (test). |
| m9: the state is not tied to the signed-in session | Goes to FO-3s5 (question 6). Agreed; it was also in my round-1 questions. |

## Regression check on the shared redaction and scanner (`redact.ts`, `scan-logs.ts`)
I probed both with benign lines (script in the scratchpad, not committed). Outcome only, no values:
* **No change** (correct):
  * a path such as `/api/cases/2024/0…` (the `/` and `.` look-behind holds);
  * dates written with `/`;
  * `csrf_token=…` (no new prefix, the same as before);
  * `token_count: 12`;
  * `access_token_expires_at: …` and `client_secret_set=true` (the `[:=]` must follow the name directly);
  * a URL path or a protocol-relative link holding `1//`;
  * `11//…`.
* **Redacted, and correctly so:** `id_token: …` and a JSON `refresh_token` field.
* **Theoretical false positive:** a standard-base64 blob with a `+` right before `4/0` (or `1//`), followed by 16 or more URL-safe characters, is redacted and fails the scanner. The odds are about 1 in 10^7 per character position, and PF-23 logs hold ids and rule names, not blobs. The `1//` case existed before this diff. The failure is loud (CI fails), never a silent leak, so this is not a finding.
* **No other log rule is affected.** The Google rule is the last in `RULES`, and `scanText` stops at the first match, so other rules report as they did before. `redact.ts` has no imports, so the import into the standalone CI script (`ci.yml:449-450, 503-504`) adds no dependency.

## Findings
1. **Nit: order of the checks after a patch.**
   * **Where.** At `google.adapter.ts:160`, the second PATCH (a new Meet request) runs **before** the cancelled and other-id checks (`:166-167`).
   * **Effect 1.** A Meet booking whose Google event was deleted (Google answers 200 with `status: "cancelled"`) is sent one more PATCH. That PATCH asks for a Meet on the deleted event before NOT_FOUND is raised.
   * **Effect 2.** When the first answer has a pending conference (no link yet, break m3), the second PATCH asks for another one with a new `requestId`. That can replace the pending conference.
   * **Why it is only a Nit.** The result the caller gets is still correct (NOT_FOUND, PROVIDER_ERROR, or no link). Bug class: an extra side effect on an outside system before validation.
   * **Fix.** Run the `status`/`id` checks on the first answer before `:160`. Ask for a Meet only when `d.conferenceData` is absent (not merely when no link can be read). DW9 can confirm what Google returns for a pending conference.

## Left to DW9 (part of the condition on R1-2; no new scope)
These are already named by the builder or in round 1:
* a patch with `conferenceData: null` really removes the Meet;
* Google always returns `busy: []` for a free calendar (`:130` now refuses an entry without it, so a missing list would make every read fail safe);
* a free all-day event is left out (DW4);
* a patch of a deleted event answers 200 `cancelled` or 404 (m2);
* a patch after the host edited the event in Google (SEQUENCE).

## Verdict
No Important is open. R1-1 is fixed at its root cause. R1-2 (DW9) is resolved with the builder's one-line reason, under the condition stated above: DW9 is recorded in the PR body before the label, while the PR stays a draft. The breaker's M1 is fixed, with no regression found in the shared redaction or the scanner. Nit 1 is optional.

Verdict: Approve a6ef677cb8c26d256a3f867bbd891142932918ab

## Round 3 (diff-only, merge of main at a6092721f425920e6cf02e97b7fa2886de515a65)

0 Important, 0 Nit, 1 Pre-existing.

Scope (REVIEW.md, P-277 diff-only): `git diff 92bce2ac6 HEAD -- <FO-3s2's 14 files>` is empty; FO-3s2's files are byte-identical to the last pushed head. Main changed two modules FO-3s2 depends on: `api/src/platform/config/settings.ts` (FO-6v part 2: optional `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`, `boldsign.webhookSecret` on `PlatformConfig`) and `api/src/platform/secret-box/stores.ts` (PF-8s part 3: `COUNT_FN` in `sealedStoreReport`). Neither touches the Google settings, `secretBox` keys, `STORES`, `registryFindings` or `sealedCheckFindings`, which are what FO-3s2 and its tests use. Main did not change redact.ts, scan-logs.ts, oauth.ts, google.adapter.ts, calendar.port.ts or calendar-port.contract.ts.

Re-run on this head (US$0, no port): check_fo3s2_google_adapter 83/83, check_fo3s1_calendar_schema 57/57.

1. **Pre-existing** (module-cards check, `product/tools/module-cards.py tree`/`pr`): 13 tree FAILs and `api/src/MODULE.cases.md` at 41 lines (over 40). origin/main has the same 13 FAILs and the same 41-line file. None names an FO-3s2 file or fragment, and `pr` reports 0 modules touched by FO-3s2. Not this PR's to fix.

Verdict: Approve a6092721f425920e6cf02e97b7fa2886de515a65

## Round 4 (diff-only, `git diff 5fb80483e1 ecae23ceb7`)

0 Important, 0 Nit, 0 Pre-existing.

Scope (REVIEW.md, P-277 diff-only): one line, `api/src/front-office/calendar/google.adapter.ts:90`, the missing-scope refusal now reads "Calendar access was not fully allowed: start again and allow every permission Google asks for." This fixes CI `fast`'s QA-182 failure (P-63: no shown message says box) at its root cause: the message itself, not the sweep. The wording is plain and accurate: Google's consent screen lists each requested access, with granular checkboxes, and asks the user to allow it; the text names the action, not the control. No test asserts the old or the new text (grep of studio/tests for "tick every box" and "not fully allowed": no hits); the remaining "every box" hits are code comments and form-field test labels, which QA-182 does not read.

Re-run on this head (US$0, no port): check_qa182_no_box_words 8/8, check_fo3s2_google_adapter 83/83.

Verdict: Approve ecae23ceb7e6d31a4d8d24483e04dc3c9fd3573f
