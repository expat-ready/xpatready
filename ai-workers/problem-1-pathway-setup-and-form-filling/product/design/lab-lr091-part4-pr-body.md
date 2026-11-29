# PR body draft: LR-091 part 4 (claim; removed when the move lands)

Item: none (tooling)
Duplicate check: read origin/main 5e613dcc8b9b31504b67e8a634e4d1be672f76cb at 05:48 IST; searched open PRs for LR-091, BACKLOG move; none
Done when: BACKLOG and DECISIONS working files under 100 KB each with older rows moved to dated files, nothing deleted
Started by: Lab lane starter routine (A451)

Plan: move more fully built or dropped BACKLOG.md rows word for word to a dated history/BACKLOG-done-*.md file, the readers already read history/BACKLOG-done-*.md (part 1, #4072).

## Finding (05:50 IST, 29 Nov 2026): nothing in scope to move

* Lead 13's ruling on #4072 (28 Nov 10:15Z): "take (a) now and (c) for the bar ... Skip (b)". So a lane moves only board-id rows (PF, FO, BK, CS, AUD, SEC, AS) that are built (part 2's and part 3's rule); rows of the older schemes (B, J, X, ...) are option (b), skipped.
* Part 3 (#4148) read BACKLOG.md on ef21123a82ddf03cd7577fa8589861682b92f573 with merged PRs over the whole history. Since then, 64 merges reached main (`git log --merges ef21123a8..origin/main`); none names a board id in its title or body (grep `(PF|FO|CS|AUD|SEC|AS|BK)-[0-9]` → 0): product is paused (P-847). No product PR was closed unmerged since 28 Nov 16:00Z either (search/issues), so no id part 3 held for an open PR is freed.
* BACKLOG.md is 519203 bytes on origin/main 5e613dcc8. What is left over 100 KB is option (b) rows (about 125 KB at #4072's count), prose and table headers, and open rows (122 KB alone, #4072), so the bar cannot be met by a lane under the current ruling.
* Not done on purpose: no option (b) move, no edit of BACKLOG.md.

Question for the tech lead, with recommendation: re-scope LR-091's Done-when to "BACKLOG.md holds only open rows and current notes; every moved row is word for word in history/BACKLOG-done-*.md" (your bar (c)) and mark it Built on parts 1-3, with the size half moving with LR-116 (A7, records to the private repository). Alternative: allow option (b) as a lane row (each B/J/X row checked against its merged PR); about 250 KB, several PRs.
