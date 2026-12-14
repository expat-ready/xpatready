Title: evidence: XFA-ENGINE-SURVEY follow-up — the Mac line as founder steps, the fresh reviewer's three Nits, census re-check

No migration, no schema, no money or permission change, no shared contract file changed. Records and a scratch harness only (no app code). Follows expat-ready/xpatready#7038 (merged first; this branch holds its commits until then).

## Explainer
What changed, in plain words:
1. `design/xfa-engine-survey-2026-12-14.md` §6: the Mac line written as steps the founder can follow in about 10 minutes (two harness commands, open two files in Adobe Reader, press Validate, post one line), and what each answer decides. The tech lead asked for it first (Lead 10 on #7038, question 3).
2. The tech lead's answers to the five questions recorded in §7.
3. The fresh reviewer's three Nits on #7038: the two npm sources cited by their real (scoped) names, as the tech lead ruled handles may stay inside a cited source; F7 says plainly that no official Foxit price was found; pdf.js's "TODO: incomplete" gets its own source (O16); the pdf.js probe now exits 1 when any form fails to open or shows no box, so "probe exit 0" proves the reach.
4. Part 3 re-checked against the census lane's current head (503339d959): option A's range narrows to 41.5-47.5 lane-days; the recommendation and the 28 Feb verdict do not change.

Why: Lead 10 on #7038, 14 Dec 10:2x IST: "finish everything that needs none of them"; the fixes were held out of #7038 so as not to reset its approved head.

What could break: nothing in the app.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "Mac line", "XFA-ENGINE-SURVEY"; open PRs (#7038 is this row's first PR; #7034 the census lane, a different file); main's code; qa/BUGS.md. None.

Plan: (1) Mac steps in §6, (2) Lead answers in §7, (3) the three Nits, (4) census re-check. All done in the first push.

Done when: the follow-up is merged; `bash design/xfa-engine-survey-2026-12-14/run.sh <dir>` prints exit 0 on every step, and the probe on a folder with a broken PDF exits 1; a reviewer approves. Stop after 3 tries on any failing step.

Mutation: the probe's new exit code was checked both ways: 22 real forms → exit 0; a folder with one file that is not a PDF → exit 1.

## Checks
* `bash design/xfa-engine-survey-2026-12-14/run.sh <dir>`: install 0, probe 0, roundtrip 0, savecheck 0.
* `node pdfjs-probe.mjs <pdfjs> <folder with a non-PDF> <out>`: exit 1 ("Invalid PDF structure.").

## On the demo
Nothing on :4400: research only.

Cost: US$0. Context share: about 55%.
Docs read: none (no new library API)

## Questions
None new. Questions 1-4 of #7038 are with the founder through the desk.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovxQ3eX6bruo9eLKWm
