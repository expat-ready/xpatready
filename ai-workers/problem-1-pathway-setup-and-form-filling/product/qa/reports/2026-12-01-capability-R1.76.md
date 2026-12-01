# qa capability R1.76: notes and one timeline per record (1 Dec ~05:5x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head b5d5fb538 is the merge of #4471, which added j_76 W8's person steps. Run on GitHub's runners, live AI off, no model call, US$0.

## Verdict: Works

The 30 Nov verdict (`reports/2026-11-30-capability-R1.45-R1.35-R1.76.md`) was Partial: all parts merged, but a note on a person and that person's timeline were walked only through the API (QA-472). j_76 W8 now walks them by screens on main's head, and the walk is green.

## Evidence

| Run | sha | Job | Result |
|---|---|---|---|
| walks [46543576537](https://github.com/expat-ready/xpatready/actions/runs/46543576537) (push to main) | b5d5fb538 (main's head at scoring; `WALK_SHA` in the log) | walk j_76 142288462148 | 29 PASS, 0 FAIL; 1 video, 1 trace, 6 step screenshots |
| walks [46536214213](https://github.com/expat-ready/xpatready/actions/runs/46536214213) (#4471's own walk) | 5d5b5bf34 | walk j_76 142262949013 | 29 PASS, 0 FAIL |

The counts are from the job logs. A push walk job is green even with FAIL lines, so the lines were counted.

### By screens (W8)
- On case A1's page, firm A's Owner adds a note, and it shows on the case's timeline (stored in case_note).
- The prospect page shows its timeline with the note, and never firm B's.
- **New:**
  - On client A1's page, the Owner adds a note in the Notes box.
  - The note shows in "Notes on this client" and on that person's own Timeline.
  - Underneath, the note is stored once on the person with its author (`case_note`, `staff:<the Owner>`).
- **New:** client A1's Timeline, loaded with its own note, never shows firm B's lines.
- There is no page error during the walk.

### Underneath (API and database)
- **W1-W2:** a case note keeps who and when. An edit writes the next version, and the first version stays readable.
- **Add-only:** the database refuses UPDATE and DELETE on `case_note` and on `fo_note`.
- **W3:** a note on case client A1 is added through the API, and a prospect note is stored once on its person (`fo_note`).
- **W4-W6:** each case, person and prospect timeline shows only its own lines.
- **W7:** firm B's lines never appear, and reading firm B's records answers 404.

**Gate A (P-348c):** the walk ends with the person's note on that person's Timeline. That Timeline is what the next reader of the record opens, so the output is usable.

## Clauses (qa/clauses.tsv)
- **Clause 1** ("Staff add a note to a case or a person, kept add-only with who and when") is now **confirmed**. The case and the person are walked by screens, with the author stored. The walk shows add-only (UPDATE and DELETE refused) on case notes (W2) and on `fo_note`. For a person's note, add-only and "when" come from the code, not the walk: `case_note.created_at` is `NOT NULL DEFAULT CURRENT_TIMESTAMP` (migration `20261122110000_csnt1a_case_note`), and migration `20261126100000_shared__csnt1c_case_client_note` (lines 32-42) extends the row triggers that refuse UPDATE and DELETE to client notes. A later j_76 tidy can add one refusal on a person's note.
- **Clauses 2-4** stay confirmed.

## Bugs
- **QA-472 (Gap, Major) closed.** Its last point, the person's note and timeline by screens, passes on main's head. The row moves to `qa/BUGS-CLOSED.md`.
- No open Major on R1.76. QA-800 (UX, Minor) stays open.
- nit, not logged: several j_76 labels still read "(part missing: CS-NT1 …)" from before those parts merged. Each of those steps passes, so the labels are stale, not the product.

## Not tested
No headed walk by hand (there is no Postgres in this copy; the recorded walk has video and a trace). The shared demo :4400 was not opened from the cloud.
