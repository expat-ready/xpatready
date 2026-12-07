Title: records: IR-6 challenge — a fresh challenger's verdict on the case page Overview concept, and the concept and board after it

**IR-6 part 2 of the concept (investor-ready fix 6, audit screens 8 and 10), screens lane, second track: records only.** The concept itself merged early in #5579 (the records queue took it at its first commit, 92897549db, before the challenge; this lane neither labelled nor asked for the merge). This PR carries the rest of the row's Done when: the challenger's verdict and the concept's answers to it. Live AI off, US$0, no app code, no migration. It stays unlabelled until the Lead labels it.

## Explainer
What changed: `screens/IR-6/challenge.md` is a fresh challenger's attack (Opus, a context that did not draft the concept): verdict "Build after these changes", 1 Blocker and 7 Majors. `screens/IR-6/concept.md` takes each one, marked "challenge B1/Mn": the title is always the client and the program, with the firm's reference small (the demo's reference is "SAMPLE-VV-FAMILY-1", B1); the program name comes from one new field on the case read (M1, a question for the Lead); the ring draws the server's lowest figure with counts by state as text (M2); one next-step rule over every case state, replacing the client card's "Next:" line (M3, M4); the index sits below the frame's bar with a matching jump offset, and a hash jump waits for the panels above it (M5, M6); a "Sign in to see" state for notes and due dates (M7). `design/board.html` redrawn to match.
Why: the row's Done when asks for the concept "plus a challenger's verdict, merged as records".
What could break: nothing: records only.

## Duplicate check
Duplicate check: searched BACKLOG*.md (no IR-6 row), open PRs (34 file lists, 7 Dec 06:5x IST), origin/main 66a7107e6fc726a42bb534362ec70630958118bb; none. The concept's build touch list (concept §8) avoids IR-5's `web/src/runtime/filing-changes.tsx` and every path the second-track rules forbid; draft #5518 edits only `CaseList` in `cases.tsx`.

## Done when
* `screens/IR-6/challenge.md` (a challenger's verdict) merges as records: the merge is the check.
* concept §8 names the build PR's touch list and no overlap with IR-5: `grep -n "filing-changes" screens/IR-6/concept.md` shows it only under "Not touched".
* at most three questions, recommendation first (concept §7).
Stop after 3 tries on any failing step and report the exact error on the PR.

## Questions
1. **Question for the tech lead: the program name.** M1 needs one `combination` field on the case read (`api/src/runtime.ts:444`), outside "case page files only". Recommendation: yes, in the build PR (not a forbidden path). The alternative is the page searching the case list (a workaround).
2. Concept §7 Questions 1 and 3: the title is always client and program (recommended); readiness is the server's lowest figure plus counts by state (recommended).
3. **Question for the tech lead: the early merge.** #5579 merged by the records queue with no label, at its first commit, although the second track says "unlabelled until the Lead labels it". Recommendation: check the records queue rule for second-track rows; nothing to undo (records only).

## Checks
Docs read: none (no new library API)
