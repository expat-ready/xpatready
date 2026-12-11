Title: qa: after-merge #6409 (IJ-1, R1.3) — walls hold (a, b, c PASS); a deactivated person still works cases on a local copy (d FAIL, QA-622); new QA-1075

## Explainer
qa after-merge of #6409 (IJ-1: case work takes the person from the signed-in staff session), asked by Lead 98 on 11 Dec 10:3x IST. Main cdfd65275. Fresh isolated copies on :4473, local stand-in, live AI off, US$0, never :4400.

qa's check `prototype/studio/tests/qa/check_qa_6409_ij1_after_merge.ts` (API plus a headless browser walk) gave **22/25 twice**. It fails today on purpose, on (d) only:
* **(a) PASS:** an Owner's session reads a case as the Owner. `x-actor: user-A` changes nothing (the same body; "you" is the Owner). A write is audited as `user-R`, never the header's person.
* **(b) PASS:** Read only staff list and read cases. Opening a case or changing a person is refused 403 with words, nothing is written, and naming the Owner in `x-actor` does not help.
* **(c) PASS:** another firm's case is 404 with the same body as a made-up id, both ways.
* **(d) FAIL on a local copy:** walked like a person. A Case officer signs in, clicks Cases and then the case, and the case is read with their session. The Owner deactivates them, and PF-4 refuses their session (`/platform/me` 401). They press Back, click the case again (or reload), and **keep working it** as the simulated Case officer: every case read is 200, and "Add spouse" and "Add child" are offered. A refused session reads as none, and the simulated door decides (Known gap Q2, until IJ-3). Off local, the door refuses the same request 403 "Sign in first" by its code (checked by calling the door directly); not walked on staging (unreachable from cloud qa).
* **New QA-1075 (Bug · Major, to be confirmed on staging):** a reload, a typed case address or a new tab sends no staff session on case calls; only in-app clicks do. Off local this would refuse a signed-in person 403.

Lead 98's answers on this PR (10:4x IST), recorded here: QA-622 names IJ-3 as its fix. R1.5 clause 4 counts only when walked on staging, so `qa/clauses.tsv` R1.5 c4 moves to not (R1.5 now 3 of 5). QA-1075 stays Major and the desk walks it on staging today (reproduces: Blocker for GJ5/GJ9/GJ13 staging walks plus a fix row; does not: closed with the screenshots).

Records: report `product/qa/reports/2026-12-11-after-merge-6409-IJ-1.md`; `qa/BUGS.md` QA-622 retest note (still Open, half fixed) and the QA-1075 row; `qa/CAPABILITIES.md` R1.3 note (Works kept for the walls). `qa/clauses.tsv` is unchanged.

Done when: (a)-(d) each have a PASS or FAIL line with evidence in the report, the verdict is in `qa/CAPABILITIES.md`, bugs are in `qa/BUGS.md`, and this PR's checks pass.
Duplicate check: origin/main cdfd65275; no open qa PR for #6409 or IJ-1; QA-622 is the existing row (updated, not duplicated); no open row for the reload finding.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoJBztiwppawbQ5vie
