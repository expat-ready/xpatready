# qa capability R1.35 — 1 Dec 2026 (Lead 10's ask, P-728)

**Run:** `/qa capability R1.35`, cloud qa lane, Opus 5.5 medium (P-788), main **ed969dc37** (merged to 4bbebc2c4 before commit; between 368c33202 and 4bbebc2c4 only two test files changed in the import, people, consent and account paths, no app code). Isolated copies qa35 (:4472), qa35f1 and qa35f2 (:4473), each stopped and removed. US$0, live AI off. Never :4400.

## Verdict
**Works holds** (was Works on 30 Nov, walks [46412091491](https://github.com/expat-ready/xpatready/actions/runs/46412091491) job 141825542269 on 368c33202, after the founder's ruling A521). Both clauses re-confirmed on ed969dc37.

## Evidence
`tests/journeys/j_35.ts`, by screens, with the API and database read underneath:

| Run | Copy | Result |
|---|---|---|
| 1 | qa35, fresh | **21/21** |
| 2 | qa35, same copy as run 1 | 19/21: W1, W3 FAIL (see below) |
| 3 | qa35f1, fresh | **21/21** |
| 4 | qa35f2, fresh | **21/21** |

What the 21 steps cover (Done when: "Preview, column mapping, each bad row's reason; good rows imported once (a re-import adds no duplicate), with source and consent set"):
* W1–W3 mapping: Import in My account's menu, People template, each column offered its field from the header, a used field disabled elsewhere, consent column refused until the declaration is ticked, attestation once.
* W4 preview: To create 2 · To merge 1 · Skip 1 · Errors 1; bad row reason in words ("Email: is not an email address"), never the cell value; a changed column disables Import ("The columns changed. Preview again before importing.").
* W5 import: "Done: 2 created, 1 merged, 1 skipped, 1 not imported."; underneath: the known person kept "Kim" and gained the phone in E.164, origin Import from "Old CRM", one IMPORT_DECLARED consent for "yes", none for "no", no lead, no message.
* W6 re-import: To create 0 · To merge 0, Import disabled "Nothing new to import.", no person added.
* W7 wrong role: Case Officer sees no entry, page says no access, API 403.
* W8 375, 1024, 1440 px: no sideways scroll, axe WCAG 2.2 A/AA clean, no page error.
* W9 result report CSV, Undo with "Undone: 1 removed, 1 put back as before, 1 kept (worked on since the import)."; second undo 409; Owner notified.

**Run 2 (same copy):** W1 `empty:false` (run 1's import is on the list) and W3 `attestShown:false` (the firm already confirmed the attestation, which is asked once by design). Both are data left by run 1, not app faults; fresh copies pass. The journey header's claim "Re-runnable on one copy" is wrong. Recorded walks and item-proof use a fresh copy per run, so their verdicts are not affected.

## Gate A (P-348 (3))
The walk ends on the import's result. Under A521 the next step (finding or opening an imported person) is the later row X-Contacts-view, outside R1.35. That gap still holds on ed969dc37: no person route in `web/src/modules/front-office/routes.tsx`; `api/src/front-office/find.ts` `personWhere` still needs a lead or prospect, so an imported person with neither can't be found.

## Bugs
* **Renumbered:** R1.35's contacts gap QA-802 → **QA-804** (Gap · Minor, open), at Lead 10's ask; R1.87's row keeps QA-802. Earlier reports (30 Nov) keep the old number as written.
* New: none. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## What I could not test, and why
* **Headed walk:** this cloud container has no display; the same journey ran headless by screens. 400 px: j_35 uses 375 px (narrower, so stricter).
* **GitHub's runners on today's head:** cloud lanes can't start walks.yml (P-439), so the GitHub record stays run 46412091491. The import's app code hasn't changed since that run.
* **Coverage, graph, full suites:** not rerun; no app change in this area since the last verdict.
* **:4400 read-only walk:** no shared demo reachable from this cloud copy.

## Questions for the Lead
1. **A521 is not in `DECISIONS.md` on main**, and **there is no X-Contacts-view row in `BACKLOG.md`**. The Works verdict and QA-804's close condition ("open until X-Contacts-view is on main") both rest on these two. Who writes them? Until the row exists, QA-804 has no way to close.
2. Main's head on GitHub has no j_35 walk since 368c33202. Do you want one dispatched (walks.yml, `journeys="j_35"`) for the record, or is no app change enough?

## Suggestions
* *Later · Scaffolding:* fix j_35's header ("Re-runnable on one copy"), or make W1 and W3 accept a firm that has already imported and attested.
* *Needed for the proof · Capability:* write the X-Contacts-view row (Find or a contacts list that includes people with no lead), so an imported person can be used by the next step.
