Records only (design, Track T, P-931): no app code, no migration, no shared contract changed. Draft; not for the queue until the Lead approves the concept.

## Explainer
What changed: a concept, its fresh challenge, a board and a ready build brief for the one clause of R1.36 "Simple automation, message many with consent" that is still missing. qa (#5420) found that Message many can send to people who joined the list after the preview (QA-895). The concept says what the server must refuse (runtime row FO-12s-f1) and what the person sees: "The list changed since your preview. Preview again…", who joined or left, and an honest promise line in place of today's "The list is read again when you press Send".
Why: R1.36 is Partial, 2 of 3 clauses; clause 2 is held by QA-895. App code waits for the Lead's approval of this concept.
What could break: nothing; four new files under `product/screens/R1.36-c2-preview-people/` and this body.

## What and why
* `screens/R1.36-c2-preview-people/concept.md` (r1): BR-1..BR-7, states A-D, tests per rule, 3 questions.
* `screens/R1.36-c2-preview-people/challenge.md`: the fresh challenger's verdict and objections.
* `screens/R1.36-c2-preview-people/design/board.html`: the four states, Sample people.
* `screens/R1.36-c2-preview-people/brief.md`: the screens build brief (proposed row FO-12s-f2, after FO-12s-f1).

## Done when; stop after 3 tries on any one step
Concept and challenge files pushed; the brief passes `product/tools/focus-check.py` (exit 0) and `product/tools/brief-check.sh --brief` (exit 0); at most three founder questions, recommendation first.

## Checks and results
* `brief-check.sh --brief < brief.md`: exit 0.
* `focus-check.py < brief.md`: exit 1, "OFF THE FOCUS LIST: this brief is for FO-12s, not on the focus list": R1.36 and its rows are not on `focus-list.md` (the Lead's file).

## Questions
1. **Founder:** a person the preview showed as skipped who agrees before Send: **Recommend** not sent this time (the number can only be lower, AG-2-91 rule 7).
2. **Founder:** after a list change, name who joined and left: **Recommend** yes (browser-side, no server change).
3. **Question for the tech lead:** split FO-12s-f1 (runtime) then FO-12s-f2 (screens): **Recommend** yes; and add R1.36, FO-12s-f1 and FO-12s-f2 to `focus-list.md` so the brief passes focus-check.

Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac at 06 Dec 21:56 IST; BACKLOG*.md and done history, the 26 open PRs by title and files, main's `front-office/automation/` and `bulk/`, `qa/BUGS.md`: none (only #5420, qa records, no app file).
Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot7eLD6yGTg7qnASN5
