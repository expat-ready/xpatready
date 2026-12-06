# PF-120 part 3a "Send me a test" (POST /api/system/templates/:key/test-send): breaker round 1

PR #5446 · head 278f4880ceb7182daf849f99c93bb763bb58730e · API-only. Method: temporary attack cases at the end of T8 in
`studio/tests/check_pf120_templates.ts` (the suite's own app, PF-19b's real send path, Postgres 127.0.0.1:54329), two runs,
then the file restored with `git checkout --`; the suite's own cases all passed. Major = REVIEW.md Important, Minor = Nit.
1 Major, 2 Minor, 0 Pre-existing.

## Findings

**M1 Major: a French test is sent when Publish refuses the same draft (broken rule BR-8). Bug class: one rule, two checks.**
Request: the Content publisher saves a French draft on `sales.pf120_check.test` with no English body published, then
`POST …/sales.pf120_check.test/test-send {"channel":"EMAIL","language":"fr"}`.
Actual: 200, `sent:"draft"`, one email. The same draft's `POST …/publish` → 422 NO_ENGLISH_BODY ("publish the English
version first"). Evidence: `BRK A5 fr no en :: [200,200,null,"draft","publish:",422,"NO_ENGLISH_BODY",""]`.
Cause: test-send.ts:77 passes `english = true` to `refusals`, where service.ts:156 works it out. Concept BR-8 says "A draft
that Publish would refuse is refused for a test too, with the same words (one rule)", and T8's header claims it.
Fix: compute `english` as publish does (`language === "en"` or a published English version exists) and add the fail case;
or, if testing French first is wanted, have the Lead write that exception into BR-8 and the T8 header.

**m1 Minor: the "[Test]" subject is cut by UTF-16 unit, leaving half an emoji. Bug class: code-unit truncation.**
Request: draft subject `"😀"×100` (200 units, passes the 200 limit), then `test-send {"channel":"EMAIL","language":"en"}`.
Actual: 200; subject ends in a lone high surrogate `\ud83d` (`BRK A3 emoji200 :: […,200,true,"\ude00😀😀😀😀😀\ud83d"]`);
the mail port and the outbox take it; a real adapter writes U+FFFD or rejects it. test-send.ts:80 `.slice(0, SUBJECT_MAX)`.
Fix: cut by code point (`[...s].slice(0, n).join("")`, as `lineText` does), and drop a trailing high surrogate if units are the limit.

**m2 Minor: the test silently shortens a subject the real send would refuse. Bug class: test differs from the real path.**
Request: draft subject `"{{lead_first_name}}"×10` (190 raw characters, so Publish accepts it), then test-send.
Actual: 200 with a subject cut mid-word ("…e lead_first"; `BRK A3 fields`). The real send refuses a filled subject over
200 (messages.ts:126, "one over 200 characters"), so the test reports fine for wording that fails once filled.
Fix: if the filled subject (before "[Test] ") is over 200, refuse 422 on `subject` with the reason rather than slicing;
keep the slice only for the 7 characters "[Test] " adds.

## What held
* Address smuggling: `to`, `cc`, `address`, `__proto__` and `constructor` (raw JSON), a duplicate `to` key, nested objects,
  arrays, a string body, `null`, `{}`, lower-case channel and upper-case language: each 422 (or Nest's 400) by name, never
  an email to the given address (`outbox address like '%evil%'` = 0). Address is always the staff record's.
* Subject injection: CRLF, LF, U+2028 and tab in the draft subject are saved but the test refuses 422 "The subject must be
  one line." HTML and `Bcc:` lines in the body go as text in ExpatReady's layout (react-email escapes them).
* Limits: a 10,000-character body sends; 10,001 is refused at draft save; a 201-character subject is refused. Keys: 120 and 121 characters, `%2F`, `%00`, upper case, a leading space: 404 NOT_FOUND each, one REFUSED line, no 500.
  A channel the template lacks (WhatsApp on an email-only ExpatReady email): 422 on `channel`.
* Who: deactivated → 401 STAFF_NOT_ACTIVE; sessions ended after sign-in → 401 SESSION_REVOKED; role ended → 403
  MISSING_PERMISSION; each one REFUSED line, nothing sent. The service reads status, session end and keys again in its
  own transaction (test-send.ts:62–66).
* Mail port absent: 503 MAIL_NOT_SET_UP "Nothing was sent.", one REFUSED line with that code, no outbox row. A port that
  throws: 500, one REFUSED line, no ALLOWED line, nothing queued (the transaction rolls back).
* Eight parallel sends: eight 200s, eight outbox rows, eight ALLOWED lines (none lost or merged; each click its own key, as BR-8 says).
* No firm touched: firm outbox rows +0 over all attacks; the only `audit_event` lines are firm-less `platform.bypass` ones;
  each outbox row is PLATFORM_ACCOUNT/TRANSACTIONAL. Audit targets hold only `key`/`template`/`channel`/`language`/`sent`:
  no address and no wording on any ALLOWED or REFUSED line (count 0).

## Question (for the Lead)
A Content publisher can test an ExpatReady-owned email (200, version 4, `BRK A9`) though only a Platform Owner may publish it.
It reaches only their own inbox, so this looks right; confirm it is intended and say so in BR-8.

Breaker: Changes 278f4880ceb7182daf849f99c93bb763bb58730e
