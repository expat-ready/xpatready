Title: records: forms lane — no ready forms row on 9 Dec; question for the tech lead (B166, B174, B185, B186, B188)

**Records only. No app code, no row built.** The `/next forms` lane ran unattended in GitHub Actions on 9 Dec (main 334c20d0dd). It found no forms row it could take, so per `/next` §2 ("Not ready … write the question with your recommendation for the tech lead and stop") this PR carries the question and nothing else. Live AI off, US$0.

## What I checked
* `lane.sh whoami`: unbound → bound to forms. No open forms PR, so WIP allows a new row.
* The forms rows still open in `BACKLOG.md` (no merged PR, not in `history/BACKLOG-done-*.md`): **B166** (a +1 phone the Paper IMM 5257 filler cannot split, line 1177), **B174** (the XFA engine's merge-work timing test), **B185** (optional form questions asked as required), **B186** (form engine decision record), **B188** (nightly two-writer comparison).
* `python3 -I product/tools/task-spec.py <row>` on each of the five: "has no Done when; shape the row first" (exit 1). None is a Release 1 row in the 9 Dec re-sort (`design/r1-resort-2026-12-09/resort.csv` holds none of the five).
* Newer rows that name forms: **FORMS-80** is done (#5925 merged, `design/forms-80-2026-12-08.md`). Its "P1 builds from 9 Dec" has no build row in `BACKLOG.md`. The P1 work it names is Adobe proofs (ADOBE-2, the evidence lane, on the Mac). The AG7109 build rows (`design/ag7109-build-rows-2026-12-09.md`) are runtime and screens rows, not forms rows, and are not yet copied into `BACKLOG.md`.
* B166's Done when needs "Adobe Validate passes on the 10-digit Sample", so it cannot be finished from a GitHub runner. Also, since the row was written (10 Nov), the writer moved to `prototype/p5/transforms.ts`: `phone_part:nanp_*` now returns a hand step for every North American number ("North American number parts are not in the executable set yet", line 355). The row's wording may no longer match the code.

## Done when; stop after 1 try
* The tech lead answers the question below. This PR changes only this file.

Mutation: none (records only, no check or code changed)

## Explainer
What changed: one file, this PR body, which holds the question.
Why: the forms lane has no ready row, and no Lead session could be reached from this runner (ListAgents: none). The repository is the record (P-557).
What could break: nothing. No code, record or rule changes.

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs (none for forms), `design/r1-resort-2026-12-09/resort.csv` and main's code (`p5/transforms.ts`, `engine/form-steps.ts`) for B166, B174, B185, B186, B188, FORMS-80 and AG7109; none duplicated, none ready.
Docs read: none (no new library API)

On the demo: nothing changes.
Cost: US$0.

## Questions
1. **Question for the tech lead: which row should the forms lane take next?** No forms row passes `task-spec.py`. **My recommendation:** either (a) shape **B188** (nightly two-writer comparison, US$0, can run fully on GitHub's runners) or **B174** (timing test measured over about 10 runner runs) with a Done when cell and a stop-after line, since both can be finished from a cloud lane; or (b) if FORMS-80 P1 is the forms priority, add a P1 build row for the forms lane (for example, the 10 P1 forms' person steps and hand steps checked against each form's own Validate script, with no Adobe needed), and leave the Adobe proofs with ADOBE-2 on the Mac. B166 needs the Mac for Adobe Validate and should be re-checked against `p5/transforms.ts` before it is shaped again. B185 and B186 may be outside Release 1 after P-967 (B186 is a records task); please say whether they stay open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
