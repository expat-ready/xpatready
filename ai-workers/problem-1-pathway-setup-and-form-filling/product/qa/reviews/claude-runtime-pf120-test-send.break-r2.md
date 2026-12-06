# PF-120 part 3a "Send me a test" (POST /api/system/templates/:key/test-send): breaker round 2

PR #5446 · head b99ac9f5866a06eeeb0e305f3a4c029441a33fbd · API-only · 6 Dec, 21:20–21:55 IST. Method as round 1: temporary
attack cases after T8 in `studio/tests/check_pf120_templates.ts` (the suite's own app, PF-19b's real send path, Postgres
127.0.0.1:54329, fake mail, US$0), six runs, then the file restored with `git checkout --` (`git status`: no tracked change).
The suite's own cases passed in each run; the one "keys" failure in my runs is my extra catalogue entry (7 listed, not 6).
One run showed French WhatsApp sent with no English published; test-send.ts's file time (21:51:54 IST) shows another
session edited and restored it during that run; five runs on the committed code all refuse it, so it is not counted.
Major = REVIEW.md Important, Minor = Nit. 0 Major, 2 Minor, 0 Pre-existing. Round 1's M1 and m1 are fixed; m2 holds
for most subjects but not all (m1 below).

## Findings

**m1 Minor: the r1 m2 fix counts whole characters, the real send counts UTF-16 units, so an emoji subject still tests fine
and then fails to send. Bug class: test differs from the real path (round 1 m2, not fully fixed).**
Request: draft subject `"😀"×90 + "{{lead_first_name}}"` (199 units raw; Publish accepts), then
`test-send {"channel":"EMAIL","language":"en"}`, then publish it and send it the real way with the same Sample value.
Actual: test 200 (subject 209 units / 119 characters), publish 200 (version 2), real send refused "template
sales.pf120_check.test gives no subject, one over 200 characters, or one with a line break". Evidence:
`BRK nonBMP filled subject :: [199,200,200,209,119,200,2,"template … one over 200 characters …"]`.
Cause: test-send.ts:86 checks `[...filled].length > SUBJECT_MAX`; messages.ts:126 refuses `words.subject.length > 200`
(UTF-16 units). (The mail port, ports/mail.ts:27 with zod 4.6.7, counts characters, which is why the 207-unit
"[Test]" subject goes through it.) Fix: check `filled.length > SUBJECT_MAX` as messages.ts does (one rule, one count),
and add this emoji case to T8; the final cut at :88 can stay by characters.

**m2 Minor (nit): the "[Test] " cut splits a visible character made of several code points. Bug class: code-point, not
grapheme, truncation.** Request: subjects of `"é"×100` and `"a"×190 + "👨‍👩‍👧"` (both pass Publish), then test-send.
Actual: 200; the first ends in a bare `e` (its accent dropped: `…ééééée`), the second ends `👨‍👩` (the family becomes
a couple, a trailing joiner kept). Only within 7 characters of the limit and only in the test's own subject.
Cause: test-send.ts:88 `[...s].slice(0, SUBJECT_MAX)`. Fix: cut with `Intl.Segmenter` (grapheme) or leave as is and note it.

## What held
* English first (round 1 M1 fixed): French WhatsApp with only an English WhatsApp draft → 422 NO_ENGLISH_BODY for both test
  and Publish (`[422,…,422,…]`); after English WhatsApp is published both pass; French email with English email published
  → 200; French from its published version with no draft → 200 `sent: 1`; French empty body → 422 "Write the message."
  (hasEnglish, test-send.ts:107, reads the same rows as service.ts:66 `current`.)
* Subject boundaries: 193, 194 and 200 ASCII → 200, subject exactly 200; 201 → 422 at the draft's rule; 100 emoji (200 units)
  → 200 with no lone surrogate (round 1 m1 fixed, `lone=false` on every case); 96/97 emoji, CJK ×200, Arabic: whole
  characters; two leading spaces + 200 → 422 "With Sample details the subject is 202 characters"; a field filled to
  past 200 → 422 naming the count.
* Address smuggling: `To`, `TO`, `sentTo`, `replyTo`, `staffId`, `email:{to}`, `t​o`, `__proto__`, arrays for
  channel/language/body, `" EMAIL"`, numbers, text/plain and form bodies → 422 naming the field; duplicate JSON key → last
  wins, then the draft's own rule; `?to=` in the query is ignored (sent to the caller). `outbox address like '%evil%'` = 0.
* Who: Support → 403 MISSING_PERMISSION before the key or body is read (unknown key and a bad body alike); no token → 401;
  a firm's token → 403 FIRM_SESSION_REFUSED; the Platform Owner → own address; the Content publisher on the ExpatReady
  email → own address (round 1's question, answered by the Lead).
* Order: unknown key with a bad body → 404 NOT_FOUND (a non-object JSON body is Nest's 400 before the route, as round 1);
  upper-case key and trailing space → 404; nothing saved in en, fr or WhatsApp fr → 409 NOTHING_TO_SEND (before the
  English rule); no channel → 422; WhatsApp on an email-only template → 422 on `channel`; `de`, `EN`, `en-US` → 422.
* Records: over 50 attacks, firm outbox rows +0; every test row PLATFORM_ACCOUNT / no firm / TRANSACTIONAL; one ALLOWED
  line per send (18 = 18 emails), one REFUSED line per refusal (32), with codes; no line holds an address or wording.

Breaker: Approve b99ac9f5866a06eeeb0e305f3a4c029441a33fbd
