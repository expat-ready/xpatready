# qa capability R1.48: sending, delivery state, bounces, the firm's sender name, reopened (1 Dec ~08:3x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head ed969dc37. Isolated copy `qa48` on :4471 (its own database, `PLATFORM_IDENTITY=local`), live AI off, no model call, no real email (the local adapter), US$0.

**Why reopened:** the founder's human sample of 29 Nov on R1.48 read "not aligned" (P-878, P-782 (1)), as relayed by the tech lead. Each point was checked on main's head before recording.

## Verdict: Partial (was Works, 20 Nov)

The data rule holds: after a hard bounce, the next email to that address is stopped. But staff cannot see that it was stopped, because the stopped message is filed under a stray second person who has no lead. Clause 1 ("Each message shows Sent, Delivered, Bounced or Failed") therefore does not hold for that message, and the row cannot stay Works.

## How it was checked

New replayable check: `prototype/studio/tests/qa/check_qa_r148_bounce_seen.ts`. It fails today and passes when the findings are fixed.

The visitor books twice by screens on `/book/sample-firm` with the same name and with `bounce.sample@example.com`, the local adapter's Sample hard-bounce address. The owner then opens every lead page for that email. Run twice headless on fresh copies: **4/9 passed** both times, with the same five FAIL lines.

| Step | Run 1 | Run 2 |
|---|---|---|
| The first confirmation hard-bounces; the address is suppressed once | PASS (BOUNCED, "hard bounce"; one HARD_BOUNCE row) | PASS |
| The second confirmation is stopped | PASS (SUPPRESSED, "SUPPRESSED: HARD_BOUNCE") | PASS |
| B1 data: the stopped message is filed under a person who has a lead | **FAIL** | **FAIL** |
| B1 by screens: a lead page's Messages box shows it as stopped | **FAIL** | **FAIL** |
| B2: the visitor is not told "We have sent the details to …" | **FAIL** | **FAIL** |
| B3: one email makes at most one open lead | **FAIL** | **FAIL** |
| B4: Failed raises a staff alert | **FAIL** (code) | **FAIL** |
| No page error | PASS | PASS |

The check's ninth line, the setup, passed both times.

## Findings

### QA-808 · Bug · Major: a stopped email is invisible to staff
- After the second booking there are **two people** with that email.
  - The first (`179a57c0…` in run 1) has both open leads.
  - The second (`dc6acdc2…`) has **no lead**.
- The stopped message (`msg_outbox` SUPPRESSED, "SUPPRESSED: HARD_BOUNCE") has `subject_kind` FO_PERSON and `subject_id` = the second person.
- The lead page's Messages box ("Every email to this person, from any of their leads") lists only the first person's mail. The run 1 text reads: "Booking · Bounced · The address does not exist or refuses email · Email to b…@example.com · Transactional · from Sample immigration firm". It shows the old bounce only.
- No screen shows that the second confirmation was stopped.
- **Cause (third run, 1 Dec ~10:xx IST, main ed969dc37, database read after the check):** the second person is the booking's new person, **merged into the first by the automatic merge at arrival** (FO-9b part 2b, `front-office/duplicates/merge/at-arrival.ts`): `fo_person.merged_into_id` = the first person. The merge moved that person's lead (both leads now sit on the first person); the SUPPRESSED `msg_outbox` row still names the merged-away person. That part is by design: the merge leaves the email on the merged-away person by design (`front-office/duplicates/merge/columns.ts:36`, `msg_outbox.subject_id` STAYS), and the design says "a reader follows fo_person/fo_company.merged_into_id to the survivor" (columns.ts:4-6); the Messages box does not: it lists only `subjectId: s.id`, the lead's own person (`platform/messages/staff-routes.ts:74`). **The defect is the reader, not the merge.**
- **Expected:** the stopped message is on the person and lead staff work from, and it is shown as stopped, in words.
- **Capabilities whose acceptance it breaks:** R1.48 clause 1 (the message's state shows nowhere), and **R1.29** clause 2 ("merge keeps both histories": after the automatic merge, the merged-away person's email history is not on the kept record). R1.29 is re-scored Partial in this PR.
- **Owning lane:** messages (PF-19b's Messages box: read the people merged into the lead's person, e.g. through `merge/follow.ts`), with front office (duplicates) second.

### QA-809 · UX · Minor: the visitor is told the email was sent when it cannot be
- The confirmation always reads "We have sent the details to bounce.sample@example.com." (`web/src/modules/front-office/booking-public/type-page.tsx:261`, with no condition).
- The email is sent later by a job (`booking/service.ts`), and a refused send is only logged (`refusedIsFinal`, "email for booking … not sent, final").
- **Expected:** words that do not claim a send that will not happen. For example, "We will email the details to …". Or, when the address is known to be suppressed, tell the visitor to check it.
- **Owning lane:** screens (FO-3w booking page) with front office.

### QA-810 · Ambiguity · Minor: the same email makes two open leads
- Two bookings with the same email and name leave two OPEN leads on one person: the second booking's new person and lead are merged in by the automatic merge at arrival (see QA-808's cause).
- This follows main's rules as written: `front-office/sales/arrival.ts` (AG-2-84, AG02-D6) says "A repeat enquiry is a new lead and person, flagged as a possible match … never linked or merged" (FO-9b part 2b now merges a safe one), and `arrival-port.ts` folds a booking into a person only when that person has an open **prospect**.
- **No capability's acceptance is broken as written.** The lead-intake rows are R1.26 ("the same send twice within minutes makes one lead": the enquiry form's repeat key, not a later booking) and R1.37 (the public booking page: no rule on leads). R1.28 is consent, not lead intake, and is unaffected. R1.29 (one person record) holds: the people are merged.
- **Question for the tech lead:** should a repeat arrival by the same person add to their open lead, rather than open a second one? If yes, this becomes a Gap on R1.37's booking door (or a new row).
- **Owning lane:** front office (arrival), if ruled.

### QA-811 · Gap · Minor: Failed takes about half an hour and raises no alert
- In `platform/messages/send/messages.ts`, a refused send is retried after a growing wait (`SWEEP_AFTER_MS` 2 min, doubled: 2, 4, 8, 16 minutes). The 5th refusal writes FAILED with one FAILED event and a log line.
- No AlertPort raise accompanies FAILED. The only alert in that file is the daily-cap alert. The Messages box words FAILED as "Failed", but only on the person the row is filed under (see QA-808).
- The founder measured about 22 minutes; pg-boss's own retries can make tries 2-4 sooner than the sweep.
- **Expected:** a staff alert when a message ends Failed, and ideally sooner.
- Checked by reading the code, not by waiting the half hour.
- **Owning lane:** messages (PF-19b).

## R1.29 re-scored: Partial (was Works)

QA-808 (Major) breaks R1.29's clause 2, "merge keeps both histories, never automatic when either has a case or money": after the automatic merge at arrival, the kept record's Messages box does not show the merged-away person's email (SUPPRESSED): the merge leaves the email on the merged-away person by design (`front-office/duplicates/merge/columns.ts:36`, `msg_outbox.subject_id` STAYS), and the design says "a reader follows fo_person/fo_company.merged_into_id to the survivor" (columns.ts:4-6); the Messages box does not: it lists only `subjectId: s.id`, the lead's own person (`platform/messages/staff-routes.ts:74`). Clause 2 is now **not**; clauses 1 and 3 stay confirmed (not touched by this run). Evidence: the third run's database read above, on main ed969dc37.

## Clauses (qa/clauses.tsv)
- 1 "Each message shows Sent, Delivered, Bounced or Failed from the provider's test events": **not**. The stopped message shows nowhere a person looks (QA-808).
- 2 "a hard bounce stops sends to that address": stays **confirmed**. The second send is SUPPRESSED, and the data rule holds.
- 3 "the from-name is the firm's": stays **confirmed**. "from Sample immigration firm" on the Messages box.

## Not tested
- No headed walk by hand. The check is headless, by screens for the visitor and the lead page.
- The shared demo :4400 was not opened from the cloud.
- The founder's exact data (29 Nov, on the demo) is not on GitHub. These steps reproduce the points as the tech lead relayed them.
- The earlier question about R1.28 was wrong: R1.28 is "Consent recorded per purpose", not lead intake, and it is unaffected (QA-810 above).
