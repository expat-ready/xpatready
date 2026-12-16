Title: records: SHAPE-GJ-GAPS — ready rows for GJ14 (RQ-07-P2), GJ8 (HUMAN-REVIEW-1, one row from two) and GJ10 (CP1-PORTAL-Q/SIGN/PAY from #6716)

**Records only (lane tag W3-7; brief from Founder desk 2, 13 Dec, on the founder's "start everything together").** A coverage audit on 13 Dec found three golden journeys with a part that had no ready row, so no builder could take it. This PR adds one section to `product/BACKLOG.md`, "Ready rows, shaped W3-7", placed right after the S7 batch 1 table. It also turns two old lines into pointers. No app code, no test, no migration. Item: none (records).

## Explainer
What changed:
* **GJ14 (renewal or extension): new row RQ-07-P2.** RQ-07 part 1 (#6636) and RQ-03 (#6635) are merged. Part 2 covers what is still missing:
  * the case page shows its links both ways;
  * "New case from this case" opens RQ-03's New case panel and writes the case and its link in one transaction (optional `linkFrom` on `NewCaseForClient`).
  * No migration. Size M.
* **GJ8 (privacy and rights): one ready row, HUMAN-REVIEW-1.** It merges the DRAFT GJ8-HUMANREVIEW and the Should row HUMAN-REVIEW-1. It adds a fourth type, "Human review", to the existing privacy-request register (PF-21b part 3):
  * the request names what it is about (an assessment result or an AI-read value, and a reference);
  * it closes with the reviewer's outcome, Kept or Changed.
  * The founder's ruling is kept: **optional, never a blocker**, built after the Must rows, and GJ8 stays Partial until then.
  * Legal reading: **Unconfirmed: no counsel**.
  * A client-facing button is out of scope.
  * Migration yes (additive). Size M.
  * The two old lines now point to the ready row: the first keeps its words, marked "(first line)"; the DRAFT row is marked MERGED.
* **GJ10 (client portal): CP1-PORTAL-Q, CP1-PORTAL-SIGN, CP1-PORTAL-PAY.** #6716 (CP1-PORTAL-TODO) already has all three rows in full, but only in its PR body (`qa/reviews/claude-runtime-cp1-portal-todo.pr-body.md` on its branch, head 499291b3b6), not in BACKLOG.md:
  * Lead 18 said yes to them on #6716 (13 Dec, 06:58 IST).
  * The runtime lane could not add them itself: its Stop check (P-314) refused the BACKLOG edit.
  * So they are pasted word for word. Added to each: a `migration` line (Q no; SIGN and PAY likely yes, additive, because each keeps one link hash today) and this lane's duplicate re-run. Nothing else is changed.

Why: no builder can take a golden-journey part without a ready row (the coverage audit of 13 Dec).
What could break: nothing that runs (one Markdown file). The rows' ids are new (RQ-07-P2), or come first in the file (HUMAN-REVIEW-1, CP1-PORTAL-*), so the first-match readers of BACKLOG find the ready row.

## Requirement ids (from the name-free copy `domain/requirements-2026-12-08/`)
* RQ-07-P2:
  * AG-7-53 (AG-07 v3.16 glossary :351, "a new case joined to an earlier one, for a follow-on matter");
  * AG-7-1 r9(b) (:1605, "The wizard offers to link the new case as *re-application of* that case");
  * AG-7-78 r3 (RQ-03's door); A24 M4-D1; P-492 (2), P-814.
* HUMAN-REVIEW-1:
  * Program Charter V2 :27 ("Explained result, human review") and :430 (journey 8, "... human review of an automated result, breach logged");
  * SA-11 §3.8 and SA-11-40 (the register it extends); QA-1073.
* CP1-PORTAL-*: as in #6716's rows. CP-1-45, CP-1-103, CP-1-53, CP-1-60 and CP-1-20 (CP-01 v0.16), CP1-D4, CP1-D9, AG05-D1, AG10-D4, MS-D6(3), MS-D22(1).

Duplicate check: searched `BACKLOG*.md`, `history/BACKLOG-done-*.md`, `qa/BUGS.md`, `git log origin/main --grep`, main's app code (origin/main 1ddfa8c570), the 32 open PRs (one list, 13 Dec ~10:0x IST) and every remote branch (`git ls-remote --heads origin`). Results:
* RQ-07-P2: none. The design note's part 2 and AG7-LINK point to it; AG17-LINK is GJ7's separate badge.
* HUMAN-REVIEW-1: found its own two lines, now merged into one; QA-1073 has no other row.
* CP1-PORTAL-*: only #6716's body, carried here as said above.
* The Major-bug rows of `claude/records-major-bug-rows-1213` are not touched: that lane appends at the end of the file, and this section sits earlier in it.

Done when: each of the three journeys has a ready row:
* RQ-07-P2;
* HUMAN-REVIEW-1;
* CP1-PORTAL-Q, CP1-PORTAL-SIGN and CP1-PORTAL-PAY, carried from #6716 into BACKLOG.

Each row has scope, a touch list, a Done when with a pass and a fail check, waits-on, a size, migration yes or no, and a duplicate check. The requirement ids are cited from the name-free copy, the branch is pushed with this file, and the title starts "records:". Stop after 3 tries (1 used), then "Question for the tech lead" on the PR.

Checks:
* `records-keep-facts.py --base origin/main --head HEAD`: exit 0.
* `pr-body-check.py`: exit 0 (the run before the push).
* `task-spec.py <row>`: exit 1 for every new row. The same happens for existing shaped rows (RQ-03, CP1-PORTAL-TODO, QA1074-SLOTS), because `trace-requirements.py --brief` reads only the Release 1 table ("no Release 1 row …"). This is the tool's reach, not the rows; the Lead may want a row for it.

Mutation: not applicable (records only). Docs read: none (no new library API).

## Notes for the tech lead
* **Binding:** this copy stayed unbound (`lane.sh whoami` → `unbound`). The brief is a records lane told to write BACKLOG.md rows, and a bound runtime copy's Stop check refuses that edit (P-314), as it did for #6716. This is said here, not done silently. If records lanes should bind differently, say how.
* **BUGS.md not touched**, to avoid a conflict with the MAJOR-BUG-ROWS lane, which edits it. QA-1073's "Lead to assign" can now name HUMAN-REVIEW-1.
* **Focus list:** HUMAN-REVIEW-1 and RQ-07-P2 are not on `focus-list.md` under those ids. The GJ10-15 line names RQ-07; GJ8 has no line for human review. The Lead adds them before dispatch (P-991).

On the demo: nothing changes. Cost: US$0, no live AI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox55uEvZKakqJbt6s8
