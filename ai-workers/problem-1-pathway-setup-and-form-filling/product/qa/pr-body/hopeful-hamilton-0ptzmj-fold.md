**qa after-merge H: Lead 9's fold before old-PR sort group B (P-898).** Before Lead 9 closes the conflicting old qa PRs #4574, #4599, #4602, #4605, #4606 and #4483, this PR moves onto main every bug row and verdict line from them that main does not have, word for word, each citing its old PR (AGENTS rule 8). Main is 3ff27ea55 + #4817.

How: for each old PR, its CAPABILITIES.md and BUGS.md at its head were compared with its merge base. That gives the exact text it added, which was then searched for on origin/main.

**Folded (12):**
* 9 verdict entries, each added word for word at the end of its row's history as "Folded from #n (…): <entry>":
  * #4574: R1.95, 1 Dec
  * #4599: R1.60, 2 Dec, after #4559
  * #4602: R1.107, 2 Dec, after #4568
  * #4605: R1.105, 2 Dec, after #4587
  * #4606: R1.106, 2 Dec, after #3478
  * #4483: R1.5, R1.60, R1.61 and R1.75, 1 Dec
* 3 bug rows, word for word under new numbers:
  * **QA-840** was #4483's QA-804: a code typed "123 456" or with a trailing space is refused as wrong and spends a try.
  * **QA-841** was #4483's QA-805: TK7's "localtime" check gives 22023 in a cloud copy (scaffolding).
  * **QA-842** was #4574's QA-814: `POST /api/front-office/leads` answers 500 on a firm made through the app.
  * Main's QA-804 and QA-814 are other bugs, and QA-805 was never on main. None of the three bugs is on main under another number (searched by its words).

**Already on main, nothing folded:** every other line those PRs added.

**Question for the tech lead:** QA-842 was proposed as Major in #4574 ("for the tech lead to confirm"). It is folded as written. Does that severity stand?

Changes: CAPABILITIES (8 rows' history; R1.60 takes two entries); BUGS.md (QA-840, QA-841, QA-842 after QA-833); this body.

Done when: nothing in #4574 #4599 #4602 #4605 #4606 #4483 is lost when they close, and this PR is labelled.

Duplicate check: no other open PR folds these six; QA-840..842 follow QA-839, main's highest.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs2iBxWjHjvM6J99nY
