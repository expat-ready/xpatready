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
| B3: one email makes at most one open lead (removed from the check after A542; see QA-810) | **FAIL** | **FAIL** |
| B4: Failed raises a staff alert | **FAIL** (code) | **FAIL** |
| No page error | PASS | PASS |

The check's ninth line, the setup, passed both times. After A542 the booking-based B3 steps were removed; the check (8 lines) gave **4/8 twice** on main 108499a70's code (1 Dec ~12:4x IST), the same B1, B2 and B4 failures.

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

### QA-810 · Bug · Minor: a known person's repeat web-form enquiry is merged into them by itself, with no "Asked again" notice and no alert
- **The founder's A538 (1 Dec 10:2x IST):** "Team rule AG02-D6 stands: a known person's new enquiry creates a NEW lead with the 'Asked again' banner and one alert to the owner. Nothing links automatically; staff click Link. There is no automatic 'Combined in'."
- **The founder's A542 (1 Dec 11:1x IST), relayed by Lead 11:** a booking by a person with an open prospect attaches to it automatically (AG02-D6, AG02-D12: no new lead, shown on the timeline, the prospect moves to Consult); A538's "Asked again" applies to web-form repeat enquiries only.
- **Re-cut to the web form.** `tests/qa/check_qa_a538_web_repeat.ts` on main 108499a70's code (isolated copies, 1 Dec ~12:3x IST): a visitor sends the firm's web form twice by screens with one email; the first lead is given an owner before the second send (stand-in, said). A1 PASS: the repeat makes a new lead. A2 FAIL: the second enquiry's person **is merged by itself** into the first (`merged_into_id` set; the automatic merge at arrival, FO-9b part 2b). A3 FAIL: the new lead then has `possible_match_person_id` **empty** and its page shows **no possible-match notice**. A4 FAIL: the owner has **no alert** for the new lead (`msg_notification` 0; `ports/notifications.ts` has no kind for a repeat enquiry).
- **Expected:** a new OPEN lead on its own person, flagged as a possible match with the notice, one alert to the matched person's owner, nothing merged or linked until staff click Link.
- **Capabilities:** R1.26 (the public enquiry form) and R1.29 (the duplicate rule). Minor, so no row is re-scored.
- **The booking case is out of QA-810 and asked instead:** the booking test (`check_qa_r148_bounce_seen.ts`) had **no prospect**: the first booking made an OPEN lead only. A542 covers a person with an open **prospect**; A538 covers the web form. A booking by a person with an open lead and no prospect is ruled by neither; AG-2-84 rule 8 says such a booking "makes a new lead with the possible-match banner", and main makes the lead, then merges it by itself (FO-9b part 2b). Question for the tech lead: which rule applies there? The booking-based A538 steps (B3a-c) are removed from the R1.48 check until then.
- **Owning lane:** front office (arrival, duplicates).

<details><summary>Earlier text of QA-810 (before A542; kept, rule 8)</summary>

#### QA-810 (earlier) · Bug · Minor: a known person's new booking is merged into them by itself, with no "Asked again" flag and no alert
- **The founder ruled (A538, 1 Dec 10:2x IST, relayed by Lead 11, replacing Lead 11's earlier answers):** "Team rule AG02-D6 stands: a known person's new enquiry creates a NEW lead with the 'Asked again' banner and one alert to the owner. Nothing links automatically; staff click Link. There is no automatic 'Combined in'. Test main against that rule and log any difference as a qa bug."
- Tested on main 108499a70's code (branch head 679f384f5 merged with it; isolated copies `qa48` and `qa48b`, twice, 1 Dec ~12:0x IST, 4/11 both runs; `tests/qa/check_qa_r148_bounce_seen.ts` B3a-B3c, all FAIL): (a) the second booking's person **is merged by itself** into the first (`merged_into_id` set), by the automatic merge at arrival (FO-9b part 2b); (b) after that merge the new lead sits on the first person with `possible_match_person_id` **empty**, and its lead page shows **no possible-match notice**; (c) the first lead's owner has **no alert** for the new lead (`msg_notification`: 0 rows; `ports/notifications.ts` has no kind for a repeat enquiry).
- **Expected (A538, AG02-D6, AG-2-84 rules 7-8):** a new OPEN lead on its own person, flagged as a possible match with the notice (the lead page already has one: `web/src/modules/front-office/sales/lead-page.tsx:151`), one alert to the matched person's owner, nothing merged or linked until staff click Link.
- **Capabilities:** the lead-intake rows R1.37 (booking door) and R1.26 (enquiry form), and R1.29 (merge). Minor, so no row is re-scored (Lead 10's rule).
- **Conflicts to settle (question for the tech lead):** A538's "Nothing links automatically" removes the automatic merge at arrival that the founder's P-574 (2) asked for (FO-9b part 2b, `duplicates/merge/at-arrival.ts`), and R1.29's acceptance ("merge … never automatic when either has a case or money") assumes an automatic merge. Which applies to arrivals? If A538, QA-808's cause no longer arises at arrival, but the Messages box still does not follow any staff merge (QA-808 stays).
- **Owning lane:** front office (arrival, duplicates).
- **History (kept, rule 8):** first logged as an Ambiguity, then a Conflict (AG02-D6 against the tech lead's first rule), then a Bug on the tech lead's second ruling (an automatic merge closing the newer lead "Combined into"); A538 replaced both rulings. The earlier text follows.

<details><summary>Earlier text of QA-810</summary>

#### QA-810 (earlier) · Bug · Minor: after a repeat arrival, the same email has two open leads
- Two bookings with the same email and name leave two OPEN leads on one person: the second booking's new person and lead are merged in by the automatic merge at arrival (see QA-808's cause).
- **The tech lead's ruling (Lead 11, 1 Dec):** "A repeat arrival by the same person (matched by the duplicate rule: email or E.164 phone) adds to their open lead as a new activity with its source. It doesn't create a second lead. A new lead is made only when no open lead exists (the earlier one is won, lost or closed). This is standard CRM practice and keeps one owner per person. Log it as a bug against the capability if main does otherwise."
- **The team's requirement says the opposite at arrival**, in so many words: AG-2-84 rule 7, "A repeat inquiry while the person has an open lead makes a second lead (AG02-D6)." (AG-02 file line 986), and AG-2-68 rule 2, "A repeat inquiry while a lead is open still makes a second lead (AG02-D6)." (line 1768). Also AG-02's glossary, "**Asked again** … A new lead is made with the banner, and the matched person's owner is told once (AG02-D6)" (`domain/requirements-2026-11-02/02-functional-requirements/agent/AG-02-prospect-lead-sales-crm_v2.6_2026-10-28.md`:272; its worked example, line 580: "Client B … fills the web form again with the same email. Lead L-00040 is created at once"). Main follows the requirement (`front-office/sales/arrival.ts`: "A repeat enquiry is a new lead and person, flagged as a possible match"). The requirement's one exception is an open **prospect** (line 564: "He has an open prospect, so the booking makes no new lead"), which main also follows (`arrival-port.ts`).
- **How the requirement gets back to one open lead:** by a person's click. Link onto a person who already has an OPEN lead closes the newer lead as "Combined into <older lead>" (AG-2-68 rule 4, line 1773; BUILD-20, answered 28 Oct), and Combine does the same by hand on two leads showing "Possible duplicate enquiry" (AG-2-97). Main's automatic merge at arrival (FO-9b part 2b; the founder's P-574 (2), itself against AG-2-68 rule 1 "Nothing happens on its own") moves the second lead onto the first person and leaves **both OPEN**: that matches Merge's re-parenting, not Link's rule 4. Whether main shows the duplicate-enquiry chip or offers Combine on the two leads was not checked.
- **First logged as a Conflict (before the Lead's ruling below):** AGENTS.md rule 2 puts a conflict between the team's requirements and a product decision with the founder, never settled silently. Once the founder confirms Lead 11's rule, QA-810 becomes a Bug (Minor) on the lead-intake rows R1.26 ("A visitor's enquiry becomes a lead") and R1.37 (the booking door). Minor, so no row is re-scored (Lead 10's rule: Partial only for a Major or Blocker). R1.28 (consent) is unaffected.
- **Questions put to the tech lead (kept, rule 8):** (1) Lead 11's rule or AG02-D6? (2) Should the automatic merge close the newer lead as "Combined into"?
- **Ruled by the tech lead (Lead 11, 1 Dec), as the Lead's call under P-384 (the founder gives product direction; the Lead owns UX and the pipeline), with no founder step:** "The rule stands, and it is consistent with AG02-D6. Yes: an automatic merge closes the newer lead as 'Combined into <older lead>', with a link back and its activity moved across. Log any difference on main as a qa bug."
- **So QA-810 is now a Bug (Minor):** on main the automatic merge leaves both leads OPEN; expected the newer lead CLOSED "Combined into <older lead>" with a link back and its activity moved across. Capabilities: R1.29 (the merge), and the lead-intake rows R1.26 and R1.37. Minor, so no row is re-scored. qa's reading that AG-2-84 rule 7 makes a second lead first is kept in the record; the Lead ruled the end state (one open lead), which main does not reach.
- **Owning lane:** front office (duplicates merge, arrival).


</details>


</details>

### QA-811 · Gap · Minor: Failed takes about half an hour and raises no alert
- In `platform/messages/send/messages.ts`, a refused send is retried after a growing wait (`SWEEP_AFTER_MS` 2 min, doubled: 2, 4, 8, 16 minutes). The 5th refusal writes FAILED with one FAILED event and a log line.
- No AlertPort raise accompanies FAILED. The only alert in that file is the daily-cap alert. The Messages box words FAILED as "Failed", but only on the person the row is filed under (see QA-808).
- The founder measured about 22 minutes; pg-boss's own retries can make tries 2-4 sooner than the sweep.
- **Expected:** a staff alert when a message ends Failed, and ideally sooner.
- Checked by reading the code, not by waiting the half hour.
- **Owning lane:** messages (PF-19b).

## R1.29 re-scored: Partial (was Works)

**Kept Partial after A542, and why (asked of the tech lead, who asked to revert it):** this re-score does not rest on the booking rule. It rests on QA-808's reader gap: the Messages box lists only the lead's own person (`messages/staff-routes.ts:74`), while the merge design keeps a message on the merged-away person and says "a reader follows merged_into_id to the survivor" (`duplicates/merge/columns.ts:4-6, 36`). That holds for any merge, staff or automatic, and A542 does not touch it. The evidence was an automatic merge (the only one the walk produced); a staff merge was not walked. If the tech lead rules that "merge keeps both histories" does not cover messages, R1.29 returns to Works with that ruling cited.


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
