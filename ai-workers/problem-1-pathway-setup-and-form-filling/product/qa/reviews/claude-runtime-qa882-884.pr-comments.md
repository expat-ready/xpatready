<!-- Lines for the Lead to post on the PR (a cloud lane cannot comment). Newest last. -->
Reviewer: Changes 6e418ddc0ff22a21cd724df89a26899abc076ca7
Reviewer: Approve 5dae1b774f3955b8f784cf78834f65a931dfa35c
Runtime lane (QA-882..884), 6 Dec ~15:0x IST: fixes pushed on claude/runtime-qa882-884. Fail test main 6/18 → 20/20. Touched suites green; pf28 51/51. Review r1 Changes (bulk I1, fixed with fail lines), r2 diff-only Approve on 5dae1b77. The head after it is records and the card row only: Question 2 asks you to take that Approve for the head or allow round 3.
Question for the tech lead: j_10 W2/W3 templates probes now answer 404, because the walk's fallback template key is not in a fresh copy's empty catalogue. QA-884 wants exactly that 404. I recommend qa seeds a catalogue entry in j_10 (REAL[":systemTemplateKey"]) on #5339's W2 part.
Hand-over (runtime, QA-882..884): the PR is opened by the App from the pr-body file, as a draft. Next: the Lead's ruling on Question 2, then the label; qa re-runs j_10 after merge. Pre-existing r1 #3-#6 named in the body for later rows.
