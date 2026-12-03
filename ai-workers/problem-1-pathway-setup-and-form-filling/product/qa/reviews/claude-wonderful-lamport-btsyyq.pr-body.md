Title: runtime: R1.43 part 0 — the Google OAuth test app's client in the loader and staging's CDK (continues #3659, up to date with main)

**Continues draft #3659** (its branch `claude/gifted-dirac-ighctk` belongs to another session; this session may push only to `claude/wonderful-lamport-btsyyq`), started by Lead 6 on 3 Dec 12:23 IST (founder A589, P-895). Same four commits, plus one merge of `main` (fb3168220): #3659 had a conflict (GitHub: `dirty`), so main was merged under P-270. **When this opens, #3659 can be closed as superseded.**

**Merge of main, what changed:** (1) `deploy/cdk/lib/service-checks.ts`: an import conflict only (this PR's `importedSecretName, templateStage` next to main's new edge imports); both kept. (2) `deploy/cdk/test/edge.test.ts` (PF-8cf, from main) pins every stack's template hash. This PR changes staging's template on purpose, so its two staging hashes (domain mode and F3) are re-stamped. I checked the template diff against main: it adds only the Google pair (the `PLATFORM_GOOGLE_CLIENT_ID` value, `PLATFORM_GOOGLE_CLIENT_SECRET` read **by name** from `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET`, and the grant to read that one secret). Production and both copies hash the same as before.

**What and why.** R1.43, two-way Google calendar sync (map row 43; AG-4-40, -41, -42, -43, -56, -59, AG-16-16, -71; rows FO-3s1, FO-3s2, FO-3s4, FO-3s5; FO-3s3 Microsoft deferred by P-621). The Google OAuth test app opened today (P-821, project `expatready-staging-515804`, Testing mode, Calendar and Gmail APIs on). This PR is **step 1: the whole shape, for the tech lead's approval**, plus **part 0**, which the brief asks for first: the app's settings and staging's CDK learn the Google client.

**Part 0, as built (this PR, 155 lines):**
- **Loader** (`api/src/platform/config/settings.ts`): `PLATFORM_GOOGLE_CLIENT_ID` (plain: Google shows the id on every consent page) and `PLATFORM_GOOGLE_CLIENT_SECRET` (a `Secret`, on PF-23's redaction list, scrubbed from the environment). Both or neither: one without the other stops the start-up and names the missing one, never a value. Optional in every environment, so a server with no Google client still starts, with Google connections off. Shape checks only: the id `<digits>-<lower-case>.apps.googleusercontent.com`, the secret 20-128 of `[A-Za-z0-9_-]` (CDK's JSON placeholder is refused).
- **CDK** (`deploy/cdk/lib/service.ts`): staging's service reads `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET` and gets `PLATFORM_GOOGLE_CLIENT_ID` as a plain value. **Builder's decision (P-628), against the brief's words:** the brief says "add it to `SERVICE_SECRETS`", but that list makes a new secret with a placeholder in **every** stage. Staging's secret already exists (made in the console on 25 Nov), so creating it again would fail the deploy ("already exists"), and production would get a placeholder that stops its start-up. Instead, a per-stage list `STAGE_SECRETS` (staging: this secret; production: none) **imports it by name** (`fromSecretAttributes`, partial ARN, read with the stack's key `xr-staging-data`). Production gets no Google setting until it has its own client.
- **Guards** (`lib/checks.ts`, `lib/service-checks.ts`): the estate's bypass, secret-source and who-reads-which-secret checks accept exactly one new form: this account's and region's ARN of a name in `STAGE_SECRETS`, as `formatArn` writes it (with Secrets Manager's `-??????` only on the IAM grant). Another name, account, region or a wildcard is still refused, and the tests prove it.
- **Runbook** (`deploy/RUNBOOK-secrets.md`): two rows, including how to rotate the hand-made secret.

**The shape: R1.43 in 7 parts, one PR each, all under 800 lines.** Parts 1 to 6 go on this same branch in order, restarted from `main` after each merge (this session may push only to `claude/gifted-dirac-ighctk`; see Q5).

| Part | Row | What a person gets | Touch list | Size | Waits on | Reviewer · breaker |
|---|---|---|---|---|---|---|
| **0** (this PR) | — | nothing visible: the app can hold the Google client | `config/settings.ts`, `deploy/cdk/lib/{service,checks,service-checks}.ts`, `deploy/cdk/test/google-client.test.ts`, `deploy/RUNBOOK-secrets.md`, `tests/check_r143p0_google_client.ts`, `tests/check_pf24_secrets.ts` (2 lines), `platform/MODULE.rows/R1-43.md` | ~160 | — | reviewer + breaker (secrets) |
| **1** | FO-3s1 | nothing visible: the tables and the port | **migration**: new `prisma/schema/front-office-calendar.prisma` (`fo_calendar_connection`, `fo_calendar_event`, as the row says, PF-12 walls, composite firm keys), one back-relation line under FoBooking's slot comment and one each on PlatformStaff/PlatformFirm; `ports/calendar.port.ts` (zod only; provider `GOOGLE`/`MICROSOFT`, so Outlook is a later adapter); `ports/fakes/calendar.fake.ts`; `ports/contracts/calendar-port.contract.ts` (the one contract both the fake and Google pass, P-606); `tests/check_fo3s1_calendar_schema.ts` | ~420 | PF-24 ✓, PF-12 ✓; one migration in flight (the Lead reads it); **#3418** adds its own FoBooking line: the second to merge merges main and re-stamps | reviewer + breaker (schema, secrets) |
| **2** | FO-3s2 (Amendment A) | nothing visible: the one OAuth helper | new `api/src/platform/oauth/` (PKCE S256, `state` signed with HMAC naming firm, staff, provider, nonce and a 10-minute expiry, single use; code exchange, refresh, revoke; tokens only through `SecretBoxPort`; plain `fetch`, **no new package**, so no STANDARDS §1 gate); token field names added to PF-23's redaction; `tests/check_fo3s2_oauth.ts` | ~400 | part 1 | reviewer + breaker (tokens) |
| **3** | FO-3s2 | nothing visible: Google behind the port | new `api/src/front-office/calendar/google.adapter.ts` (calendarList, freeBusy over ticked calendars with every title dropped, events insert/patch/delete on the booking calendar with SEQUENCE kept, revoked → `FAILED`, 5-second timeout → `DEGRADED`); least scopes `calendar.calendarlist.readonly`, `calendar.freebusy`, `calendar.events.owned` (to be confirmed against Google's scope page when added on the Data access page; else `calendar.events`); **recorded Google replies** `tests/fixtures/google-calendar/*.json` and a replay server `tests/runtime/google-replay.ts`; the API's base addresses can be pointed at the replay only when `PLATFORM_ENVIRONMENT=local`; `tests/check_fo3s2_google_adapter.ts` (the row's 9 cases plus the part-1 contract); **one live proof** against the test app, recorded in the PR (US$0) | ~550 | part 2; Q2 (a Google test account) for the recording | reviewer + breaker (outside service, tokens) |
| **4** | FO-3s4 | busy times block slots; bookings appear on the calendar; a broken connection falls back | `booking/slots.ts`, `booking/service.ts` (one busy-source call each), new `front-office/calendar/sync.job.ts`, `health.job.ts`; `tests/check_fo3s4_calendar_sync.ts` (the row's 9 cases on the fake) | ~550 | part 3; **#3418 merged first** (it owns `booking/service.ts` now; baton) | reviewer + breaker (booking door) |
| **5** | FO-3s5 | My account → Calendar: Connect Google, tick calendars, "Add my bookings to", status, Reconnect, Disconnect | new `front-office/calendar/routes.ts` (own connection only, no key, another person's → 404, the Owner included), `web/src/modules/front-office/booking/my-calendar/`, one line in `account-sections.ts`; `tests/check_fo3s5_calendar_browser.ts` (concept J-C1 to J-C4, keyboard, axe, 375/1024/1440); the Microsoft button hidden | ~650 | part 4; concept FO-3sc r2 (approved, calendar section) | reviewer + breaker (new screen, OAuth door) |
| **6** | J-43 | the item, proven | `tests/journeys/j_43.ts`, `qa/built/R1.43.md`, `Completes: R1.43` | ~320 | part 5 | reviewer |

**Journey j_43** (an isolated copy, never :4400; 1440 px; the Google test app's **recorded answers** served by the replay, so `walks.yml` runs it on GitHub with no Google account):
- W1: a host signs in, opens My account → Calendar: "Not connected"; Connect Google.
- W2: the replay's consent step returns a code with the signed state; back on Calendar: "Connected", the two recorded calendars listed, the main one ticked; the host ticks the second one too, and bookings go to the main one.
- W3: on the public booking page, the slot under the recorded busy block (from the second calendar) is not offered; the slot next to it is (AG-4-41).
- W4: a visitor books a free slot; the replay's log shows one events.insert on the main calendar, holding only what runs the meeting (AG04-D12), with no answers, phone or notes (AG-4-42).
- W5: the host reschedules it (events.patch, SEQUENCE one higher), then cancels it (events.delete).
- W6: the replay answers "token revoked"; after the health check, Calendar shows "Needs reconnecting", the demo inbox holds exactly one email, and Home has one item; the public page offers slots from Expat Ready's hours again (AG-4-43, AG-16-16).
- W7: Reconnect; the future booking is written to Google again, and the past one is not.
- W8: Disconnect, confirmed with "Your slots will use your Expat Ready hours": the busy slot is offered again, and the connection row and its tokens are gone.
- DW1: the tokens are stored only as `SecretBoxPort` ciphertext. DW2: no token appears in the copy's log (PF-23's scanner). DW3: staff B calling A's connection gets 404.
- The live run: once by hand with the replay off, against the real test app (the founder's or a test Google account, Q2), recorded with screenshots in parts 3 and 6. CI uses only the recordings.

**"Within minutes"** (the acceptance line): busy is read per host with a 60-second cache, so a new busy event blocks its slot within about a minute. Google push notifications (watch channels) are not in Release 1: they need a public HTTPS callback, and staging has no domain.

**Checks and results** (head after the merge of main; each command and its exit code, run 3 Dec in a cloud copy):
- `cd studio/deploy/cdk && npm test`: exit 0, 185 pass, 0 fail (4 in `google-client.test.ts`: a staging pass, a production pass, two fails; before the hash re-stamp, PF-8cf's "nothing else moves" failed on `xr-staging` only, as expected).
- `tsx studio/tests/check_r143p0_google_client.ts`: exit 0, 14/14 (pass and fail for the pair rule, the two shapes, the placeholder, redaction, the leak check).
- `tsx studio/tests/check_pf24_secrets.ts`: exit 0, 84/84 (its own isolated copy).
- `check_pf24w_environment.ts`: exit 0, 28/28. `check_pf8b_host_suffix.ts`: exit 0, 17/17.
- `graph.mjs --check`: exit 0. `count-any --against origin/main`: 415 → 415. `module-cards.py pr`: PASS.
- `run-suites --changed` selects every suite (settings.ts is read by every server), so I ran only the suites of the touched files, as the skill says; the PR's own check runs the rest when it is ready.

**Before and after:** nothing visible.

**On the demo:** nothing (Google stays off at :4400 until part 5; no Google setting is set on the Mac).

**Cost:** US$0. The Google project has no billing, and no call is made to Google in this part.

**Questions** (each with my recommendation):
1. **Question for the tech lead: approve the shape** (7 parts, the touch lists, j_43 on recorded answers). Recommendation: approve. Part 4 waits for #3418 to merge, and part 1's migration is the only schema change.
2. **Question for the tech lead: who signs in to Google for the one live proof and the recording?** The consent screen's only test user is the founder's address, and a session cannot type the founder's password or two-step code. Recommendation: the founder adds one role-named Google test account (for example "staging calendar tester") as a second test user, a session-only step, about 2 minutes. The session then signs in with it in its own browser (P-824) and records the replies, with the tokens scrubbed before they are committed. The other way: the founder signs in once, while the session drives.
3. **Question for the tech lead: no Google in production for now?** Production has no Google client (verification is P-628's, decided 31 Dec), so this part sets nothing there and calendar connections stay off in production. Recommendation: yes. A production client gets its own row when verification is filed.
4. **Staging's callback address:** staging has no domain (the load balancer's AWS name, self-signed). Google needs an HTTPS redirect URI that it accepts. Recommendation: Release 1's proof runs on localhost (already registered) and the recordings, and staging's URI is added in the console when staging serves the route. That is a session step, outside this item's Done when.
5. **Branch:** this session may push only to `claude/gifted-dirac-ighctk`. Recommendation: the parts go one after another on it, the branch restarted from `main` after each merge, with one open PR at a time. Otherwise, name a branch per part and say so here.
6. **Microsoft/Outlook:** the port's provider enum and the contract test already cover it, so FO-3s3 becomes one adapter file plus its recordings once the Microsoft app exists (P-621). No question; this is for the record.

**Done when:** (part 0) `deploy/cdk` `npm test` and `tests/check_r143p0_google_client.ts` are green on GitHub. (R1.43) Every part is merged, and `walks.yml` journey `j_43` exits 0 on `main` (W1 to W8 and DW1 to DW3 above), ready for qa's gate A.

Duplicate check: searched `BACKLOG*.md` (FO-3s1 to FO-3s5, PF-19mc, PF-24), every open PR (none names R1.43, calendar sync or OAuth; #3418, R1.112 video links, is related: its FoBooking line and `booking/service.ts` are shared, see parts 1 and 4), `main`'s code (no `oauth/`, PKCE, calendar port, or Google setting; `platform/calendar/working-days.ts` is business days, not this), and `qa/BUGS.md` (0 hits); none.

Docs read: none (no new library API; `Secret.fromSecretAttributes` and `formatArn` are aws-cdk-lib APIs this PR already used in #3659, at the version pinned in `deploy/cdk/package.json`).

Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

---
_Generated by [Claude Code](https://claude.ai/code)_

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrHtjHGeoNHE1kbXBa
