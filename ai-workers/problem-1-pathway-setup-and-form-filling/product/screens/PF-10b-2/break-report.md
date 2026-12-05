# Break report: PF-10b part 2 (R1.35, contacts import: result report, undo, notice), PR #4370 at 3e8c060

Breaker, 30 Nov, round 1. Isolated copy `brk_pf10b` on :4447 (never :4400), local sign-in (user-R Owner, user-O Case Officer,
user-S Owner of sample-solo), its own database `xr_studio_brk_pf10b`, dropped at the end. The API process started at 03:50 UTC,
before the builder's files changed at 03:56, so the main results are for 3e8c060. Commit bae24e1 (review round 1) landed in
the same checkout during the break. I restarted the copy on it and ran F1 to F3 again (see "On bae24e1"). Scripts are in the
breaker's scratchpad (`a1`–`a7.mjs`, `ui.mjs`). US$0, no model call, no live mail.
Scope: the PR's list (report, undo job and rules, `import-finished`, the Undo control, migration 20261130100000).

## Findings

**F1: Major. Following the 409's own advice ("undo that import first") means the earlier import's people can never be removed.**
Repro (`a1.mjs`): import A `Email,First name` / `ana@x.test,Ana` / `bo@x.test,Bo`. Then import B `Email,First name,Phone` /
`ana@x.test,Ana,416 555 0199`, which merges the phone into Ana. `POST /imports/A/undo {confirm:true}` returns 409 LATER_IMPORT
"…undo that import first". `POST /imports/B/undo` gives UNDONE, 1 put back. `POST /imports/A/undo` again gives UNDONE with
**1 removed, 1 kept**: Ana is kept with "Record: was edited since the import". No person ever edited Ana; the only changes were
B's merge and B's undo, both machine writes. The same shows in the UI (scratchpad `ui-a-kept.png`).
Cause: B's merge and B's restore (`updateMany`) both move `fo_person.updated_at` past A's `finishedAt`. Then
`workedOnSince` tests `p.updatedAt > w.since` (person.ts:163 at bae24e1; the same test at 3e8c060). The engine refuses A until
B is undone (engine.ts `LATER_IMPORT`), and after that A can no longer remove Ana. The data stays for good: AG-18-40's remove
never happens, and the reason given to the importer is false.
Should: an undone later import's own writes are not "work since". After B is undone, A removes Ana, or the 409 says plainly
that these records will be kept.

**F2: Major at 3e8c060 (edits fixed at bae24e1, the rest remains). Work done on a record while the batch is still RUNNING is treated as the import's.**
Repro (`a2.mjs 1500`): known Kim (no phone). Run a 1,502-row file: row 1 merges Kim's phone 416 555 0101, row 2 creates "Nu",
and 1,500 more rows follow. While the batch is RUNNING (6 rows written), `PATCH /front-office/people/<Kim> {phone:"+1 416 555 0177"}`
and `PATCH …/<Nu> {phone:"+1 416 555 0188"}` both return 200. The run finishes (16 s). Undo gives **1501 removed, 1 restored,
0 kept**: Kim's staff-typed phone is emptied, and Nu, who staff had edited, is deleted.
Cause: "since" is the batch's `finishedAt` (engine.ts `since: b.finishedAt!`), but work starts on a record as soon as its own
row commits. bae24e1 compares content now, so the same repro keeps both people. What is left (read in the code, not run):
for a person the batch merged into, timed links and consents are still only counted after `finishedAt` (person.ts:164).
So a marketing consent the person gives through another door during the run is **ended** by the undo:
`withdrawBatchConsent` → `consent.withdraw` ends every EMAIL/MARKETING consent given up to now (ports/consent.ts:96-98).
Should: "since" is the row's `writtenAt`, not the batch's finish.

**F3: Minor. Undoing a merge does not put consent back the way it was: the person ends up "withdrawn", and a fixed re-import cannot record their consent.**
Repro (`a3.mjs`): Con has no consent (0 consents, 0 withdrawals). Import `…,Marketing` with `yes` and the declaration: 1 live
consent. Undo: 0 live and **1 withdrawal** (via STAFF). Re-import the same file: MERGE, and still 0 live consents
(`consentState` reads "kept"). The before-image was "no consent" (AG-18-40), but the undo leaves a withdrawal the person never
made. The dialog's own advice ("to bring them back, import the file again") does not work for consent. bae24e1 says it
fixes this (I2), but the same repro on bae24e1 still ends with 0 live consents. Privacy-safe direction, so Minor.

**F4: Minor. The later-import rule ignores a later import that is still RUNNING.**
Repro (`a5.mjs` part 2): A creates 5 people. B (1,205 rows, the last 5 previewed as MERGE into A's people) is RUNNING. Undo A
returns 201, and A ends UNDONE with 5 removed. B then **creates** those 5 again from its own cells. The data stays consistent
(B re-checks each row), but the 409 that exists to stop this race does not fire: it checks only written RUN rows
(engine.ts:352). Should: also refuse, or wait, while another batch of the firm is RUNNING or DRY_RUN_READY on these records.

**F5: Minor (keyboard, WCAG 2.4.3). Closing the Undo dialog sends focus to the page body, not back to "Undo this import".**
Repro (`ui.mjs`, 1024 px): Tab to Undo, press Enter (focus moves into the dialog: good), press Esc. `document.activeElement`
is BODY, and the next Enter does nothing. Cause: import-flow.tsx:271 `<Dialog …>` has no `returnFocus`. The shared Dialog
needs one when it opens without a Radix trigger (controls.tsx:79-80).

**F6: Minor. For a merged person, links in tables without a time are never counted** (fo_identity_check, fo_signer,
fo_company_contact, …; person.ts `LINKS`, `after()` returns null for them). A person who had an identity check or became a
signer after the import still has the merge's fields emptied. This is documented in the file header. At bae24e1 only fields
that still hold the imported value are emptied, so the harm is small.

## What held
- Roles: Case Officer gets 403 on undo and report, and sees no Undo or Download control. Another firm's id gives 404 on undo and
  report, and its notification list is empty. A malformed id gives 404. An unknown query key on report gives 422.
  `{confirm:false}` and unknown body keys give 422.
- Double undo: 10 parallel POSTs give one 201 and nine 409. Re-POSTs while UNDOING (201, a second job queued) still end with
  300 UNDO rows on 300 distinct row numbers, 300 removed, and one notification. A second undo once UNDONE gives 409.
- Window: a batch whose 14 days ended (deadline moved back on my scratch database with triggers off) gives 409
  UNDO_WINDOW_PASSED, naming the date, and `canUndo` is false. A FAILED batch gives 409 NOTHING_TO_UNDO. The deadline cannot be
  moved (trigger).
- Worked on since: a note added after the import keeps the person ("has work linked…"). A later import's merge gives 409
  LATER_IMPORT, and the UI dialog shows that sentence.
- Database: an UNDO row while COMPLETED or UNDONE, an UNDO row without a record, with a before-image, or as ERROR without
  reasons, a RUN row while UNDOING, a row naming another firm (FK), a row inserted under another firm's session: all refused.
  UPDATE and DELETE of UNDO rows are refused. UNDONE → COMPLETED is refused. Only a valid UNDO row while UNDOING is accepted,
  as designed.
- Report CSV: leading `= + - @`, tab and CR get `'` and quotes. Header cells too. Commas, quotes, Arabic and CJK text stay
  intact, with a UTF-8 BOM, `no-store` and an attachment filename. The report gives 409 before the import finishes.
  Fullwidth `＝`, `﹦`, `＋`, a leading space or NBSP, and `|` are left as they are; Excel and LibreOffice treat them as text.
- Notification labels are the reader's firm only and need the view key; long or Unicode source names are cut to 80 characters.
- Budgets (no screen budget applies to a job): 5,000 rows of 1.5 KB took a 400 ms report (8 MB) and a 202 s undo (about
  40 ms a record). The page stayed at 0.2–0.4 s while UNDOING.
- UI: 1024 px and 200 % zoom (512 CSS px) have no sideways scroll. Axe found nothing with the dialog open. Undo is reachable
  by Tab and focus enters the dialog. A reload while UNDOING shows "Undoing…" with no Undo button. Back and forward show
  "Undone: …". Download saved `import-<id8>-result.csv`.

Verdict: Changes. Majors: F1 (open on both commits), F2 (open at 3e8c060; the edit part is fixed at bae24e1, the consent and link residue is not).
