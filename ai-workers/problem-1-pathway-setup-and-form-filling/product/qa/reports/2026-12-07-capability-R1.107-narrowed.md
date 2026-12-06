# qa capability R1.107 — re-score on the narrowed clause 2 (7 Dec 2026)

Run: cloud qa lane, started by Founder desk 2 for Lead 43 (00:14 IST 7 Dec). Opus 5.5, effort medium (P-930). Main **bf5a63b10** = origin/main's head at scoring time (holds #5282 AS-2cs, merged 6 Dec 22:59 IST, and #5494). Fresh isolated copies (:4476, :4477), live AI off, US$0. Records only: no app code.

## The ruling applied
Lead 43 on [#5494, comment 7462524100](https://github.com/expat-ready/xpatready/pull/5494#issuecomment-7462524100) (merged PR), taken on the founder's standing never-block order (the founder may overrule in the morning): R1.107 clause 2 is narrowed for 7 Dec to **"the reviewed client copy is stored and attached under the person's Documents"**; **Send by email** moves to a later row, **R1.107-later**, after PF-19s's composer (as R1.112-later, P-916). Applied in `qa/CAPABILITIES.md` (Done when) and `qa/clauses.tsv` (clause 2 re-split by `clauses.py seed`).

## Verdict
**R1.107 Works** (was Partial). Clause 1 confirmed, clause 2 (narrowed) confirmed: 2 of 2. P-339 holds: GitHub walks run [47685170207](https://github.com/expat-ready/xpatready/actions/runs/47685170207) job 146195040621, `walk j_107` success, 23 PASS 0 FAIL, on main 215294434 (#5494's merge commit). Main's head bf5a63b10 adds only #5376 (`platform/billing/emails/billing-emails.ts`, `check_pf16_billing_emails.ts`, `journeys/j_91.ts`, qa review records): no assessment, front-office or configurator file, so its walks run 47685977174 walked j_91 only. No dispatch was needed (a GitHub walk of j_107 on main exists).

## Walked (on bf5a63b10, each on a fresh isolated copy)
* `tests/journeys/j_107.ts` **23/23 twice** (`2026-12-07-capability-R1.107-narrowed/j107_run1.txt`, `j107_run2.txt`): W1 the five provincial releases, assessment only; W2 eligible profiles, every rule met and cited; W3 the "not" profiles name their failed rule; W4 Open a case refused "Assessment only: no forms"; W5 the client copy.
* `tests/qa/walk_r1107_five_streams_screens.ts` **32/32 at 1440, 1024 and 400 px** (`screens_1440.txt`, `screens_1024.txt`, `screens_400.txt`):
  * S1, S2 (c1), 10 of 10: Ontario, British Columbia, Saskatchewan, Alberta, Manitoba each give Qualifies with every rule Met, its official page and read date, and Does not qualify naming the failed rule as Not met.
  * S3 (c2, narrowed), 6 of 6 shares, by clicks only: a neutral lead says "Engage the lead to share an assessment" and has no button; rail Engage › Engage as Individual; Share with client opens the dialog with the PDF preview (at 400 px "Open the preview in a new tab"); Share is held until Mark reviewed; Share gives the toast "Client copy stored on …", exactly one stored copy (`fo_assessment_share`), and the copy listed under the person's Documents. axe clean on the dialog. No page error.
  * S4 (Send by email) is now a note, not scored: the dialog does not offer it, as expected for R1.107-later.
* Screenshots (git-ignored, local): `shots-<width>/S1-ab-eligible.png`, `S2-ab-not.png`, `S3-Alberta-dialog.png`, `S3-Alberta-documents.png`.

Walk change (qa harness only): S4 turned from a FAIL into a NOTE line citing the ruling; the screenshot folder follows `QA_REPORT`.

## Bugs
None new. QA-889 (Minor, "History (1 runs)") still open.

## Could not test
A headed walk (no display in the cloud copy; screenshots read by eye); the read-only :4400 walk (no demo in a cloud copy); Send by email (R1.107-later, not built).

## Questions for the Lead
None.

## Suggestions
* j_107's W5 could walk the Share dialog by screens (Engage, Mark reviewed, Share, Documents) as this qa walk does, so the GitHub-recorded walk covers clause 2 by screen, not by API (*Needed for the proof*, *Capability*).
* BACKLOG: add the R1.107-later row (Send by email, after PF-19s) if it is not yet written (*Later*, *Capability*).
