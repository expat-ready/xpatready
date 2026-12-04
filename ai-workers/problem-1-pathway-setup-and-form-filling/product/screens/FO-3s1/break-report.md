# FO-3s1 break report, round 1 (calendar connection tables + CalendarPort with its fake)

Commit `c8930adaaf170a194b6a0257293a16ec8859dc8d`, branch `claude/sleepy-darwin-sz536a`. The row has no screen and no route, so the
targets were the migration `prisma/migrations/20261204110000_shared__fo3s1_calendar/` (tables `fo_calendar_connection`,
`fo_calendar_event`), `ports/calendar.port.ts` and `ports/fakes/calendar.fake.ts`.
Method: my own scratch database `xr_studio_fo3s1_break_1` on :54329, with all 211 migrations applied in name order with psql.
I set up two firms, four staff, a type and a booking per firm, and three connections (fake1 values). Every attack ran in a
transaction that was rolled back. The database was dropped at the end. The port and fake attacks used a throw-away tsx
script under `ports/`, deleted after the run. No code was edited. Cost US$0. Severity: Blocker / Major / Minor.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| 1 | Minor | Inserted `fo_calendar_event (A, booking BA, host_staff_id = SA2, connection CA2)`. The booking's `staff_id` is SA1; SA2 is a colleague with their own connection | Only a host of the booking gets the event (AG-4-42 rules 3 and 5: each host's calendar) | Accepted. The (firm, connection, host) key ties the connection to `host_staff_id`, but nothing ties `host_staff_id` to the booking's host. The booker's name and time can go to a non-host's personal calendar. The header's "never written to another person's calendar" holds only against `host_staff_id`. The app must enforce this (there is no collective-host table yet) | migration.sql:86-92, 2-10 |
| 2 | Minor | Two events on the same connection, for two bookings, both `WRITTEN` with `external_event_id = 'dup1'` | Refused: one provider event backs one booking | Accepted. There is no unique (connection_id, external_event_id), so patching or deleting one booking's event moves or deletes the other's | migration.sql:65-69 |
| 3 | Minor | Ran `tokensFromPlain("ya29.SECRET-ACCESS-TOKEN-0123456789")`, i.e. opened plaintext that is not JSON | The error names no token text (port header: "a port value is never logged") | `SyntaxError: Unexpected token 'y', "ya29.SECRE"... is not valid JSON`. Node's JSON.parse echoes the first 10 characters of the opened secret, and a caller that logs it leaks a token prefix. Well-formed JSON with a bad shape leaks nothing (zod issues carry no input) | calendar.port.ts:156 |
| 4 | Minor | Inserted a value the token CHECK refuses: `E'fake1.v1.AAAA\nya29.plain'` | Refused without echoing the value | Refused, but Postgres's DETAIL `Failing row contains (… fake1.v1.AAAA ya29.plain …)` carries the whole plain value. The app's `observability/redact.ts:56-61` scrubs this from app logs. The Postgres server log and any caller that reads `meta`/DETAIL before redaction still see it. This affects the whole platform, not just this row | migration.sql:111 |
| 5 | Minor | Stored `'fake1.v1.ya29-a0AfH6SMBsampleaccesstoken'` (a base64url-safe plain token behind a fake1 prefix) | Refused in production | Accepted. The CHECK admits `fake1.v<n>.` in every environment, and only PF-8s's report flags it afterwards. Real Google/Microsoft tokens contain `.` or `/`, so an accidental plain write is still refused. Only a deliberate prefixed value gets through. This is the same rule as `msg_mailbox.credential` | migration.sql:111 |
| 6 | Minor | Under role `xr_data` with `app.firm_id` = firm B, inserted an event `(B, booking BA of firm A, host SA1 of firm A, connection CB)` | Answered only with "not found" | `duplicate key … fo_calendar_event_booking_id_host_staff_id_key`. The same insert with a host that has no event gives the FK error. The global unique is checked before the composite FK, so firm B can tell whether firm A's booking/host pair has an event. Exploiting it needs firm A's uuids. The spec's unique is literally (booking_id, host_staff_id) | migration.sql:68 |
| 7 | Minor | `fakeCalendar().busy(conn, ["primary"], "garbage", "garbage")`, then a reversed range, then `["a b"]` as calendar ids | A bad range or id is refused | All three return `[]`, which reads as "free" (fail-open). The port defines no zod input for `busy` (ids, from, to), so the fake and future adapters are free to answer "free" for a caller bug | calendar.port.ts:134; calendar.fake.ts:84-89 |
| 8 | Minor | CalendarEventInput accepted `open_url: "http://…"`, `"https://user:pass@evil.example/"` and `"HTTPS://…"`; `title: "   "`; a title holding `"\nPhone +1 555 0100\nNotes: …"`; `time_zone: "Not/AZone"`; `sequence: 2**40` (the DB column is INTEGER); `location: "javascript:alert(1)"` or with newlines; a 10-year event | A staff-only https link; a non-blank one-line title; an IANA zone; a sequence that fits int4 | All accepted. Extra fields (`attendees`, `description`) are refused (strictObject), which holds. D12 content is left to the caller | calendar.port.ts:76-97 |
| 9 | Minor | `BusyBlock` with end before start; `fake.setBusy` with a reversed block; `CalendarGrant.granted_scopes = ["s","s"]` | Refused; the port and the DB agree on lists | All accepted. A grant with repeated scopes passes the port, but the DB's lists CHECK refuses it after the one-time code is spent, so the person must start again | calendar.port.ts:65, 51; migration.sql:104-107 |
| 10 | Minor | `update fo_calendar_connection set staff_id = <colleague> where id = CA1` (no events on it) | Refused: the sealed value is bound to the original person | Accepted. The row now holds a value sealed for someone else (open fails later with an error rather than a leak). The FK from the event blocks the move only once an event exists | migration.sql:76 |

## What held

- **Token CHECK refuses:** plain JSON tokens, `SB1` in upper case, wrong iv/tag lengths, `fake1.v0`, a leading or trailing space, a trailing `\n`, `\n` plus plain text, fullwidth `Ａ`, Kelvin `K` (U+212A), dotless `ı`, and over 48,000 characters. Exactly 48,000 is admitted. Updates to plain text are refused too.
- **One connection per person:**
  - a second connection with an upper-case or braced uuid (uuid type normalises it) or another provider is refused;
  - 6 concurrent inserts for the same person leave 1 row;
  - moving a connection to another firm's staff is refused.
- **Cross-firm links:** an event with firm B and booking A, or firm A and host B, is refused by the composite FKs.
- **Lists:** NULL, a NULL item, a tab, 1,025 characters, non-ASCII and 101 items are refused. Exactly 100 items, `{}` and `{Primary,primary}` (case-sensitive ids) are admitted.
- **Event rules:** `WRITTEN` with no id or with `''` is refused, and so are a unicode id and `attempts` = 1001.
- **PF-12 wall, as `xr_data` (and `xr_app`) under firm B:**
  - firm A's rows: 0 seen, and updates and deletes reach 0 rows;
  - inserting, or moving a row into firm A, is refused by `platform_firm_first`;
  - a garbage `app.firm_id` errors out instead of opening up;
  - TRUNCATE, ALTER (NO FORCE RLS, DROP CONSTRAINT) and replacing `fo_calendar_id_ok` are all refused;
  - ON CONFLICT on its own row works.
- **Rollback:** run with `-1` on populated tables, it leaves no table, function, type, policy or trigger behind, and it clears its `_prisma_migrations` row. After re-apply the catalog is identical by name; only constraint-trigger OIDs differ.
- **Port and fake:**
  - extra event fields and an http or `javascript:` `join_url` are refused;
  - a `join_url` with an extra field and a `BusyBlock` with a `title` are refused;
  - `booking_id` must be a uuid and is lower-cased;
  - CalendarTokens is strict (an `id_token` is refused);
  - the fake's busy output is `{start,end}` only;
  - the call log never holds a token, a code or a state;
  - a code consumed on a REVOKED exchange cannot be replayed (CODE_USED);
  - zod errors from `tokensToPlain` and `tokensFromPlain` (with a bad shape) carry no token text.
- **Not a finding:** the fake's log includes `deleteEvent`'s `externalEventId`, which is a provider id, not a secret.

## Verdict

No Blocker or Major findings. Findings 1, 2 and 7 should be closed by FO-3s2 (the adapter and the sync worker) at the latest. Finding 3 is a one-line fix in this PR (wrap JSON.parse and throw a fixed message).
