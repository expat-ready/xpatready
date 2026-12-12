Title: records: SHAPE-GJ7 (R1.98) — GJ7's two unnamed rows are already shaped; the chain in order and an honest pass date (22 Dec, not 16 Dec)

Records only: one new file, `product/design/shape-gj7-2026-12-13.md`, plus this body. No app code, no BACKLOG.md edit (P-314: the Lead copies approved rows), no RULES.md, STATE.md or DECISIONS.md edit. No migration. No shared contract changed. Live AI off, US$0. Item: R1.98 (corporate clients, employers, LMIA). Brief: Lead 11, night 12-13 Dec, from QA-1072. Read on origin/main 880cefae76.

## Explainer
QA-1072 found that golden journey 7 (Employer and LMIA) stops after the employer case opens. It names two rows that had no BACKLOG row: AG7-LINK and CP1-EMPLOYER. This file shows that both are already shaped under other names. GJ7's worker hand-off badge is AG17-LINK, and the employer's read-only view is CP9-2 to CP9-6. It writes them as two alias rows, then orders the whole GJ7 chain with sizes and waits. The runtime spine CS-98b → c → d → e alone is 6.5 lane-days and cannot run in parallel, so 16 Dec cannot be met. As shaped today, the earliest pass is Sun 27 Dec (14.5 lane-days). With two small changes the tech lead can make, it is Tue 22 Dec (9.5 lane-days), or Mon 21 Dec if CS-98d part 1 merges alone.

## What
* §2 duplicate check (P-526) with the places searched; finding: AG7-LINK = AG17-LINK (GJ7) + RQ-07 (general link, off GJ7's path); CP1-EMPLOYER = CP9-2, -2b, -3, -4, -5, -6 (register CR-491, CR-666; cut list rows 61, 329).
* §3 one row per named ID in the BACKLOG row format (touch list, Done when with a test, waits on, size, decisions), each an alias with no build PR of its own.
* §4 the 17-step chain with sizes in lane-days and waits on open rows only; CS-98 core sizes are marked "est." with the measured runs they come from (#6286, #6013, #5845).
* §5 critical path and dates, with what they assume.
* §6 questions Q0-Q4, each with a recommendation.

## Done when
* `product/design/shape-gj7-2026-12-13.md` holds one row per missing ID in the BACKLOG row format, a duplicate check per row, and the critical path in lane-days with the earliest honest GJ7 pass date: read by the reviewer.
* `tools/check-docs.sh` exits 0; `tools/names-check.sh` exits 0 on this title and body; `pr-body-check.py` exits 0.
* Stop after 3 tries on any refused step, then "Question for the tech lead" on the PR.

Mutation: records only, no code to mutate.
Size: one records file, about 70 lines.
Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, design/ (completion-register.md, cutlist-forecast-2026-12-10/rows.csv, r1-resort-2026-12-09, ag17-cp9-r1-rows-2026-12-08.md), qa/BUGS.md, qa/golden-journeys-2026-12-11/12, the 21 open PRs and main's code; found AG17-LINK and RQ-07 for AG7-LINK, CP9-2..CP9-6 for CP1-EMPLOYER; no earlier SHAPE-GJ7 draft.

## Questions for the tech lead
Question for the tech lead (Q0): duplicate of AG17-LINK and CP9-2..CP9-6. Recommendation: approve the two alias rows and rename QA-1072's rows. Q1 (offer buttons on CS-98s1's job panel, not AG17-12), Q2 (CP9-3 ships step and counts before CS-98s3a), Q3 (which artefact is the "recruitment evidence bundle") and Q4 (CS-98d part 1 alone) are in the file's §6, each with a recommendation.

## Hand-over
Nothing is in flight but this PR. Next step (Lead): answer Q0-Q4, copy the approved rows, start CS-98b in a case-side runtime lane (it waits on nothing) and CP9-2 in a second lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSfkUYpLqhbxb5EVpW
