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

## Review (Opus, P-303)
* Round 1 on c9a22a17c3958bd4bf06a0a13c08458a518336d3: Changes, 4 Important, 2 Nit. I1 (the readiness copy still said "3 of 4"; the all-submitted state was missing), I2 ("Nothing waits on you" kept), I3 (the moved `data-client-card-next` hook and the qa427, qa445 and bk3 tests not named), I4 (§8 said "any `api/**`" while listing one api file), Nit 1 (the scope of the offset), Nit 2 ("Six Majors"): all fixed in 56a46eb331fd56978ad9bf1087d65b9114617f06.
* Round 2 on the diff c9a22a17c3..56a46eb331: Approve, 0 Important, 1 Nit (the board's breadcrumb still shows the client and program; BR-1 now keeps the case reference there). Left for the build, which redraws the screen (no records change after the approved head).
* Every commit after 56a46eb331 is this body file only.

Staged for the Lead to post (P-911):
Reviewer: Changes c9a22a17c3958bd4bf06a0a13c08458a518336d3
Reviewer: Approve 56a46eb331fd56978ad9bf1087d65b9114617f06

## Checks
Docs read: none (no new library API)
