# Founder questions from the bug list, 14 Dec 2026

(Carried 16 Dec by Lead 2 from https://github.com/expat-ready/xpatready/pull/6986: decision IDs renumbered +4, P-1019..P-1029 became P-1023..P-1033.)

Records pass on `qa/BUGS.md` (desk 5's bug plan, agreed by Lead 7). Prepared by the Answers Lead, for the founder through desk 5. Each line has one recommendation. Answer "yes" to take it, or give your own. Rows stay open until you answer. Legal points are **Unconfirmed: no counsel**. An immigration fact is never settled by a choice: it comes from an official source, cited (P-170, P-797).

**Answered, 06:2x IST, 14 Dec (desk 5's selectable questions):**
* All recommendations taken: "Yes to all 11", "Yes, all six", QA-881 "Firm's local day", QA-241 "Keep, add later row".
* QA-168 and QA-324 go to a lane, to be settled from IRCC sources.
* Recorded as P-1028 to P-1032. The rows that carry them out are QA140-RELEASE-NUMBER, QA274-CONDITIONAL-COUNT, QA115-LMIA-SAMPLE, QA332-NO-MINOR-PROVIDER, QA612-EXPIRED-CHECK, QA696-CLASS-PER-TEMPLATE, QA881-FIRM-DAY-MONEY, IRCC-FACTS-168-324, RECORDS-REWORD-1214 and X-Bulk-accept.
* QA-265 and QA-241 are closed as decided.

**At a glance:**
* 21 questions: 14 Ambiguities, 6 Conflicts and 1 decision (QA-241).
* 11 of them only reword a record to what was already built and accepted: QA-451, 592, 480, 500, 513, 755, 1083, 1084, 1145, 140 and 381. One "yes to all records rewordings" covers them.

## Ambiguities (14)

| # | Question in plain words | Recommendation | Why |
|---|---|---|---|
| QA-755 | Someone without the right permission sends a staff invite with a stray field. Should they be told "not allowed" (403) before "bad field" (422)? | **Yes, keep 403 first.** Reword the PF-4s line to it. | Checking permission before reading the body tells an outsider nothing about the form. It's the safer order, and it's what's built. |
| QA-451 | A route clash stops the app at load with a message, not at build time. Which does the rule say? | **Reword PF-1's row to the built behaviour** (stops at load, red in CI). | The tech lead accepted it on PF-1's PR. Only the row's words lag. |
| QA-592 | Deadlines: the row says a deadline counts calendar or working days, but the build never moves the government date. | **Reword CS-DL1's row to the ruling** (the government date is fixed; only reminders count back over open days). | The ruling (AG-7-94) is right. Only the row's words lag. |
| QA-480 | The rule "no starter role gets a money key" vs SA-06, which gives Case Officers invoice drafts. | **Reword PF-6b and R1.6** to "no duty bundle implies a money key; starter roles follow SA-06 MS-D21(10)". | That's what's built and tested, and it's the product owner's 25 Oct choice: drafts only, issuing stays with billing. |
| QA-500 | The firm-wall bypass is "used only by platform jobs", but sign-in, invitation and other doors use it too. | **Reword R1.4** to "named uses: platform jobs and listed doors". | Each door is named and on its listed routes. PF-12b moves seven of them off. |
| QA-513 | A route with no permission key: the line says it answers 403, but the app refuses to start at all. | **Reword the line to the start-up refusal.** Keep the run-time sweep as a qa check. | The refusal is stricter, so nothing unsafe can ship. |
| QA-274 | A person whose only questions are conditional reads "No questions yet". Should conditional questions count? | **Yes, count them separately:** "No questions yet · N more may be asked once an answer decides". | It's honest without overcounting. A small forms change. |
| QA-265 | An officer's unconfirmed Yes over a client's kept name: should the name need a confirmed Yes? | **No change.** Filing already stays blocked until it's confirmed, so a wrong form can't be filed. | Safe as built. The immigration meaning stays "Unconfirmed: expert". |
| QA-168 | Does a child travelling with **both** parents need custody documents? | **Not a founder call:** a lane settles it from IRCC's IMM 5484 page with page, quote and date (P-797), and the line follows the source. | It's an immigration fact, so it comes from the official source. |
| QA-115 | The "With an LMIA" sample mixes LMIA-required and LMIA-exempt lines and says LMIA documents aren't configured. | **Make the sample show one clear LMIA-required case**: drop the exempt lines and the "not configured" header. | A demo sample should show one story. It's Sample data. |
| QA-332 | When nobody else can provide a document, should a 17-year-old be named as provider? | **No: the principal applicant provides.** Never name anyone under 18 (this answers the F18 concept's question 3). | It matches the dialog's own rule, "Nobody under 18 provides a document". |
| QA-324 | The same filing calls where it goes "the IRCC account" in one place and "APR Portal" in another. | **Not a founder call:** a lane takes the name from IRCC's official page for that program, cited, and uses it everywhere. | It's an official fact (P-797). |
| QA-612 | An identity check whose document has since expired still counts for good. | **Yes, stop counting it once the document expires**, and show "Expired" on the panel. | It's the plain reading of P-735 (an expired document is refused as the basis). Unconfirmed: no counsel. |
| QA-696 | (1) Can a caller send promotional text as a "service" message and skip consent? (2) Should a staff-recorded withdrawal stop the whole email address? | **(1) Fix the message class per template**, so a caller can't choose it. **(2) Keep withdrawal per person**; only one-click unsubscribe stops the address. | (1) closes a consent gap. (2) is how it's built. Unconfirmed: no counsel (CASL). |

## Conflicts (6)

| # | Question in plain words | Recommendation | Why |
|---|---|---|---|
| QA-140 | One release, two numbers: the studio says "Release 2", the case says "release 1". | **Show the pack's release number everywhere** ("Release 2"). | One thing gets one name. The case's internal counter stays internal. |
| QA-381 | Two of your decisions disagree on whether AI may read a birth certificate (P-133 says yes, P-134 says AI never reads identity documents). | **P-134 stands:** a person reads birth certificates. Amend P-133's page. | P-134 is later and stricter, and it's what's built. |
| QA-881 | The same date means two different days on two Money screens (the firm's day vs UTC). | **The firm's day everywhere in Money** (Lead 7's rule). Exports and statements follow, in a runtime row. | One date, one day. It's also why j_111 is unstable at night. |
| QA-1083 | Demo scene 11's script says "the audit chain verified", but Verify says only that the demo chain restarts at each reset. | **Reword the script to what Verify says.** | The words must match the screen. Words only. |
| QA-1084 | Demo scene 7 says "answer one group", but the golden copy's questionnaire is already complete. | **Reword the script:** "open a finished group and show 'Why we ask'". | No data change, and it films honestly. |
| QA-1145 | C6.10's Done when still uses the old rule (fills only after confirmation). P-242 made declared answers fill at once. | **Reword C6.10 to P-242** (fills now, marked "answered by the principal", confirmed before filing). | P-242 is your later decision, and it's what's built. |

## One decision row

| # | Question | Recommendation | Why |
|---|---|---|---|
| QA-241 | Setting up one combination (Visitor visa) takes **376 one-at-a-time decisions** (191 accepts and 185 approvals) before the first Submit. Keep one at a time (P-296 (1))? | **Keep one at a time for Release 1. Close QA-241 as "decided"**, and add a later row for a reviewed bulk-accept. | Your rule protects quality. The number is now known, and a bulk path can come later with its own checks. |

## Routed, not questions (for your information)

* **QA-185:** already in row MINOR-BATCH-S5 (each count names its unit).
* **QA-1081 (Major):** row QA1081-FAMILY-READY. The script part already passes. Answer only if you want the family case ready before a re-shoot.
* **Closed with evidence (provisional until qa confirms):** QA-104, 106, 109, 210, 861, 862, 876, 917 and 181. Each row names its PR and the passing run.
* **Duplicates:** QA-1122 of QA-1111, and QA-1123 of QA-1110.
* **Routed to rows:** QA-804 (X-Contacts-view), QA-796 (X-Retainer-preview-screen), QA-614 (X-Skeleton-paths), QA-607 (X-Item-proof-completes), and QA-325, 326, 327 (QA-REREAD-LEFTOVERS).
* **QA-645:** left to https://github.com/expat-ready/xpatready/pull/6898 (close-by-evidence sweep A), which already closes it.
