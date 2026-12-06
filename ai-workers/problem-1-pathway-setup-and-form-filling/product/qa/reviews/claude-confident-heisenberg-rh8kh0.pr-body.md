Title: records: R1.22 — Track T design: nothing left on screen; clause 3's runtime gaps, a build brief and the qa re-walk brief (draft, not for the queue)

**What and why.** Track T (P-931) asked for a design-only concept for R1.22 (suspend, cancel, failed-payment hold, data download on exit) covering only what is still unbuilt. On origin/main b8eb29a412 (fresh fetch, 21:56 IST, 6 Dec) every part the 5 Dec qa score named missing is merged: PF-11 part 2b (#5220), PF-11s (#5221), PF-11x (#5328), PF-5s-p3 (#5334). My first draft concluded "nothing unbuilt"; the **fresh challenger said Rethink** and was right for clause 3 ("full data"): the zip's own README says signed scans, fee receipts and filled forms are listed by hash only, and review rounds, portal links and import history are not in the download (`case-export/firm-sections.ts:92`, `platform-sections.ts:59`); the platform exporter has 15 tables and no all-tables check. Those gaps are runtime, not screens, so: no screen concept; a runtime build brief held for founder question 1; the qa re-walk brief tightened (the cancelling path, which no test walks, and the README and table coverage).

**Files.** `product/screens/R1.22/concept.md` (revised verdict, part → merge → file table, three founder questions), `challenge.md` (fresh challenger: 2 Blocker, 2 Major, 3 Minor; Lead response left for the Lead), `build-brief.md` (/next runtime, two small parts, held for question 1), `qa-rewalk-brief.md` (`/qa capability R1.22 R1.105`). No app code.

**Duplicate check:** read origin/main b8eb29a412 at 21:56 IST after a fresh fetch; 26 open PRs read through `product/tools/gh.sh`: none touches PF-5, PF-5s, PF-11*, the hold banner or R1.22 (qa #5219 and #5044 are general after-merge sweeps); BACKLOG, `history/BACKLOG-done-*.md`, `qa/BUGS.md` searched; none.

**Done when:** the concept and challenge files are pushed; `focus-check.py` and `brief-check.sh --brief` exit 0 on both `build-brief.md` and `qa-rewalk-brief.md` (all four exit 0 on this head); at most three founder questions, recommendation first (three in `concept.md`). Stop after 3 tries on the same step.

**Checks and results:** focus-check exit 0 ×2; brief-check --brief exit 0 ×2 (the qa brief passed on its second try: the first named no main sha, exact time or Touches line). No suite: records only.

**Mutation:** none (records only, no code).

**Explainer:** R1.22's screens are all built; the firm's data download still leaves out some tables and the signed forms' files, so the founder decides whether that blocks R1.22, and qa re-walks meanwhile.

**On the demo:** nothing changes.

**Cost:** US$0; live AI off. Opus 5.5, effort medium.

**Questions** (for the founder, recommendation first; in `concept.md`):
1. What must "full data" mean for R1.22 Works? Recommended: every firm table in the zip or left out with a reason, plus the filled-form, signed-scan and fee-receipt files (two small runtime PRs, `build-brief.md`). Alternative: name them R1.22-later and score now.
2. Does clause 3 wait for PF-11x-f2 (content hashes)? Recommended: no.
3. Does R1.105's 90-day close follow P-916 to later? Recommended: yes.

**Push:** refused with 403 from 21:57 to 22:02 IST; fixed at 22:5x IST (cloud sessions now push as the team's bot account); pushed at 18a7b86afb.

**Hand-over:** design only (Track T, P-931). Next: the founder answers questions 1-3; on a yes to 1, the Lead names the runtime row and starts `/next runtime` with `build-brief.md`; qa can run `qa-rewalk-brief.md` now (clauses 1, 2, 4; clause 3 stays *not* until question 1).

Draft only: never labelled, marked ready or merged by this lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowSbgPeAwhBA6sv6NT
