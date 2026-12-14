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

## Diff-only review of the second merge tail (14 Dec ~20:3x IST, after #7082; fresh reviewer, read-only)

**Reviewer: Approve 368fc125f5d82fb6e27412e457e82484dc387a44**: 0 Important, 0 Nit, 0 Pre-existing.

368fc125 merges origin/main (2807c63c) into the approved head 4c191da7 at the Lead's ask (Lead 2); records only. There was one conflict hunk in `qa/BUGS.md`. QA-1120 and QA-1121 are left out because main closed them (#7082). QA-1091 is left out because this branch closes it.

1. Every line of main's BUGS.md is kept, except this branch's 17 closures and its approved QA-1110 note. Main's new rows (QA-1210, QA-1211 and their retest note) are in, and none of main's removals came back.
2. The only rows removed from BUGS.md, compared with main, are the 17 closures: QA-808, 497, 211, 210, 314, 525, 861, 862, 876, 885, 917, 928–931, 1091 and 1123. BUGS-CLOSED.md differs from main by the same 18 rows as on 4c191da7 (the 17 closures plus QA-1124).
3. Compared with main, the merge changes only the branch's 5 qa/ files, and they are unchanged from the approved head.
4. No conflict markers are left.

The commit after 368fc125 adds only this section to this file.

## Diff-only review of the third merge tail (15 Dec ~01:0x IST, after #7099 and #7100; fresh reviewer, read-only)

**Reviewer: Approve 74bbde3d6390789089de28a787c2b0aed9583d3b**: 0 Important, 1 Nit, 0 Pre-existing.

74bbde3d merges origin/main (6706d1e4) into the approved head 1d49ee9b at the Lead's ask (Lead 2); records only. There were 8 conflict hunks in `qa/BUGS.md`. Each is resolved as main's side, minus this branch's closures. Main closed QA-529, QA-865 and QA-1126, and they stay out of BUGS.md.

1. Every line of main's BUGS.md is kept, except the 17 closures and this branch's approved QA-1110 note. Main's removals stay removed.
2. Compared with main, the only rows removed are QA-808, 497, 211, 210, 314, 525, 861, 862, 876, 885, 917, 928–931, 1091 and 1123. BUGS-CLOSED.md differs from main by the same 18 rows as on 1d49ee9b, byte for byte.
3. **The Major closures were re-checked against main's rows.** Since the merge base, main did not change, re-open or close any of QA-497, 314, 885, 928–931, 1091, 808, 1123 or 1124, so each closure still stands.
4. Only the branch's 5 qa/ files differ from main. No conflict markers are left.

**Nit (already on 1d49ee9b, not from this merge):** QA-1124 has two closed rows. Both were kept as the Lead asked on the first merge. This branch's row still says "PL-16c-1 still needs its M3 re-score (P-1012)", but main's row records that re-score. It is left unchanged here because this merge is records-only with no other change. The tech lead can drop this branch's row in a later records PR.

The commit after 74bbde3d adds only this section to this file.
