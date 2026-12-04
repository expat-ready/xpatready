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
