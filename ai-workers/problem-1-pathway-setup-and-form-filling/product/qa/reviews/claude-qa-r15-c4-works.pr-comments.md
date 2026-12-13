<!-- qa capability R1.5 c4 (branch claude/qa-r15-c4-works, PR #6852): steps for Lead 7 or the Founder desk. A lane's gh api PATCH is refused by hook P-911, so they are staged here. -->

1. Close PR #6761 (branch claude/qa-capability-r15-1213) as superseded: Lead 7 told qa to close it (13 Dec, ~19:3x IST), and hook P-911 refused the lane's PATCH. qa has already posted the comment "Superseded by #6852 (R1.5 c4 walked on staging, run 49113530564)" (https://github.com/expat-ready/xpatready/pull/6761#issuecomment-7673589842). What is left: `gh api -X PATCH repos/expat-ready/xpatready/pulls/6761 -f state=closed`.

2. About #6852 itself: qa opened it as a ready PR (not a draft) and added the `review: approved` label, following the qa skill's §5. P-911 gives both to the Lead. Lead 7 said to keep #6852 as it is (the Answers Lead reads the diff, desk 5 approves). Change the draft state or the label if your rule needs it.
