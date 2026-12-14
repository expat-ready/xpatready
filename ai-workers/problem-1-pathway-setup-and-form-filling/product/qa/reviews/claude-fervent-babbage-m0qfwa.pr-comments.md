# For the tech lead: qa capability retest Majors C (13 Dec, main e57e8e959a)

* **Steps for the Lead (P-911):** mark the draft ready and label it `review: approved`. It is records only (`qa/BUGS.md`, `qa/BUGS-CLOSED.md`, a report, the PR body and this file), so it merges itself on green.
* **Question 1:** PL-16c-1's QA-1124 fix (#6835) is on main and its check is green. Should PL-16c-1 be re-scored for M3 in the next UI scoring round (P-1012)?
* **Question 2:** QA-211 was open as the founder's preference. Should the founder be asked about the stricter P-120 reading as a backlog row?
* **Question 3 (from reviewer round 1):** QA-497 and QA-314 are closed on local first tries only, with no CI first-try record since their fixes; Majors B held QA-931 to 5 CI first-try records. Accept, or hold both?

## Diff-only review of the merge tail (14 Dec, fresh reviewer, read-only)

**Reviewer: Approve 0beece158003c9966db47d6a7a2baafddd460dcf** — 0 Important, 0 Nit, 0 Pre-existing.

0beece15 merges origin/main (f383b08e) into the approved head 8f6bb2eb, at the tech lead's (Lead 2) ask; records only. One conflict hunk in `qa/BUGS.md` (QA-509/QA-525): QA-509 kept as main has it, QA-525 left out (this branch's closure).

1. The 14 rows main added or changed since the merge base 48747152 (QA-505, 422–426, 433, 434, 436, 438, 171, 168, 509, 613) are all in BUGS.md exactly as main has them, with none twice; main's 8 removals stay removed.
2. Against main, BUGS.md loses only this branch's 17 closures (QA-808, 497, 211, 210, 314, 525, 861, 862, 876, 885, 917, 928–931, 1091, 1123), and each has its row in BUGS-CLOSED.md. BUGS-CLOSED.md differs from main by the same lines as the approved head did. The QA-1110 row and the "Majors retest C" note are this branch's own and are unchanged from 8f6bb2eb.
3. `git diff --stat f383b08e 0beece15` lists 5 files, all under `qa/`; this is the same set as before the merge.
4. No conflict markers are left.

The commit after 0beece15 adds only this section to this file.
