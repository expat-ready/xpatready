# MINOR-BATCH-S3 — break report

Commit `5c04b3e0c806f2c11e0faddfb9802881d401063f` (branch `claude/fervent-pasteur-nzd8db`, base origin/main 9675287ce). Isolated copy `br3` on :4445, configured checkpoint, live AI off, US$0, no priced button. Scope: the seven changes in the PR body (QA-347, QA-354, QA-356, QA-370, QA-371, QA-372, QA-410). Paths below are under `prototype/studio/`.

**Caveat on the run.** Someone else changed this working tree while I worked. Uncommitted edits to `api/src/case-stages.ts`, `web/src/runtime/stages.tsx` and the check (marked "Review I-1/I-2/I-3"), plus a web rebuild at 18:50 UTC. My copy's API kept running the commit's code. Browser results taken before 18:50 test the commit. These are the author's check, Probe 1 (stage dialog, 18:44) and Probe 3 (channels, 18:48). Browser results after 18:50 were thrown out (see "Not verified"). Every finding below was reproduced on the commit.

The author's check `tests/check_minor_batch_s3.ts 4445 xr_studio_br3` passed 15/15.

## Findings

**F1, Major: QA-372 (Start next stage's form count) is not fixed. The count still differs from the new stage's form list, and the check hides it.**
- Steps: open a Study permit (outside Canada) case on the study-then-work route. Prepare. Start next stage, then Prepare again.
- Expected: the dialog and the toast's "N forms added" equal the forms the new stage lists at once.
- Actual:
  - The preview says `forms: ["IMM 5710"]`, and the toast reads "1 form added (4 more if the answers call for them)".
  - Prepare on the new stage lists **IMM 5710 and IMM 5476**, so 2 forms. Seen both in the author's own run and in Probe 1.
  - IMM 5476 shows in the dialog under "may apply", but the stage lists it as soon as it starts.
- Cause: the preview drops the ending application's answers (`api/src/case-stages.ts:193`). The answers the firm record gives every application (the representative of record) are lost with them. So IMM 5476's condition reads as unknown in the preview, and `:205` counts only `applies === true`.
- The check's assertion (`tests/check_minor_batch_s3.ts:108`) passes when a listed form is anywhere in `may_apply`. So it passes on a count that is wrong.
- The click cannot be undone, and its toast states the wrong number. QA-372 should stay open.

**F2, Major: QA-371's fallback is fed into the Start dialog and saved under the wrong person. The record now says the case officer entered a value the client gave.**
- Steps: on a first-stage case, answer the principal's UCI ("11112222", then corrected to "33334444"). Open Start next stage.
- Actual, in the dialog:
  - The UCI box is **pre-filled with 33334444**.
  - The dialog's own note says "Kept on the ending stage's record (pre-filled only from it)" (`web/src/runtime/stages.tsx:200`). That is now false: the value came from the client's answer.
- Actual, after pressing Start:
  - The ended stage stores `person.uci = 33334444, by: "entered by the case officer"`.
  - Its panel reads "33334444 entered by the case officer".
  - The client answers are unchanged (`writeSameEveryStage` skips an equal value). The ended stage's record still has the wrong "who".
- Cause: `views()` puts the client's answer into the CURRENT stage's `key_details` (`api/src/case-stages.ts:137`). The preview passes those through as the dialog's pre-fill source (`:179`), and the dialog sends every pre-filled value (`stages.tsx:156`).
- Before this commit the box was empty and nothing was stored.

**F3, Minor: QA-370's typed deadline accepts dates the start then refuses.**
- Steps: in the Start dialog, type each of these into "Study permit valid until": 1900-01-01, 0001-01-01, 2101-06-01.
- Actual: the Deadline line reads "Apply for the work permit by 1 Jan 1900 / 1 Jan 1 / 1 Jun 2101, from the date typed below". Pressing Start then refuses: "give a date between 1950 and 2100".
- Also, as a pure function `typedDeadline("2027-02-30")` returns 2027-03-02, while the server's `isDate` refuses that date. A date box cannot produce it, but an API client can.
- Cause: `web/src/runtime/stages.tsx:25` does not apply the server's `inRange` / `isDate` round-trip.
- Expected: the line shows no date (or the start's refusal words) for a date the start will refuse.

**F4, Minor: the typed deadline line drops "Missed", the weekday and the weekend/closed mark.**
- Steps: type 2026-01-15 (in the past).
- Actual: the dialog reads "Apply for the work permit by 15 Jan 2026, from the date typed below · Sample". After Start, the stage shows "Thu 15 Jan 2026" with `missed: true`.
- So the dialog shows no warning for a deadline that is already past. Cause: `stages.tsx:195` uses its own `<p>`, not `<Deadline>`.

**F5, Minor: in Add a form, boxes the copy leaves to be done by hand are neither counted nor listed.**
- Example: IMM 0008 for the principal reads "62 of 249 form fields fill … a form field with no confirmed fact on this case stays blank and is listed".
  - 41 boxes are `by_hand`. They are left out of the "fills" count and of the "Not on file (127)" list, so they appear nowhere.
  - IMM 1295: 25 such boxes.
- The new `by_hand` count also differs from the copy's own `by_hand` count: 41 against 39 (IMM 0008) and 25 against 6 (IMM 1295). The API returns that field but nothing shows it.
- Code: `api/src/form-additions.ts:198`, `web/src/runtime/add-form.tsx:135`.

**F6, Minor (from reading the code): "Added by the case officer on <day>" uses the browser's time zone, while the server's tag words use UTC.**
- `item-channels.tsx:33` (`dayOnly`, no time zone) differs from `engine/runtime/added-forms.ts:24` (`dayWords`, UTC).
- A form added at 20:00–23:59 in Toronto would read one day earlier here than in "already added … on <day>".
- Not shown live: the addition table refuses any change to `added_at` after insert.

## What held
- Forms now against "may apply": the preview's forms and "may apply" lists never overlap. The dialog line, the API `words` and `counts.forms` agree with one another (they disagree only with Prepare, see F1).
- Typed deadline arithmetic: client and server give the same day in 56 cases. Cases covered: add_days −400, −90, −1, 0, 1, 30 and 365, against month ends, 29 Feb, both DST change days, year end and 1950/2099.
- Clearing the date goes back to "Can't set … is missing". The 1900 refusal shows inline and leaves the stage unchanged.
- The current-stage UCI (QA-371): only the principal's current answer, never a superseded one (33334444, not 11112222). Ended and not-started stages do not use it. After the start, the new CURRENT stage shows "the client's answer now".
- Add-a-form coverage (QA-354): `fills` equals the copy's `written` in 12 of 12 tries (IMM 0008, IMM 1295, IMM 5707 × principal, spouse, two children). A form already added answers `already_added`.
- Roles: the preview gives 403 to both client users, the configuration author, the reviewer and the approver. `addable-forms/:form` gives 403 to the client and 404 to the author and reviewer. No new field leaks.
- "How each form is filed" (QA-356) at 1024 px: "Added by the case officer on 13 Dec 2026, as Paper (chosen when it was added)". After a change: "Changed from Paper (chosen when it was added) by …". "Combination's default" never appears.
- QA-410: every placement in every release has a question or a meaning, so no key shows. QA-347: the words match the PR; "sent_back" reads "sent back".

Not verified in round 1 (shared web rebuild mid-run): keyboard entry, 1024 px and 200 %. These were re-run in round 2. "A stored value, then a different typed one" cannot be reached: a CURRENT stage refuses key details.

Breaker (round 1): Changes 5c04b3e0c806f2c11e0faddfb9802881d401063f

## Round 2 — head 077946cfc486a2e3fc1c8533e71f6d6bd4b6833d
Fresh `br3` on :4445, web bundle rebuilt from the head; working tree clean at the head. The author's check passed 22/22.

Round 1 re-checked on the head:
- F1 fixed: "2 forms: IMM 5476, IMM 5710; 3 more …", and the new stage lists the same 2.
- F2 fixed: the UCI box opens empty while the panel shows the client's answer.
- F3 and F4 fixed: `deadline_typed` shows the weekday, "(weekend)" and Missed (1950-01-01 → "Sun 1 Jan 1950 (weekend)", missed). 2027-02-30, a full-width digit, a trailing NUL and a datetime all return "write a date as YYYY-MM-DD". 2100-12-31 is accepted; out-of-range dates are refused.
- F5 fixed: by_hand 22 = 22. F6: `dayOnly` now uses UTC.

**R2-1, Minor: `GET …/stages/next` checks the query before it checks who is asking.**
- Steps: send `?foo=1` or a 41-character `valid_until` as the client (both users), the configuration author, the reviewer, another firm's user (user-S), and on an unknown case id.
- Expected: the same 403/404 those callers get with no query.
- Actual: 400 for every one of them, with zod's raw words ("Too big: expected string to have <=40 characters").
- The 400 is the same for an unknown case id, so it does not reveal whether a case exists.
- Cause: `parse(PreviewQuery …)` runs before `reach` (`api/src/case-stages.ts` `preview`).

**R2-2, Minor: an unknown query key is reported against the wrong field.** `?foo=1`, `?valid_until[]=…` and `?__proto__=x` return `field: "body"` ("Unrecognized key"). The problem is in the query, not the body. The dialog never sends such a request, so this shows only through the API.

Held in round 2:
- Repeated `valid_until` → 400 "expected string, received array". Extra keys and 41+ or 5,000-character values → 400 in about 3 ms, with no compute. Spaces around a date are trimmed, as the start trims them. An empty value → `deadline_typed: null`.
- With a good date, a typed preview takes 98–141 ms (10 calls).
- A case with no deadline rule (Visitor visa) and the last stage (work, after the start) both ignore `valid_until` and return `deadline_typed: null`.
- Firm-record carry-over: only the representative's firm-record answers move to the next application, and they are worked out live. A case cannot be opened without a representative ("Choose the representative of record"), so the "no representative" path cannot be reached. Toast "2 forms added (3 more …)" = the new stage's list (IMM 5476, IMM 5710).
- Keyboard only, at 1024 px and 512 px (200 %): Start and the date box are reachable by Tab.
  - Typing 05302027 sends 4 previews (one per year digit) and ends on "Sun 30 May 2027 (weekend)", with no sideways scroll.
  - While a typed preview loads, the line briefly shows "Can't set … is missing" (cosmetic).

Breaker: Approve 077946cfc486a2e3fc1c8533e71f6d6bd4b6833d
