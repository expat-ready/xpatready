**What and why.** FO-3s1 (R1.43 two-way Google or Outlook calendar sync, part 1 of 5): the data and the door for a person's own calendar. Two tables, `fo_calendar_connection` (one per person, the provider's tokens sealed by `SecretBoxPort`) and `fo_calendar_event` (one per booking and host), plus `CalendarPort` and its fake, so FO-3s2 (Google) and FO-3s3 (Microsoft) plug in behind one port and the booking side is tested before any provider is reached. Nothing a person sees changes yet.

First line: **migration** `20261204110000_shared__fo3s1_calendar` (two new tables, three new enums, two functions; additive). The only lines in shared schema files are the back-relations under a new `// back-relation slot: calendar (FO-3s)` line on `PlatformStaff` (platform.prisma) and on FO-1b's `FoBooking` (that model had no slot comment, so this PR adds one, per the row's amendment; the release holder reads that line, P-600 (b)). No route, no shared contract change.

**Plan (as built).**
* `prisma/schema/front-office-calendar.prisma` (new area file): `FoCalendarConnection` (firm, staff, provider `GOOGLE`/`MICROSOFT`, `token_credential`, `granted_scopes` text[], `busy_calendar_ids` text[], `booking_calendar_id`, status `CONNECTED`/`DEGRADED`/`FAILED`, `last_checked_at`, `broken_notified_at`, `connected_at`; unique `(firm_id, staff_id)`) and `FoCalendarEvent` (firm, booking, host staff, connection, `external_event_id`, `sequence`, state `PENDING`/`WRITTEN`/`FAILED`, attempts; unique `(booking_id, host_staff_id)`).
* Migration: Prisma's own diff (no drift: `migrate diff` from the migrated database to the schema is empty), then the rules Prisma cannot say: the token CHECK (only `sb1.v<n>.<iv>.<tag>.<ct>` or `fake1.v<n>.<…>`, ≤ 48,000, the same form as `msg_mailbox.credential`); provider ids and scopes printable ASCII without spaces, 1-1,024; lists never NULL, ≤ 100, no blank or repeated item; WRITTEN needs the provider's id; sequence and attempts ≥ 0. Every link is a composite `(firm_id, …)` key; the event's `(firm_id, connection_id, host_staff_id)` points at the host's OWN connection, so an event can never go to another person's or another firm's calendar. PF-12's wall on both tables (forced policy, the firm gate first). Keys are `Restrict`: a connection with events is not removed silently (the disconnect row decides what happens to them). `rollback.sql` beside it.
* `api/src/platform/secret-box/stores.ts`: one `STORES` line for `fo_calendar_connection.token_credential` (the file's own header says FO-3s1 adds it); PF-8s's registry and CHECK proof now cover it. `tests/check_pf8s_sealed_stores.ts`: two lines that assumed exactly one store now read every registered store (39/39).
* `ports/calendar.port.ts` (zod only): `authUrl(provider, state)`, `exchange(code, state)`, `listCalendars(conn)`, `busy(conn, calendarIds, from, to)` → `{start, end}[]`, `upsertEvent(conn, calendarId, event)` → `{external_event_id, join_url?}`, `deleteEvent(conn, calendarId, id)`, `health(conn)`; `CalendarRefused` (STATE_INVALID, CODE_USED, REVOKED, TIMEOUT, NOT_FOUND, PROVIDER_ERROR) and `healthAfter` (REVOKED → FAILED, TIMEOUT → DEGRADED). The event input has only title, times, zone, SEQUENCE, the "Open in ExpatReady" link, an optional place and the Meet choice: no attendee and no description field (AG-4-42 rules 1-2, AG04-D12).
* `ports/fakes/calendar.fake.ts`: busy blocks set by the test (titles and free events dropped), forced-revoke and no-answer switches, a call log that never holds a token or a code; `exchange` accepts only a state it gave, and each code once.
* `api/src/front-office/MODULE.rows/FO-3s1.md` (card fragment, P-712).

**Review round 1 (c8930adaaf).** Reviewer: Approve (0 Important, 3 Nits; `screens/FO-3s1/review.md`). Breaker: Approve (0 Blocker, 0 Major, 10 Minors; `screens/FO-3s1/break-report.md`). Answered in the next commit, each with a test (55/55):
* N1 (the wall-write test passed for the wrong reason; the delete line tested only the connection): fixed: a person with no connection, matched on row-level security only, plus its pass under firm A; the booking and host deletes tested too.
* N2 (each token up to 8,192 but the sealed JSON must fit SecretBoxPort's 8,192): fixed: access ≤ 4,000, refresh ≤ 3,000; test.
* N3 (requirement ids swapped in comments): fixed (AG-4-41 busy, AG-4-42 events, AG-4-40 §10 and rule 2).
* m2 (one provider id on two bookings): fixed: unique `(connection_id, external_event_id)`; test. m6 (the global unique answered across firms): fixed: unique `(firm_id, booking_id, host_staff_id)`.
* m3 (`tokensFromPlain` repeated the start of the secret in its error): fixed: CalendarRefused with fixed words; test.
* m7 (`busy` read garbage as free): fixed: `BusyQuery` (ids as stored, start before end, ≤ 62 days), the fake checks it; test. FO-3s2's adapter does the same.
* m8 (loose event input): fixed: one-line non-blank title and place, a zone the runtime knows, sequence ≤ 2^31-1, no user or password in the link, http(s) only; tests.
* m9: fixed: a busy block ends after it starts; a grant names each scope once; test.
* Not changed, with reasons: m1 (the host is not tied to the booking's host: AG-4-42 rule 5 writes collective bookings to each host's calendar, and FO-1b has one host column today; the sync row FO-3s4 picks the hosts); m4 (PostgreSQL's server log repeats a refused row: platform-wide, the same for `msg_mailbox`; for the Lead); m5 (`fake1.` admitted in every environment: the same rule as `msg_mailbox.credential`, and PF-8s's production report refuses any fake1 value); m10 (a connection's person can be changed while it has no events: no writer exists; FO-3s5's routes write only the person's own; for that row).

**Review round 2 (7ed8eb2c17, the diff since c8930adaaf only).** Reviewer: Approve (0 Important, 3 Nits; `review.md` "Round 2"): every round-1 answer real and tested, no schema drift. Nits 4 (a NEL, NUL or ESC passed the one-line check), 5 (`HTTPS://user:pw@…` and `+05:00` or lower-case zones passed) and 6 (the delete test matched any key) are fixed on the stacked FO-3s2 branch (`claude/sleepy-darwin-sz536a-fo3s2`, which carries `ports/calendar.port.ts` too), each with a test, so this PR needs no third round. The only commit after 7ed8eb2c17 is records (`review.md` round 2, this body, the comments file).

**Done when** (each a pass and a fail, `tests/check_fo3s1_calendar_schema.ts`, one scratch database, no app, no network):
* DW1: a second connection for the same person is refused by the database (unique `(firm_id, staff_id)`); pass: a second person in the firm connects; also another firm's person refused by the composite key.
* DW2: a token column holding text that is not `SecretBoxPort` ciphertext is refused by the check (plain token JSON, an access token, look-alikes, leading or trailing space, `fake1.v0`, empty, over-long; on insert and on update); pass: the real AES-GCM box's sealed value is stored and opens only for that person and purpose "calendar"; PF-8s's registry holds and its CHECK proof passes on the migrated database.
* DW3: `busy()`'s result type has no title field: the TypeScript compiler is run on two snippets: reading `start`/`end` compiles, reading `title` (and summary, location, attendees, description) does not.
* DW4: firm A's connection is invisible under firm B's `app.firm_id` (as the app's data role `xr_data`); pass: firm A sees its own; no firm reads nothing; writing firm A's row under firm B is refused.
* DW5: a `fo_calendar_event` pointing at another firm's booking is refused by the composite key; also another firm's connection, and another person's connection for this host; pass: the firm's own booking, host and connection.
* DW6: the migration re-stamps cleanly (P-600 (d), rev 16.7): measured right after its own migration; stamp later than every earlier one and unique; rollback in one transaction clears its tables, functions, types and its own `_prisma_migrations` row; it applies again; applied twice it is refused; later migrations apply on top.
* Stop after 3 tries on any test.

Mutation: the token CHECK made `true OR …` -> tests/check_fo3s1_calendar_schema.ts fails (27/31, exit 1: DW2 fail lines and PF-8s's proof red)
Mutation: the unique `(firm_id, staff_id)` index made non-unique -> tests/check_fo3s1_calendar_schema.ts fails (44/46, exit 1: DW1 fail and DW4 pass red)

**Checks and results** (this copy, scratch databases, live AI off, US$0):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s1_calendar_schema.ts`: 55/55, exit 0 (46/46 at round 1).
* `check_pf8s_sealed_stores.ts` 39/39, `check_pf0p_ports.ts` 127/127, `check_pf12_walls.ts` 110/110, `check-migration-additive.sh` 59/59: exit 0.
* `typecheck.mjs` (api and web): PASS, no new type errors (15 known); `graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 413 = 413; `module-cards.py pr`: exit 0.
* `run-suites.sh --changed origin/main..HEAD`: result in the comments file.

On the demo: nothing visible yet (data and port only; the "My account → Calendar" screen is FO-3s4).

Cost: US$0 (no provider reached, no model call). Context share: about a quarter of this session.

**Questions for the tech lead.**
1. **`exchange(code)` takes the state too:** `exchange(code, state)`. The adapter must check the signed state and find the PKCE verifier it kept for it; with `code` alone it cannot refuse a forged state (FO-3s2's first Done-when line). Recommendation: keep the second argument.
2. **`busy` takes the calendar list:** `busy(conn, calendarIds, from, to)` (the row's `busy(conn, from, to)` plus the ticked calendars), so the port stays free of the table. Recommendation: keep.
3. **`lastSyncedAt`** (AG-4-40 §7) is not in the row's column list and not added. Recommendation: leave it out until a row reads it (`last_checked_at` holds the health check).

Duplicate check: searched BACKLOG.md, BACKLOG-requirements*.md, history/BACKLOG-done-*.md, qa/BUGS.md, origin/main's code (`fo_calendar`, `CalendarPort`, `calendar.port`: none) and remote branches (`fo3s*`: only the FO-3st screen-test branches, another row); Lead 17's duplicate check (plan-even-108 lane 12): none.

Docs read: none (no new library API; zod 4 and the TypeScript compiler API `createProgram`/`getPreEmitDiagnostics` as the repository already uses them).

Source: AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-56, AG-16-16, AG16-18, AG04-D12. Decisions: P-570, P-585 (4), P-600; none new.

Not completing R1.43: this PR is FO-3s1 only; FO-3s2 (Google adapter) is stacked on it; FO-3s3 to FO-3s5 follow.
