Records only (design, Track T, P-931): no app code, no migration, no shared contract changed. Draft; not for the queue until the Lead approves the concept.

## Explainer
What changed: a concept (r2, after a fresh challenge), the challenge, a board and a ready build brief for the one clause of R1.36 "Simple automation, message many with consent" that is still missing. qa (#5420) found that Message many can send to people who joined the list after the preview (QA-895). The concept says what the server must refuse (runtime row FO-12s-f1: any join or leave since the preview means "preview again"; only people the preview showed as getting it can get it) and the two lines the person then reads: "The list changed since your preview. Preview again to see who gets it now.", and an honest promise in place of today's "The list is read again when you press Send".
Why: R1.36 is Partial, 2 of 3 clauses; clause 2 is held by QA-895. App code waits for the Lead's approval of this concept.
What could break: nothing; four new files under `product/screens/R1.36-c2-preview-people/` and this body.

## What and why
* `screens/R1.36-c2-preview-people/concept.md` (r2): BR-1..BR-6, states A-C, tests per rule; founder questions: none; two for the tech lead.
* `screens/R1.36-c2-preview-people/challenge.md`: fresh challenger, "Build after these changes"; no Blocker; M1 (r1's key could not be recomputed: now the Send echoes the ids the preview showed, no migration), M2 (the joined/left diff was gold-plating: dropped), M3 (the dialog's words must ship with the server: one PR), m1-m6 all taken.
* `screens/R1.36-c2-preview-people/design/board.html`: three states, Sample people.
* `screens/R1.36-c2-preview-people/brief.md`: the build brief for FO-12s-f1 as one PR (server plus the two dialog lines).

## Done when; stop after 3 tries on any one step
Concept and challenge files pushed; the brief passes `product/tools/focus-check.py` (exit 0) and `product/tools/brief-check.sh --brief` (exit 0); at most three founder questions, recommendation first.

## Checks and results
* `brief-check.sh --brief < brief.md`: exit 0.
* `focus-check.py < brief.md`: exit 1, "OFF THE FOCUS LIST: this brief is for FO-12s, not on the focus list": R1.36 and its rows are not on `focus-list.md` (the Lead's file).

## Questions
Founder: none (r1's two were settled by AG-2-91 rule 7 and dropped with the diff, at the challenge).
1. **Question for the tech lead:** one PR (FO-12s-f1: server plus the dialog's two lines, about 150 lines), so main never promises "the list is read again" while the server refuses? **Recommend** yes, in the lane you pick (runtime shown in the brief); else two PRs merged back to back.
2. **Question for the tech lead:** add R1.36 and FO-12s-f1 to `focus-list.md` so the brief passes focus-check? **Recommend** yes: R1.36 is one clause from Works.
3. **Question for the tech lead:** this branch cannot be pushed from the cloud lane: `git push` answered "fatal: unable to access 'https://github.com/expat-ready/xpatready/': The requested URL returned error: 403" three times (stop rule reached). **Recommend** reconnect GitHub for cloud lanes, or fetch these commits from a Mac lane.

Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac at 06 Dec 21:56 IST; BACKLOG*.md and done history, the 26 open PRs by title and files, main's `front-office/automation/` and `bulk/`, `qa/BUGS.md`: none (only #5420, qa records, no app file).
Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot7eLD6yGTg7qnASN5
