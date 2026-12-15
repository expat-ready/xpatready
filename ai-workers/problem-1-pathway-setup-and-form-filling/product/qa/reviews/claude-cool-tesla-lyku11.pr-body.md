Title: qa: explore release-change-impact (R1.80) — partly walkable; data only for the expired-edition line, build for the family case and Forms

Records only: `qa/reports/2026-12-14-explore-release-change-impact.md`, four new rows in `qa/BUGS.md` and this body. No app code. US$0, live AI off (the saved AI run only). One isolated copy (`qa_r180`, :4471), reset with `tools/demo-golden.sh`. Never :4400.

## Verdict: partly walkable on the golden copy (walkable · data only · build)
Main 71280c0cf.
* **Walkable today.** As the author, release the held IMM 5476 (11-2025) on Visitor visa by screens: To review › Review impact › Use the saved AI run (US$0) › Accept into the shared draft › Decide 23 form fields › Submit for review › (reviewer) Sign 11 › (approver) Approve and release = Release 8. Both open Visitor visa cases then show "Release 8 of Visitor visa is out" under the header, "What changes for this case" (IMM 5476 (11-2021) → (11-2025)), and a line on Ready to file. The thin case moves to Release 8 in one click.
* **Data only.** No accepted-until date is recorded for IMM 5476 (11-2021), so C7.6's CRITICAL line "accepted by IRCC until 2026-03-12" never shows. Recorded through the API, it shows at once as Must fix (QA-1240).
* **Build.** The golden family case cannot adopt the release: its submitted filings refuse the move, so Kiran stays on the expired edition, and the Must fix line asks for an adoption the case cannot do (QA-1241, Major). The case's Forms never names a copy's edition or marks it out of date (QA-1243, Minor). The refused panel still lists changes to submitted filings (QA-1242, Minor).

**Journey score 7.5 / 10, below the pass mark (8)**, with no criterion at 0.

## Bugs
0 Blocker · 0 Critical · 2 Major · 2 Minor (new QA-1240 to QA-1243).

## Screenshots
33 were taken (steps 00–30 in the report). They are not in this PR: `.gitignore` keeps `product/qa/**/*.png` out of git, and I did not force them in. Question 4 in the report asks where they should live. Every step's on-screen words are quoted in the report.

## Question for the tech lead
Four questions are in the report: whether accepting an edition into the draft really stops new cases on the released version; QA-1241's decision (move only the unsubmitted filings?); QA-1240 (a release step or seed data); and where walk screenshots should live.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKJWJPUirCL7pi2mFX
