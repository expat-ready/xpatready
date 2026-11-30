# qa capability R1.45, R1.35 and R1.76, 30 Nov 2026 ~19:4x IST

**Run.** Cloud qa lane (Opus 5.5, medium), for Lead 6. All three walks are walks.yml push runs on main, on GitHub's runners, with live AI off, at US$0. A push walk job is green even when a step FAILs (ENF-733), so the step counts below come from the job logs.

| Row | Run, job | Commit | Result |
|---|---|---|---|
| R1.45 | [46435037024](https://github.com/expat-ready/xpatready/actions/runs/46435037024), 141904872129 | e173d711d (merge of #4374, FO-5p) | walk j_45: 17 PASS, 0 FAIL (17 step screenshots) |
| R1.35 | [46412091491](https://github.com/expat-ready/xpatready/actions/runs/46412091491), 141825542269 | 368c33202 (merge of #4370) | walk j_35: 21 PASS, 0 FAIL (scored in `2026-11-30-capability-R1.35-R1.79.md`) |
| R1.76 | [46436308934](https://github.com/expat-ready/xpatready/actions/runs/46436308934), 141909296374 | 0b6444882 (merge of #4375, CS-NT1n) | walk j_76: 27 PASS, 0 FAIL (1 video, 4 step screenshots) |

Changes since each run:
- Since e173d711d, app code changed only in `web/src/runtime/case-notes.tsx` and `clients.tsx` (#4375, R1.76). No template code changed.
- Since 368c33202, no app code changed in the import area.

## R1.45 Firm templates, field picker, preview with a real record: **Works**
Works wording: "A template uses only picker fields; preview fills it from a chosen real record; an unknown field refused on save, named".

**Parts (MVP-CHECKLIST row 45), all merged:** PF-19c, PF-19s, and FO-5p (#4374).

**By screens (j_45):**
- **W1:** the Owner finds Templates in My account's menu. Insert field offers exactly the agreed lead fields: no passport field and no financial field. A pick inserts `{{ lead_full_name }}`, and nothing is stored before Publish.
- **W2:** "Preview with a real lead" fills lead L-00001's own first name, full name and the firm's name. "Use the Sample lead" goes back to the made-up details. The Case Officer, who sees only their own leads, finds no such lead on screen, and the API answers 404 underneath.
- **W3:**
  - A typed `{{ passport_number }}` is marked "not a field" in the preview.
  - Publish says "Not published", marks the message field aria-invalid and names the field. Nothing is stored. Underneath, the API refuses it with 422 on `fields.body`, and on `fields.subject` for the subject.
  - With the field removed, Publish says "Published: version 1", the store holds only picker fields, and the list says "Your wording, version 1".
- **W4:** no sideways scroll at 1440 px, axe clean, and no page or console error.
- **W5:** the walk ends at R1.46's first step: the message is one plain text box, ready to type in.

**Through the API only (FO-5p added no screen):**
- **R1 (FO-5p):**
  - The Owner chooses a real prospect from their own list and previews the retainer template with it. The `.docx` holds that prospect's name, the firm's name and the fee, and is marked Preview.
  - With no fee amount, the fee is listed as blocking Send.
  - The Case Officer has no such prospect to choose, and the preview answers 404 naming nothing of it.
- **R2:** an unknown `{client.passport_number}` is refused on save with 422 and named. A test email to a named address is refused on the `to` field.

**Gate A: PASS** on the message templates. They are walked by screens through all three clauses, and the walk ends at R1.46's first step. The retainer template's preview with a real record is proven only through the API (R1): `POST /front-office/retainer-templates/:id/preview`, and #4374 added no web file.
**Findings:** QA-796 is narrowed and lowered to Minor, not closed. The route is built, but Sales › Retainer templates still has no preview with a record on screen, and no BACKLOG row holds that screen. The fresh reviewer corrected an earlier draft of this report, which had closed QA-796 and listed R1 and R2 as screen steps.
**Clauses:** all 3 confirmed.

## R1.35 Contacts import: **Works** (re-scored on the same run)
The founder ruled on QA-802 in A521 (30 Nov 18:2x IST, relayed by Lead 6): "later row". The contacts view is the BACKLOG row X-Contacts-view, outside R1.35. With the next step ruled outside the row, gate A ends on the import's result, which the row's own Works wording covers. That result is "Done: 2 created, 1 merged, 1 skipped, 1 not imported.", with source and consent set.

The j_35 evidence is unchanged: 21/21 by screens (see `2026-11-30-capability-R1.35-R1.79.md`). QA-802 drops to Minor and stays open until X-Contacts-view is on main. When this was written, neither A521 nor X-Contacts-view was on main.

## R1.79: wording fix
The Case Manager keeps the person picker ("Whole firm"). Only the Case Officer sees "Your work" with no picker and no Export. Both read money as "Not in your access". This was the reviewer's nit on #4441; the verdict is unchanged.

## R1.76 Notes; one timeline per record: **Partial, all parts merged; gate A by screens not met for persons**
Works wording: "Staff add a note to a case or a person, kept add-only with who and when; each case, person and prospect has its own timeline of what happened to it; another firm's lines never appear".

**Parts (row 76), all merged:**
- FO-2 part 4 (prospect notes and timeline)
- CS-NT1 parts 1 to 4 (#2999; 79bc45143; the case page panel 0c90a3cf6)
- CS-NT1t (b91801839, a person's own timeline)
- CS-NT1n (#4375, the note box on the client page)

**What j_76 proves:**
- **Case notes:** a note is added once with who and when. An edit writes a new version, the first version stays, and the database refuses UPDATE and DELETE on `case_note` and on `fo_note`.
- **Timelines:** case A1's timeline shows its note and case A2's never does. The person's own timeline shows the person's note. The prospect's timeline shows its note and another prospect's never does.
- **Firm walls:** firm A never sees firm B's prospect or case notes or timelines, and gets 404 on them.
- **By screens (W8):** the case page adds a note and shows it on the case's timeline. The prospect page shows its timeline and never firm B's.

**Gate A by screens: not met for persons.** W3 (a note on a person) and W5 (the person's timeline) go through the API only.
- #4375 put the note box on the client (person) page, but j_76 never opens that page.
- This is the same standard held for R1.55 (panels) and R1.58 (trust screens) today.
- Fix: a j_76 step that opens the client page, adds a note in the box and reads it on that person's timeline.

**Findings:** QA-472 (Gap · Major) narrows to this one point: the person's note and timeline on screen are built (#4375, CS-NT1t) but not yet walked. It stays open, and it holds Works.
**Clauses:** 3 ("another firm's lines never appear") confirmed, through the API 404s and the prospect page. Clauses 1 and 2 wait on the person steps by screens. Clause 4 is about how the row is judged and is left as it was.

## Questions for the Lead
0. **QA-796:** write a row for the retainer-preview screen, or rule it later. R1.45 is Works on its clauses either way.
1. **R1.76:** shall qa write the j_76 person-page step now, as a journey PR (it needs one reviewer round and then walks j_76 on main)? R1.76 would then be Works if it passes.
2. **A521 and X-Contacts-view** are not on main yet. Please land them, so that R1.35's Works cites a ruling that is on main and QA-802 can close.
