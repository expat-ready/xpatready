# qa capability R1.35 and R1.79, 30 Nov 2026 ~17:5x IST

**Run.** Cloud qa lane (Opus 5.5, medium), for Lead 6. Both walks are walks.yml push runs on main, GitHub's runners, live AI off, US$0. A push walk job is green even when a step FAILs (ENF-733), so the step counts below come from the job logs, not the job's colour.

| Row | Run | Commit | Result |
|---|---|---|---|
| R1.35 | [46412091491](https://github.com/expat-ready/xpatready/actions/runs/46412091491), job 141825542269 | 368c33202 (merge of #4370, PF-10b part 2) | walk j_35: 21 PASS, 0 FAIL (14 videos, 27 step screenshots) |
| R1.79 | [46411730058](https://github.com/expat-ready/xpatready/actions/runs/46411730058), job 141824238563 | 0cd78157d (merge of #3864, PF-R3) | walk j_79: 12 PASS, 0 FAIL (9 videos, 11 step screenshots) |

Main's head when this was written: d213bcc50. No app code (`api`, `web`, `prisma`) changed in `368c33202..d213bcc50`, and nothing in the reports code changed in `0cd78157d..d213bcc50`. So both runs stand for main's head.

## R1.79 Firm dashboards and reports: **Works**
Works wording: "Dashboards for the front office, cases and the firm read from the records, within the person's rights".

**Parts (MVP-CHECKLIST row 79), all merged:**
- PF-R1 (#3291)
- CS-R1 (ff177d524)
- PF-R2fo (#3734)
- PF-R2cm (#3812)
- PF-R3 (#3864)

**By screens (j_79):**
- W1: the Owner follows Reports from Home, with no address typed, and the Owner dashboard opens.
- **The firm:** W2 Fees billed shows each currency apart and equals this month's invoice totals in the database. The same check against last month's totals fails on the fake, so the check is not vacuous.
- **The front office:** W3 Leads added equals the firm's leads this month in the database.
- **Cases:** W4 "Open cases by stage" equals the API's own answer at "Whole firm".
- **Within rights (what the page shows):** W5 the Case Officer sees "Your work", with no person picker and no Export button, and money reads "Not in your access". The Case Manager also reads "Not in your access" for money.
- W6: the exported file's rows are the API's rows, and exactly one `report.exported` audit line is written.
- W7: no sideways scroll and no serious axe finding at 375, 1024 and 1440 px, and no page error.

**Gate A (P-317, P-348 (3)): PASS.** Reports are read-only. The walk ends at the export, and its output (the CSV, equal to the API's rows, audited) is what a person takes away. No step needs the API to act.
**Open findings:** none on R1.79.
**Clause:** 1 of 1 confirmed.

**Limits of this walk (fresh reviewer, Minor):**
- W5 checks what the page offers. It does not check that the Case Officer's figures count only their own cases.
- W4 compares with the API's answer, not with the database.
- The Case Officer and the Case Manager reach Reports by address, not from Home.

None of these overturns Works. They are in the suggestions below.

## R1.35 Contacts import from a spreadsheet: **Partial, all parts merged; gate A fails at the hand-over**
Works wording: "Preview, column mapping, each bad row's reason; good rows imported once (a re-import adds no duplicate), with source and consent set".

**Parts (row 35), all merged:**
- PF-10a (#3276)
- PF-10b part 1 (#3644) and part 2 (#4370)
- PF-10t (#3705)
- PF-10s (#3707, #3824)

**By screens (j_35), every clause holds:**
- **Setup and mapping:**
  - W1: the Owner finds Import in My account and saves the People template.
  - W2: each column is offered its field from the header.
  - W3: a field already used is disabled in the other columns, consent is refused until the declaration is ticked, and the attestation is confirmed once.
- **Preview:**
  - W4 counts To create 2, To merge 1, Skip 1, Errors 1. The bad row's reason is shown in words, never the cell's value.
  - A changed column disables Import until a fresh preview.
- **Import:**
  - W5 reads "Done: 2 created, 1 merged, 1 skipped, 1 not imported." with each created row "Imported from Old CRM".
  - Underneath: the origin is the import, there is one IMPORT_DECLARED consent where the column said yes, and no lead and no message are created.
- **Re-import:** W6 with the same file shows 0 to create, Import is disabled with "Nothing new to import.", and no person is added.
- **Roles and layout:**
  - W7: the Case Officer gets no entry and the API answers 403.
  - W8: no sideways scroll and axe clean at three widths.
- **Report and undo (W9):** the result report CSV has every row and its outcome. Undo gives "Undone: 1 removed, 1 put back as before, 1 kept". A second undo is refused with 409.

**Gate A: FAIL at the hand-over to the next step.** The walk ends on the import list (j_35's header says: "imported people have no front-office page yet: challenge B1, a follow-up row").
- On main, a person created by the import cannot be found or opened on any staff screen:
  - There is no person route in `web/src/modules/front-office/routes.tsx`.
  - Imported people have no lead (W5), so they are not on Leads or the Pipeline.
  - The one find box leaves out people with no lead, by design (`api/src/front-office/find.ts:55-56`: "people with no lead (contacts, merged records) never fill the cap").
- PF-10s's challenge B1 named this ("Imported people have no page to link to, and they do not show in Find", *Needed for the proof*). Lead 5 ruled on #3644 (25 Nov) "contacts view a later row", but **no BACKLOG row holds that contacts view**.
- P-348 (3): "a green pack whose output the next step cannot use is a FAIL". The firm imports its contacts and then cannot reach any of them.

**New finding:** QA-802 (Gap · Major, R1.35 nearest), the missing contacts view and its missing row.
**Clauses:** 1 and 2 confirmed (what the walk saw holds). The verdict is held by gate A, not by a clause.

## Questions for the Lead
1. **R1.35:** write the contacts-view row that Lead 5 ruled "later" (so QA-802 has an owner and R1.35 waits on it), or rule that R1.35's next step is outside Release 1. With such a ruling, qa re-scores R1.35 as Works on these same runs and narrows QA-802.
2. **Reviewer line on #4441:** posting a comment is refused in this session (`gh api -X POST …/issues/4441/comments`, denied). The same applies to this PR.

## Suggestions
- *Later · Capability*: j_79 W5 should compare the Case Officer's "Your work" figures with their own cases in the database, and reach Reports from Home for every role.
- *Needed for the proof · Capability*: when the contacts view lands, j_35 should end by opening Ana from it. That puts gate A's hand-over in the walk.
