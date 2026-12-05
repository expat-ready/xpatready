# Review: FO-3s1 (R1.43 two-way calendar sync, part 1: calendar connection tables and `CalendarPort`), round 1

Reviewed commit: `c8930adaaf170a194b6a0257293a16ec8859dc8d` on `claude/sleepy-darwin-sz536a` (merge base `8bfbfcf94d`).
Reviewer: a fresh context that did not build this row. Rules: root `REVIEW.md` (severity, rounds, stop), `rules/review-judgement-rules.md`.
Risky PR (REVIEW.md §5): yes, because it changes the database schema, adds a migration and stores secrets.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked, and how
* **Suite run myself**, on prototype/: `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s1_calendar_schema.ts`: **46 passed, 0 failed**.
  `check_pf8s_sealed_stores.ts` (the sealed-store registry from PF-8s): **39 passed, 0 failed**.
* **The schema matches the migration.** I applied every migration to a scratch database, then ran `prisma migrate diff --from-config-datasource --to-schema prisma/schema`. It printed "No difference detected." I dropped the database afterwards.
* **The migration only adds.** It creates 3 types, 2 tables, 4 indexes, 4 foreign keys, 2 IMMUTABLE functions with `search_path` pinned, 6 CHECKs, and 2 policies and triggers. Nothing existing is altered or dropped. The lines in `platform.prisma` and `front-office-booking.prisma` are back-relations only, so they add no SQL. `rollback.sql` drops exactly what the migration made and its own `_prisma_migrations` row, and the suite runs it in one transaction.
* **The token CHECK refuses unsealed values** (migration.sql:96). It uses the same pattern as `msg_mailbox_credential_check` (20261125060000 migration, line 169) and the same `sb1` form as `secret-box/aes-gcm.ts:8`. The test refuses plain JSON, an access token, look-alikes, values with a space before or after, `fake1.v0`, an empty value and an over-long one, on both insert and update. PF-8s's `sealedCheckFindings` passes on the migrated database. The PR body records a mutation (CHECK set to `true OR …`) that turns the suite red.
* **Composite keys.** Every foreign key starts with `firm_id`. The event's `(firm_id, connection_id, host_staff_id)` key points at `fo_calendar_connection (firm_id, id, staff_id)`, so an event can only be written to its host's own connection. The suite proves this for another firm's booking, another firm's connection and another person's connection.
* **PF-12 walls (the database walls between firms).** Both tables use the forced policy on `platform_session_firm()`, with the `0_pf12_firm_first` trigger, the same pattern as the other walled tables. Lines 175-178 of the test check that firm A cannot see firm B's rows when running as `xr_data`, and that a session with no firm sees nothing. Removing the wall would turn those lines red. `check_pf12_walls.ts`'s guard covers every `fo_` table generically.
* **The port imports only zod** (calendar.port.ts:15). The fake imports only the port.
* **`busy` returns no title.** `BusyBlock` is a `z.strictObject({start, end})`. DW3 runs the TypeScript compiler: reading `b.title`, `summary`, `location`, `attendees` or `description` does not compile. Adding an optional `title` would turn it red.
* **The fake never logs tokens or codes.** The log holds the method, provider, calendar id, booking id, sequence and event id only (calendar.fake.ts:179-225). The test checks that the serialised log contains neither token nor the code.
* **Slot lines (P-600 (b), the shared-schema slot rule).** `FoBooking` had no slot comment, so the PR adds `// back-relation slot: calendar (FO-3s)` and puts the relation directly under it, as the row's amendment asks. `PlatformStaff` gets a new slot line in the house pattern. On `main` no calendar slot existed in `platform.prisma`, and the PR body says so.
* **Migration stamp (P-600 (d), rev 16.7).** The test measures right after its own migration and finds its folder by pattern, not by the newest stamp. `20261204110000` is later than `main`'s newest (`20261204060000_…fo15a…`).

## Done when: a pass and a fail for each line
| Line | Pass | Fail | Holds? |
|---|---|---|---|
| DW1 a second connection for the same person is refused | test:133 | test:132 (names `…firm_id_staff_id_key`) | Yes |
| DW2 a token that is not `SecretBoxPort` ciphertext is refused | test:125, 129, 147 | test:140, 141 (names `…token_check`) | Yes |
| DW3 `busy()`'s type has no title | test:53 | test:55, 59 | Yes |
| DW4 firm A's connection is invisible under firm B | test:175 | test:176-178 | Yes (see Nit 1 for test:179) |
| DW5 an event pointing at another firm's booking is refused | test:162 | test:157 (names `…booking_id_fkey`) | Yes |
| DW6 the migration re-stamps cleanly | test:183-191, 196 | test:192 | Yes |

## Findings
1. **Nit: test proves nothing.** `tests/check_fo3s1_calendar_schema.ts:179` claims that writing a firm A row under firm B "is refused by the wall", but that is not what makes it pass:
   * **Why it passes anyway.** It inserts a connection for `SA2`, who already has one (`CA2`, line 159). The regex `/row-level security|firm/i` also matches the unique-key name `fo_calendar_connection_firm_id_staff_id_key`.
   * **Mutation check.** On a scratch copy I dropped the policy and the trigger on `fo_calendar_connection`. The insert failed with `duplicate key value violates unique constraint "fo_calendar_connection_firm_id_staff_id_key"`, which still matches.
   * **Why this is a Nit, not Important.** The DW4 line itself is proved by lines 176-178, and PF-12's generic guard covers the write wall.
   * **Line 169 has the same problem.** It says "the booking, the host or the connection cannot be removed" but tests only the connection.
   * **Fix.** Insert for a person with no connection and match `/row-level security/` only. Either test the booking and host deletes on line 169 or rename it.
2. **Nit: limit mismatch.** `ports/calendar.port.ts:35-36` lets each token be up to 8,192 characters. `tokensToPlain` (line 125) joins them into one JSON string, and `aesGcmSecretBox.seal` refuses anything over 8,192 characters (`api/src/platform/secret-box/aes-gcm.ts:14,45`). A grant the port accepts can therefore fail to seal. The failure is loud (`SecretRefused`), not silent. **Fix:** cap the tokens so the joined JSON fits in 8,192 characters, or make `tokensToPlain` refuse a result over 8,192 characters. Add a test either way.
3. **Nit: wrong citation.** The rule about times only and no titles is AG-4-41 §10, but `ports/calendar.port.ts:11` and `:64` cite AG-4-42. Writing events is AG-4-42, but `prisma/schema/front-office-calendar.prisma:24` and `:64` cite AG-4-41. The ticked calendars at `:43` are AG-4-40 rule 2, not AG-4-42. Minimal scopes at `:41` are AG-4-40 §10, not AG-16-16. **Fix:** correct the ids.

## Questions: work this PR leaves out (P-582), for the Lead's rows
* **Signature changes.** `exchange(code, state)` and `busy(conn, calendarIds, from, to)` both differ from the row's signatures. Each is reasoned in the PR body (Q1, Q2), and I agree with both.
* **`lastSyncedAt` (AG-4-40 §7) is not added.** PR Q3.
* **Disconnect.** There is no `DISCONNECTED` status (AG-16-16 §6 has it). The `Restrict` keys mean a connection with events cannot be deleted. The disconnect row (AG-4-43 rule 1) must pick either a status or a cascade.
* **Not yet written.**
  * Audit lines for connect, disconnect and broken (AG-4-40 §9, AG-4-43 §9).
  * Firm export (PF-11) and person erasure (PF-21d) do not cover the two new tables. They hold no person columns.

## Screen-review and journey items
* **Not applicable.** This row has no screen, route or page. D1-D20, the BIC-01-BIC-20 scorecard, the PRODUCT.md §3-§4 wording check and the browser passes do not apply.
* **Journey score: N/A (not scored).** The skill scores a person's walk through a screen, and nothing here is visible yet (the screen is FO-3s4). The nearest thing to a journey is in the suite: the fake's connect → busy → write → revoke → stall → restore path, and the data underneath on the scratch database. That held.
* **Not checked by me.** I did not run `check_pf12_walls.ts` (110/110), `check_pf0p_ports.ts`, `check-migration-additive.sh` or `typecheck.mjs`; the PR body reports them green.

Reviewer: Approve c8930adaaf170a194b6a0257293a16ec8859dc8d

---

# Round 2 (diff only, P-277): `c8930adaaf..7ed8eb2c17`

Reviewed commit: `7ed8eb2c17956923b7a35f15ea7c2e9546e6aa4b`. I read only `git diff c8930adaaf170a194b6a0257293a16ec8859dc8d 7ed8eb2c17956923b7a35f15ea7c2e9546e6aa4b` and the "Review round 1" section of `product/qa/reviews/claude-sleepy-darwin-sz536a.pr-body.md`. Still risky (REVIEW.md §5: schema, migration, secrets). The migration is not on `main` yet (`git ls-tree origin/main` finds no `20261204110000_shared__fo3s1_calendar`), so editing it in place is safe.

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s1_calendar_schema.ts`: **55 passed, 0 failed**. Also `check_pf0p_ports.ts` 127/127, `check_pf8s_sealed_stores.ts` 39/39 and `check_pf12_walls.ts` 110/110, all exit 0.
* **No drift.** I applied every migration to a scratch database (under the git-ignored `studio/var/`), then ran `prisma migrate diff --from-config-datasource --to-schema prisma/schema --script`. Output: "This is an empty migration." The new index names match Prisma's defaults for `@@unique([firmId, bookingId, hostStaffId])` and `@@unique([connectionId, externalEventId])`. I dropped the database and the folder afterwards.
* **A probe of the new zod rules**, from a scratchpad script that imports `ports/calendar.port.ts`. The results are in Nits 4 and 5.

## Round-1 findings: is each answer real and tested?
| Finding | Answer | Tested by | Holds? |
|---|---|---|---|
| Nit 1: the wall-write test passed for the wrong reason | Fixed. The insert is now for `SA3`, who has no connection, and matches `/row-level security/i` only. A pass under firm A was added. | test:194-195 | **Yes.** The unique key can no longer satisfy the match. The delete half is weaker; see Nit 6. |
| Nit 2: the token limits did not fit SecretBoxPort's 8,192 | Fixed: access ≤ 4,000, refresh ≤ 3,000. | test:102-103 | **Yes.** At the maximum the JSON is about 7,100 characters. Even 4,000 `"` (escaped to 8,000) came to 8,075 in my probe. |
| Nit 3: requirement ids swapped | Fixed in `calendar.port.ts` and `front-office-calendar.prisma`. | Comments only | **Yes.** |
| Breaker m2 and m6: the unique keys | Fixed: unique `(connection_id, external_event_id)` and `(firm_id, booking_id, host_staff_id)`. The migration and the schema agree (no drift, above). | test:190-191 (fail names the new key, pass with another id), test:181 (renamed key) | **Yes.** NULL `external_event_id` values stay distinct, so several PENDING rows are still allowed. |
| Breaker m3: the error repeated part of the secret | Fixed. `tokensFromPlain` throws `CalendarRefused("PROVIDER_ERROR")` with fixed wording. | test:100-101 | **Yes.** |
| Breaker m7: `busy` read bad input as free | Fixed. `BusyQuery` is parsed by the fake before `gate()`. | test:76-80 | **Yes.** |
| Breaker m8: loose event input | Fixed: one-line text, zone, sequence, userinfo and http(s). | test:81-85 | **Partly.** Each listed case is refused, but two bypasses remain (Nits 4 and 5). |
| Breaker m9: a busy block ending before it starts; a scope named twice | Fixed. | test:96-97 | **Yes.** |
| Breaker m1, m4, m5, m10: not changed | The reasons are given in the PR body. | Not applicable | **Accepted.** Each is reasoned and has a named later row or owner. |

## Findings (round 2, all inside the diff)
4. **Nit: regex lets a control character through (m8 claim only partly true).** `ports/calendar.port.ts:29`. In `OneLine`, the middle `\S` also matches control characters, because JavaScript's `\s` does not cover NUL, ESC or U+0085 (NEL, a line break in some readers).
   * **What the probe showed.** `CalendarEventInput` accepts the title `"a\u0085b"`, and a `location` takes one such character the same way.
   * **Why it is a Nit.** The adapters (FO-3s2 and FO-3s3) send JSON, not header lines. The title is built by our own code.
   * **Fix.** Use `/^(?=[^]*[^\s\p{Cc}])[^\p{Cc}  ]+$/u`, or replace `\S` with `[^\s\p{Cc}  ]`. Add `\u0085` and `\u0000` to the test's `evBad`.
5. **Nit: case-sensitive check bypassed.** `ports/calendar.port.ts:93`. The userinfo check `!/^https?:\/\/[^/?#]*@/` is case-sensitive, but `z.url`'s protocol check is not.
   * **What the probe showed.** `"HTTPS://user:pw@app.example/b/1"` is accepted.
   * **A related gap at line 31.** `Zone` also accepts `"+05:00"` and `"america/toronto"`, which are not IANA names. Intl accepts offsets and is case-insensitive.
   * **Fix.** Use `(u) => { const x = new URL(u); return !x.username && !x.password; }`. For the zone, also require `Intl.DateTimeFormat(...).resolvedOptions().timeZone === z0` or a `^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$|^UTC$` shape.
6. **Nit: test proves less than it claims (the round-1 Nit 1 class again).** `tests/check_fo3s1_calendar_schema.ts:187-188`.
   * **The host delete.** It matches `/…|fkey/`, which any foreign key satisfies. Deleting `SA` is refused by `fo_calendar_connection_firm_id_staff_id_fkey` and by the booking's host key anyway, so the event's `fo_calendar_event_firm_id_host_staff_id_fkey` is never proved.
   * **The booking delete.** `/…|fo_booking/` matches every foreign-key error on that table.
   * **Why it is a Nit.** The event's host is also held through its connection key, so the guarantee stands.
   * **Fix.** Match the exact constraint names, for example by deleting a host whose only reference is the event, or by asserting on the constraint name with `\b…\b`.

No new Important. Nothing outside the diff is raised (REVIEW.md §6).

## Screen-review and journey
Not applicable, as in round 1: there is no screen or route. **Journey score: N/A (not scored).**

Reviewer: Approve 7ed8eb2c17956923b7a35f15ea7c2e9546e6aa4b

# Round 3 (CI fixes, diff only)

**0 Important, 2 Nit, 0 Pre-existing.** This round was allowed by the current Lead for the CI fixes only. Reviewed commit: `84403df522affa2314f5892b9517e7769fb6440a`. I read only the fix commit (`git diff 84403df5^1 84403df5`, four files). I ignored main's own changes that came in through the merge parent. Still risky (REVIEW.md §5: schema, migration, secrets), so the bar is no open Important.

## What I checked and ran
* **Migration restamp (CI "migration slots").** Git sees the folder as a pure rename (`20261204110000_…` to `20261205020000_shared__fo3s1_calendar`). `migration.sql` is 100% similar, so it is byte-identical. In `rollback.sql` only two lines change: the `psql -f` path and the `_prisma_migrations` delete, and both now use the new name. No other code file, schema file or test names the old stamp. The schema file says `<stamp>`, and the FO-3s1 test finds its folder by pattern. `python3 -I product/tools/migration-slots.py check origin/main..84403df5` prints **PASS**: 1 new migration against main's newest `20261204190000`. The old stamp still appears in `break-report.md:4` and in this file's rounds 1 and 2. Those are dated records of what was tested then, so they stay as they are.
* **PF-11 (firm data download) cover (CI `check_pf11_firm_export`).** `api/src/front-office/export/sections.ts:30` adds `["calendar-connections", …, "FoCalendarConnection", undefined, ["token_credential"]]` and `["calendar-events", …, "FoCalendarEvent"]`. These are in the `TableSpec` shape: the 4th element is `undefined`, so rows are ordered by id. The 5th element is a list of database column names, and `token_credential` is the `@map` of `tokenCredential`. The sealed token is kept out twice: `SECRET_FIELD` (`ports/audit.ts:38`, which matches `token|credential`) already drops it in `tableSection` (`platform-sections.ts:43`), and the explicit list drops it again. The events table has no secret column (`external_event_id`, `sequence`, state, attempts), so exporting it whole is correct. The sections sit after video preferences, so the bookings group stays in reading order. The header comment (line 5) names both tables and says the tokens are held back. `FO_LEFT_OUT` is unchanged, and it should be: both tables are firm content, not plumbing.
* **Anything else that should have followed?** No other list of fo_ tables exists. `git grep` for a sibling table (`FoVideoPref`) finds only its own service, its migration and `sections.ts`. The PR body's migration line is updated. PF-12's wall (the firm-scope rule) and the schema did not change in this commit.
* **Local runs, PostgreSQL on 127.0.0.1:54329, branch head `84403df5`.** `npx tsx --tsconfig api/tsconfig.json tests/check_pf11_firm_export.ts`: **71 passed, 0 failed**. This includes "every fo_ table in the schema is a section or named as left out". `npx tsx tests/check_fo3s1_calendar_schema.ts`: **55 passed, 0 failed**. This includes rev 16.7: later migrations apply on top of it. The one `firm_export_file_missing` error line in the PF-11 run is expected output from that test's own missing-file case.

## Findings (round 3, all inside the diff)
7. **Nit: the comment says one thing and the code does another (the documented purpose of the 5th element).** `api/src/front-office/export/sections.ts:30`. The type's comment (`platform-sections.ts:18`) says the 5th element is for columns "held back … though not named like a secret". `token_credential` *is* named like a secret, so `SECRET_FIELD` already holds it back and the entry adds nothing. Keeping it out twice is harmless and arguably safer. **Fix:** either keep the entry and widen the comment at `platform-sections.ts:18` (for example "or named here explicitly as a second guard"), or drop the entry and rely on `SECRET_FIELD`.
8. **Nit: a promise with no test (missing test).** `tests/check_pf11_firm_export.ts`. The download now claims that a connection's sealed token never reaches the zip. Unlike the signer's `code_sha256` and `session_sha256` (test line 269), no assertion checks that `front-office/calendar-connections.csv`'s header lacks `token_credential`. Today only the schema-cover check touches these tables. **Fix:** add a single `ok(...)` that reads the calendar-connections CSV header and asserts `token_credential` is absent and `booking_calendar_id` is present. The header comes from the datamodel, so no row needs to be seeded.

No Important. Neither Nit blocks. Both CI causes are fixed at the root, not just silenced: the restamp follows P-600 (d), and the tables are exported, not added to the left-out list. Nothing outside the diff is raised (REVIEW.md §6).

## Screen-review and journey
Not applicable: there is still no screen or route. **Journey score: N/A (not scored).**

Verdict: Approve 84403df522affa2314f5892b9517e7769fb6440a

# Round 4 (FO-1a function names, diff only)

**0 Important, 1 Nit, 0 Pre-existing.** The current Lead allowed this round for one CI fix only: FO-1a's (sales schema) naming check. Reviewed commit: `7bfe267f8399e26eb1654e04e6df9426f8c7e68d`. I read only `git show 436ebdaff8` (three files). Between `84403df5` and that commit's parent, only records changed (this file and the PR-comments file). The merge of origin/main on top does not touch the migration folder, `ports/calendar.port.ts` or the FO-3s1 test. Still risky (REVIEW.md §5: schema, migration), so the bar is no open Important. On a fix PR: this fixes the **root cause**. The two functions were named for no area, and FO-1a's check stays as narrow as it was.

## What I checked and ran
* **Every reference renamed.** `migration.sql`: both `CREATE FUNCTION`s, the inner call (`public.fo_booking_calendar_id_ok(x)`, still schema-qualified, which it needs because the function pins `search_path = pg_catalog`), and all four CHECKs (`lists_check` twice, `booking_calendar_check`, `event_external_id_check`). `rollback.sql:7` drops `fo_booking_calendar_ids_ok(text[]), fo_booking_calendar_id_ok(text)`, with the right signatures, after the tables that use them. `ports/calendar.port.ts:25`: the comment. A grep of the problem-1 folder for `fo_calendar_ids?_ok` finds only `screens/FO-3s1/break-report.md:40`, a dated record, which stays as it is.
* **Bodies and CHECKs unchanged.** Apart from the names, every changed line is byte-identical: octet range 1-1,024, `^[!-~]+$` under `COLLATE "C"`, one dimension, at most 100 items, no NULL or repeated item, `IS NOT FALSE`. `IMMUTABLE` and `SET search_path = pg_catalog` are kept.
* **Naming convention.** `fo_booking_` is one of the area prefixes FO-1a's check accepts. The calendar rows belong to FO-3s, which is the booking area, and the tables reference `fo_booking`. FO-1a's check was not widened.
* **Other checks that list fo_booking_ functions.** None does. `check_fo1b_booking_schema.ts` lists only tables (`fo_booking`, `fo_booking_token`, …), and its `fo_booking_*` matches are constraint names. `check_fo7mv_move_list.ts:40` lists every public function but compares before against after. Only FO-3s1's own test looks for these functions by name (finding 9).
* **PR body.** It does not name the functions, so nothing there has gone stale.
* **Local runs, PostgreSQL on 127.0.0.1:54329, branch head `7bfe267f`.** `npx tsx --tsconfig api/tsconfig.json tests/check_fo1a_sales_schema.ts`: **124 passed, 0 failed**. This includes "every fo_ function is this area's … no old generic name is left". `npx tsx tests/check_fo3s1_calendar_schema.ts`: **55 passed, 0 failed**. From the repository root, `python3 -I …/product/tools/migration-slots.py check origin/main..7bfe267f…`: **PASS** (1 new migration against main's newest `20261204190000`).

## Findings (round 4, all inside the diff)
9. **Nit: one assertion no longer tests what it says (the rename missed a caller).** `tests/check_fo3s1_calendar_schema.ts:212` counts what is left after the rollback with `pg_proc where proname like 'fo_calendar%'`. That pattern does not match `fo_booking_calendar_*`, so the DW6 line "drops … both functions" now counts 0 functions whatever the rollback does. It is a Nit, not an Important, because the next assertion (line 215: the migration applies again) would still fail on `CREATE FUNCTION … already exists` if the rollback left the functions behind. The promise is still proved, just by a different line. **Fix:** change the pattern to `proname in ('fo_booking_calendar_id_ok', 'fo_booking_calendar_ids_ok')`, or `like 'fo_booking_calendar%'`.

No Important. Nothing outside the diff is raised (REVIEW.md §6).

## Screen-review and journey
Not applicable: there is still no screen or route. **Journey score: N/A (not scored).**

Verdict: Approve 7bfe267f8399e26eb1654e04e6df9426f8c7e68d

# Round 4b (nit 9, diff only)

**0 Important, 0 Nit, 0 Pre-existing.** Reviewed commit: `df10c9eb5e8334d500fca1878a84db92c0dc7b42`. I read only `git diff 7bfe267f..df10c9eb`, which has two files. The first is `tests/check_fo3s1_calendar_schema.ts:212`, one line. The second is this file, where the only change is my own Round 4 section, committed word for word. Nothing else changed. Nothing outside the diff is raised (REVIEW.md §6).

* **Nit 9 is fixed.** The `pg_proc` count is now `proname in ('fo_booking_calendar_id_ok', 'fo_booking_calendar_ids_ok')`. These names match `rollback.sql:7` exactly. The table and type parts of the count did not change.
* **Local run, PostgreSQL on 127.0.0.1:54329.** `npx tsx tests/check_fo3s1_calendar_schema.ts` gave **55 passed, 0 failed**.
* **Mutation.** I deleted `rollback.sql:7` (the `DROP FUNCTION` line) and ran the test again: **53 passed, 2 failed**. The DW6 line "drops both tables, both functions …" goes red with `left: "2"`, so this line now catches the fault by itself. The next DW6 line fails as well. I then restored the file, the working tree is clean, and the test is back to 55/55. This matches the builder's evidence.

## Screen-review and journey
Not applicable: there is no screen or route. **Journey score: N/A (not scored).**

Verdict: Approve df10c9eb5e8334d500fca1878a84db92c0dc7b42
