<!-- R1.REQ-REG (branch claude/optimistic-meitner-28721x, PR #6395): lines for the tech lead. A lane cannot mark a PR ready or label it (hook P-911 refused `ready_for_review`), so those steps are staged here. -->

1. **Review status: no Approve yet; the stop rule is reached.** Three independent review rounds ran (file `qa/reviews/claude-optimistic-meitner-28721x.review.md` holds round 3; rounds 1 and 2 are in its git history; no team text quoted in any):
   * Round 1 (on c89378fd2f): Request changes, 6 Important (team wording, AG-7-49, AG-7-115, CP-1-97, SA-1B-194, run count). Fixed in 1f31c68bb3 and fc229ce468.
   * Round 2 (on 39b7f1216e): Request changes, 2 Important (paraphrase under the 30% line; AG-7-34 and CP-1-97 partly built). Fixed in d63e122637.
   * Round 3 (on d63e122637): Request changes, 1 Important (I-9: ten reasons still restating their line clause by clause) and 2 Nits (check count; SA-1B-262 not an AI step). Fixed in the commit after d63e122637, without a fourth round: the brief stops after 3 tries.
   What stays open is a judgement, not a defect: `build.py` refuses exact copies and paraphrase (30% of word triplets, 35% of content-word pairs, any 5-word run). `wording-watch.tsv` lists 47 more reasons whose content words mostly also appear in their line's title and outcome, for a person to read. Your call: (a) a fourth review round on the head, (b) accept with the watch list as a follow-up, or (c) a person reads the 47 first.

2. If you accept: mark the PR ready for review (`gh api -X POST repos/expat-ready/xpatready/pulls/6395/ccr/ready_for_review`) and label it `review: approved` (records only; P-998 enforcers follow in your Lead PR, as you said).

3. Checks on the head: `build.py` exit 0 (550 of 550 lines, wording check clean); `check-docs.sh` exit 0; 75 checks run on main's code, 74 pass, `check_pf4_identity` cannot start in a cloud copy (Mac-only database), backing only the held AG-7-42; walks j_62 21/21 and j_64 27/27 on isolated copies.
