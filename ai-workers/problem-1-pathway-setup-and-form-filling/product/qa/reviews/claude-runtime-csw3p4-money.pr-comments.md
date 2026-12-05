# Staged PR comment lines for claude/runtime-csw3p4-money (P-911: the lane posts no gate line itself; the Lead posts them)

Round 1 (reviewer Approve, breaker Approve, on daed81730d; 1 Nit and 3 Minors, all fixed in 0dcfc9b170 and 92b378c4df):

    Reviewer: Approve daed81730d

Round 2 (reviewer Approve on 92b378c4df, the diff since daed81730d; the last round allowed, P-916):

    Reviewer: Approve 92b378c4df

The commit after 92b378c4df holds records only (this file and the round 2 section of the review); if the label guard needs
the line on the final head, the Lead posts "Reviewer: Approve <final head>" as on #5109 ("only records after").
The PR is stacked on #5109; once #5109 merges, main is merged in and the walls suite is run again on a fresh copy.

Round 3 after the merge of main (finished for Lead 30, 5 Dec; main merged in 9568ad6a77, clean, no conflict, no migration:
`migration-slots.py check` PASS, 0 new against main's newest 20261205120000). Diff-only reviewer (Opus) on 9568ad6a77: Approve,
0 Important, 0 Nit. Breaker run 2 (money) on 9568ad6a77: Approve, no Blocker, Major or Minor, 10 attacks plus main's new money code held.
Fresh isolated copy of 9568ad6a77: `check_csw3_firm_scope` exit 0, 106/106; `check_pfr2cm_metrics` exit 0, 46/46;
`check_pfr1_reports` exit 0, 72/72. The commit after 9568ad6a77 holds records only (this file, the review and break report, the PR body).

    Reviewer: Approve 9568ad6a77

If the label guard needs the line on the final head (records only after 9568ad6a77): "Reviewer: Approve <final head>".

Round 4 after a second merge of main (for Lead 32, 6 Dec IST; main 5b02ea8fa merged in 79e20217a2, clean, no conflict;
no migration to re-stamp: `migration-slots.py check origin/main..HEAD` PASS, 0 new against main's newest 20261205213000).
Main changes no client-money file, no census file and no caller of the five files. Diff-only reviewer on 79e20217a2 (the
diff since 9568ad6a77): Approve, 0 Important, 0 Nit. Fresh isolated copy built from 79e20217a2, started and stopped around
the run: `check_csw3_firm_scope` exit 0, 106/106; `check_pfr2cm_metrics` exit 0, 46/46; `check_pfr1_reports` exit 0,
72/72; `graph.mjs --check` exit 0; count-any 413 at base, 413 now. The commit after 79e20217a2 holds records only (this
file and the review's round 4 section).

    Reviewer: Approve 79e20217a2

If the label guard needs the line on the final head (records only after 79e20217a2): "Reviewer: Approve <final head>".

Lead: mark ready
