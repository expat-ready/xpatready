# Staged PR comment lines for claude/wonderful-cray-sgx7l9 (P-911: the lane posts no gate line itself; the Lead posts them)

Round 1 (reviewer Changes on a7e69f6115: 1 Important, I1, and 3 Nits; breaker Approve on a7e69f6115, no Blocker, Major or Minor). The worse of the two:

    Reviewer: Changes a7e69f6115bc19fbb3efdff3d26de2c84cd9e45d

Round 2 (reviewer Approve on 0919faeaf0, the diff since a7e69f6115: I1, N1 and N2 fixed, 0 Important; the walls suite 115/115 on two fresh copies):

    Reviewer: Approve 0919faeaf09ffebf8f3ac5458c3390796cef243b

Merge of main (77cc2753e9; #5139 and #5284 merged meanwhile, conflict only in the census file, resolved by hand). A third round, so a
fresh reviewer read the whole head (REVIEW.md §6): Approve, 0 Important, 2 optional Nits carried; its own fresh copy 138/138:

    Fresh reviewer: Approve 77cc2753e9d1e54fb6b2836bee1838c19b3833ae

Second merge of main (24ce35c738; the clients and access part merged meanwhile and made the same case-reports move; main's three case-reports
files taken as they are, the census combines both: ALLOW 4, PROVEN 54, SETS_FIRM 11). A fourth round, a fresh reviewer's whole-head review:
Approve, 0 Important, 2 comment-only Nits carried; the builder's two fresh copies 160/160, 160/160:

    Fresh reviewer: Approve 24ce35c738a0c752589a5e761c2fb59e7b6a8665

The merge queue's batch failed shard 6 on PF-117's suite (red on plain main too: its fake clock was fixed at 6 Dec 06:00 UTC). Test-only fix
(07430ffdb4, be33d5e5f2), a fifth round: an independent reviewer approved both; 33/33 four times:

    Reviewer: Approve be33d5e5f20dbf1df141c461e6faefc269d7e26d

The commits after be33d5e5f2 hold records only. Before the merge, the commits after 0919faeaf0 held records only (the PR body, this file, the round 2 review section). If the label guard needs the line on
the final head: "Reviewer: Approve <final head>".

Questions for the tech lead (one PR comment, after the gate lines):

    Question for the tech lead: (1) case-count's system-console caller (SystemFirms.one) runs on the declared bypass use FIRM_READ, audited per firm, counting by the firm's key; the suite proves its figure is that firm's own and never the sum. I take this as "the right firm's scope" for a platform-level read; say if you want it to run as the firm instead (firmInTransaction in SystemFirms.figures), as a follow-up. (2) On that bypass the count's only boundary is runtime_case.firm_key (case-count.ts:25), safe while firm keys stay unique and fixed (breaker's ungraded note, reviewer agrees). My recommendation: a follow-up row (count by firm_id, or a check that keeps keys unique and fixed) with case-count's CS-W4 work, not this PR.

Duplicate check: searched open PRs (#5139, #5284, #5094 and every open PR's files), branches *csw3* and *allow*, BACKLOG.md, qa/BUGS.md; none.
