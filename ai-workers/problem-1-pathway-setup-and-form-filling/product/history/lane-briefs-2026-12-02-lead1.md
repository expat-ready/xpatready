# New lanes owed after the 2 Dec midday switch (Lead 1, 13:4x IST)
From RESUME "Switch of 2 Dec midday", planned starts 2-3. Not in the desk's restart manifest. Started by the Founder desk in its waves of 5 (one starter, one meter). Model and effort: Opus 5.5 medium (P-788).

## Lane 1: "QA-816 fix and FO-7c2b (R1.61 runtime)" (cloud, new branch from origin/main)
/next runtime QA-816
Decisions: A573, ruling by Lead 18 on #4616 (06:54Z question, 07:06Z answer), P-214 not used (product code: via the queue).
Work, in order:
1. QA-816 (Major, money, R1.61): bind the client's signing link to its invoice on the FIRST TO_PAY answer, not on the first card Pay. After an offline (by hand) payment the link shows "used" and never moves on to the client's next invoice. Evidence and steps: tests/qa/check_r161_pay_states.ts S10; qa/BUGS.md QA-816.
2. Then FO-7c2b (R1.61's last part: the card payment recorded from the processor's event), row drafted in records PR #4560; one PR per part.
Rules: Opus reviewer (P-303) AND breaker (money); diff-only re-review; label only after Approve on the head (P-277); merge main only on conflict (P-270); live AI off; live payments off (test mode only); questions as "Question for the tech lead" PR comments.
Done when: (1) a PR whose test proves S10 of check_r161_pay_states.ts passes (link bound on the first TO_PAY answer, "used" after an offline payment, no move to the next invoice) and the reviewer and breaker Approve its head, labelled; (2) the same for FO-7c2b in a second PR. Stop after 3 tries at any red step and ask the tech lead.

## Lane 2: "qa D: walk merges and re-walk R1.60, R1.107" (cloud)
/qa after-merge
Decisions: A573 (c), P-880 (qa is the drum).
Work: walk each merge to main within 1 h of landing (gate B, CI scoring data, live AI off), alongside qa A; re-walk R1.60 and R1.107 once FO-7s3n and FO-7s3r land, and open the verdict PR.
Done when: every merge after 14:00 IST 2 Dec has a walk line, and R1.60 and R1.107 have a verdict PR after their parts land. Stop after 3 tries per walk and ask the tech lead.

## Not a lane (desk's own): desk skill (A575)
.claude/skills/desk/SKILL.md word for word from the desk's founder-desk-skill-draft.md (side-session-notes, Mac only; a cloud lane cannot read it). A protected path: the Lead may not write it. The desk adds it through the founder's allowed route (A571 settings change, or the founder adds it).
