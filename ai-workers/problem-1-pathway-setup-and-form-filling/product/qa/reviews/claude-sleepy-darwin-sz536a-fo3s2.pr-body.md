**Stacked on `claude/sleepy-darwin-sz536a` (FO-3s1).** Depends-On: FO-3s1's PR (branch `claude/sleepy-darwin-sz536a`). Review only the diff from that branch: `git diff claude/sleepy-darwin-sz536a...claude/sleepy-darwin-sz536a-fo3s2`. Merge after FO-3s1; then this branch merges `main` (no rebase).

**What and why.** FO-3s2 (R1.43 two-way Google or Outlook calendar sync, part 2): the Google adapter behind `CalendarPort`, and (row Amendment A, P-526) the ONE OAuth helper that Google and Microsoft, calendar and mailbox (PF-19mc) all use. Nothing a person sees changes yet: FO-3s4 wires busy times and events into booking, FO-3s5 adds My account → Calendar.

First line: no migration, no route, no shared contract change. One shared platform file gains lines: `observability/redact.ts` (PF-23's list gains the OAuth token fields and Google's token shapes, as the row asks). No new package.

**Plan (as built).**
* `api/src/platform/oauth/oauth.ts` (Amendment A): `pkcePair` (RFC 7636 S256: an 86-character verifier, its SHA-256 challenge); `oauthState(box, purpose)`: the state is `<firm>.<person>.<SecretBoxPort seal>` of {provider, verifier, nonce, 10-minute expiry} for owner (firm, person, `oauth-<purpose>`), so a forged, edited, moved-to-another-person or other-purpose state never opens, the verifier never leaves the server unsealed, and each nonce is taken once (`UsedNonces`, in-memory per process; Google also refuses a used code); `consentUrl`; `exchangeCode`, `refreshTokens`, `revokeToken`: form POSTs through `fetch` with a time limit; Google's `invalid_grant` → `INVALID_GRANT`, no answer → `TIMEOUT`; no message ever holds a token, code, verifier or Google's reply. No new signing key: it reuses PF-24's box.
* `api/src/front-office/calendar/google.adapter.ts` `GoogleCalendarAdapter implements CalendarPort`: least scopes `calendar.freebusy`, `calendar.calendarlist.readonly`, `calendar.events` (question 1); `access_type=offline`, `prompt=consent`; a consent with a scope unticked is refused (never a half connection); `busy` = one freeBusy over exactly the ticked calendars, start and end kept, anything else dropped, a calendar Google cannot read fails the read (never a silent free), `BusyQuery` checked first; `listCalendars` (can take bookings = owner or writer); `upsertEvent` insert or patch on the booking calendar with the booking's SEQUENCE, only title, times, "Open in ExpatReady", place; Meet asked for (`conferenceDataVersion=1`, `hangoutsMeet`, a fresh requestId) and returned only when chosen; `deleteEvent` (404/410 = already gone); `health`; a token in its last minute is refreshed first, a 401 refreshes once and retries, the new tokens go to `conn.onTokens` for the caller to re-seal; a refresh answered `invalid_grant` → REVOKED (FAILED), no answer in 5 s → TIMEOUT (DEGRADED).
* `ports/contracts/calendar-port.contract.ts` (P-606): 7 cases, run by `fakeCalendar` and by `GoogleCalendarAdapter`.
* `observability/redact.ts`: field names `credential`, `tokencredential`, `codeverifier`, `verifier`, `authorizationcode`; Google's `ya29.…` and `1//…` in free text become `[token]`.
* FO-3s1 round 2's nits 4-6 (that PR was approved without a third round): `ports/calendar.port.ts` one-line text refuses NEL, NUL, ESC; the link's user or password is read with `new URL` (any case); a zone must be an IANA name; `check_fo3s1_calendar_schema.ts` reads the event's three keys by name (57/57).
* Row files: `front-office/MODULE.rows/FO-3s2.md`, `platform/MODULE.rows/FO-3s2.md`.
* Not built here (the row's touch list named `…/calendar/oauth.ts`): Amendment A puts the helper in `api/src/platform/oauth/` instead, so there is no front-office copy.

**Done when** (each a pass and a fail, `tests/check_fo3s2_google_adapter.ts`, against Google's answers as recorded shapes served in process, the real AES-256-GCM box; no network, no Google account, US$0):
* DW1 a forged state → refused, nothing stored: forged, edited, moved to another person, other purpose, empty, over-long → STATE_INVALID, and no request reached Google's token endpoint (the code unspent); pass: its own state connects the person it named.
* DW2 a reused authorisation code → refused: the same code and state → STATE_INVALID; the used code with a fresh state → CODE_USED (Google's invalid_grant); that attempt spends the fresh state too; starting again connects. Plus: a state older than 10 minutes, a consent with a scope unticked.
* DW3 busy over two ticked calendars returns both blocks and drops all titles: both blocks, start and end only, one freeBusy over exactly those calendars, no event list read; fail: a reply carrying titles and places still gives times only.
* DW4 an all-day event marked free does not block; fail: the same event marked busy does.
* DW5 insert then patch then delete hit the right calendar with SEQUENCE kept: POST on the booking calendar with SEQUENCE 0 and only the five fields, PATCH of the same id with SEQUENCE 1, DELETE, a second DELETE (410) not an error; fail: a patch of a gone event is NOT_FOUND (no new event made), another calendar untouched.
* DW6 "token revoked" → FAILED, a 5-second timeout → DEGRADED: refresh answered invalid_grant → REVOKED and health FAILED, no event written; no answer → health DEGRADED after 5 s (measured 4.9-8 s), busy TIMEOUT; pass: CONNECTED again once Google answers.
* DW7 a Meet link is returned only when chosen.
* DW8 no token appears in any log line (PF-23's scanner over every line written while the adapter ran, the tokens and client secret as seeded values); fail: a planted line with the refresh token is found; the new field names and Google's token shapes are redacted.
* DW9 one manual sandbox proof with the Google test account ("test user 1"), US$0: **not done yet**: the client secret comes when FO-3s1 has a PR (plan move 5). Recorded here when run.
* Plus: CalendarPort's contract 7/7 for the fake and 7/7 for the adapter; Amendment A's grep test (PKCE and the state only in `platform/oauth/`); least scopes and S256 in the consent link.
* Stop after 3 tries on any test.

Mutation: the adapter keeps Google's busy entry as it came (no start/end pick) -> tests/check_fo3s2_google_adapter.ts fails (62/63, exit 1: DW3 "a reply carrying titles" red)
Mutation: invalid_grant mapped to PROVIDER_ERROR (neither CODE_USED nor REVOKED) -> tests/check_fo3s2_google_adapter.ts fails (56/62, exit 1: DW2, DW6 and two contract cases red)
Mutation: the fake secret box instead of AES-GCM for the state -> tests/check_fo3s2_google_adapter.ts fails (60/62: an edited state opened; see question 3)

**Checks and results** (this copy, live AI off, US$0):
* `check_fo3s2_google_adapter.ts` 63/63, `check_fo3s1_calendar_schema.ts` 57/57, exit 0.
* `check_pf23_observability.ts` with its isolated copy (`isolated.sh pf23obs 4487`, started and stopped in one command): 101/101, exit 0.
* `check-port-contracts.mjs`: 0 problems (CalendarPort ×1 real adapter, both runs found). `typecheck.mjs`: PASS (15 known); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413; eslint clean on every changed file.

On the demo: nothing visible yet.

Cost: US$0 (no Google call; the sandbox proof is US$0 when run). Context share: about half of this session.

**Questions for the tech lead.**
1. **Event write scope:** `calendar.events` (sensitive). Google also offers `calendar.events.owned` (read in `@googleapis/calendar` 20.2.0: events.insert/patch/delete accept it), but AG-4-40 rule 2 allows a shared calendar as "Add my bookings to", which a person may not own. Recommendation: `calendar.events` now, as `design/outside-dependencies.md` row 3 names it; revisit if the founder prefers refusing shared booking calendars.
2. **Docs read from Google's own packages:** developers.google.com does not resolve from cloud sessions, so the endpoints, fields and scopes come from `@googleapis/calendar` 20.2.0 and `google-auth-library` 11.3.4 (packed into a scratch folder, read, not installed). Recommendation: the Mac sandbox proof (DW9) confirms them live.
3. **Pre-existing (test box only):** `fakeSecretBox` opens a value with a character appended (its base64 decode is lenient), so with the test box an edited OAuth state opens. The real AES-GCM box refuses it, and this suite uses the real box. Recommendation: a small row to make `fakeSecretBox.open` strict.
4. **Used nonces are per process.** With more than one API process, a state could be taken once per process inside its 10 minutes; Google refuses the code's second use anyway. Recommendation: keep; a database table only if a second process appears (P-562: one process).

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, qa/BUGS.md, origin/main's code (`code_challenge`, `code_verifier`, `platform/oauth`, `google.adapter`: none; PF-19mc not built, so this PR builds the shared helper first, Amendment A) and remote branches; Lead 17's duplicate check (plan-even-108 lane 12): none.

Docs read: @googleapis/calendar@20.2.0 Calendar v3 freeBusy, calendarList, events insert/patch/delete, Schema$Event.transparency, ConferenceSolutionKey, scopes per method (package's build/v3.d.ts and v3.js, read 4 Dec 2026)
Docs read: google-auth-library@11.3.4 OAuth2Client endpoints, getTokenAsync, refreshTokenNoCache, generateCodeVerifierAsync (package's build/src/auth/oauth2client.js, read 4 Dec 2026)

Source: AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-29, AG-16-16. Decisions: P-587, P-576 (5), P-526; none new. STANDARDS §1: no new package (plain fetch and node:crypto), so no gate entry.

Not completing R1.43: FO-3s3 (Microsoft), FO-3s4 (sync into booking), FO-3s5 (My account → Calendar) and the journey follow.
