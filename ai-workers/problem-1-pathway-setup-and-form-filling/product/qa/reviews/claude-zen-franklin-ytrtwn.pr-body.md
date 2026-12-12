Title: records: shape S7 batch 1 — PF-4pm, J91-PORTAL, QA1074-SLOTS, GJ4-BOLDSIGN, QA1076-DOOR, RQ-03, RQ-07, REG-REBUILD

Records only: `product/BACKLOG.md` (one new section, "Ready rows, shaped S7, batch 1", 8 rows, inserted ahead of S6's first table so `task-spec.py` reads these rows before the older DRAFT lines for RQ-03 and RQ-07) and this body. No app code, no tools, no gate file, no RULES.md, STATE.md or DECISIONS.md edit. US$0. Shaping session S7 of the 24-hour day list of 12 Dec (brief `night/briefs/2026-12-12-shaping.md` on `lead/2026-12-11`; started by Founder desk 25 on the founder's standing approval; reports to the current tech lead, Lead 5).

## What
The brief's scope is the completion register's Not shaped rows with Essential "yes", in the order Release 1 capability, Production look, Investor demo, Production deploy (non-founder), then GJ1-GJ9. **Finding:** the register is stale. On origin/main 2e3f75685, 174 of its 460 Not shaped rows (162 essential) already have a line in a shaped BACKLOG table (S1-S6). Others in scope are built and merged, ruled out of Must by Lead 97, shaped elsewhere, or Dropped as covered. The section's opening note lists each one with its evidence. What was really unshaped is shaped here:

* **PF-4pm** (CR-194, R1.62-later, P-896 (1) option M): a merged-away client's portal login moves to the survivor. When both records have a login, the losing one is disabled (AG-2-16 r2, §12). Size M.
* **J91-PORTAL** (QA-1066, GJ2): j_91 has been red on main since 8 Dec at the hosted portal's cancel step. The row is to read the trace and our portal configuration first, then do one of three named fixes. Size S.
* **QA1074-SLOTS** (QA-1074, GJ4; the tech lead ruled it a real bug on #6412): the last row of time slots sits under the sticky bar. The row also gives j_42 a fixed day. Size S.
* **GJ4-BOLDSIGN** (GJ4's note): one keyed walks-boldsign dispatch on main. The last one was 7 Dec. Size S.
* **QA1076-DOOR** (QA-1076, GJ11): the firm door finds the firm from the item or filing in the path, so a client gets 403, not 409. GJ11 can then pass on one copy. Size S.
* **RQ-03** and **RQ-07 part 1** (GJ14; RQ-07 is also GJ7's worker hand-off, which QA-1072 names as AG7-LINK): word for word from `design/rq-rows-shape-2026-11-24.md` §3, with duplicate check, touch list and waits-on brought up to today's main. Size M each.
* **REG-REBUILD**: rebuild the register so that a shaped row reads Ready. `build.py`'s `READY_SECT` does not match the S3, S4 and S5 headings (106 rows), and its hard-coded DEMO-* rows are always Not shaped. Size S.

## Done when
Each row's own text passes `tools/brief-check.sh`, exit 0 for all 8. Method: the row's cells are given as "Row <id> (<area>)", its What, "Done when: <cell>", a blank line, then its duplicate-check text and the Source cell. Each row has a Done when that names a test and a mutation, a stop rule ("Stop after 3 tries"), a Duplicate check, a Touch list, Waits on, Item, Size and Focus. `tools/check-docs.sh` passes (exit 0, "docs OK"). `tools/names-check.sh` passes on this title and body (exit 0). Stop after 3 tries on any refused step, then a Question for the tech lead.

Duplicate check: per row, `BACKLOG.md`, `history/BACKLOG-done-*.md`, `qa/BUGS.md`, `qa/CAPABILITIES.md`, `git log origin/main --grep <id>` and the open PRs (one list read 12 Dec 10:1x IST, 32 open), on origin/main 2e3f75685 read at 10:0x IST. Each row names what it searched and what it found. No open PR builds any of the 8. PF-19mx's IMAP build sits on draft #5694, which is dirty, but Lead 97 ruled that half out of Must, so no row is written for it.

## Questions for the tech lead (Lead 5)
1. **RQ-03 / RQ-07 defaults.** The shaping note's Question 2 is open: a second case uses the latest unchanged clearing check. Its Question 4 is also open: a `RELATED` link kind, and CS-98a reuses `case_link`. The rows ship the note's recommended defaults unless you say otherwise. RQ-03 also waits on RQ-04, which has been Ready since 8 Dec and is not started. Should RQ-04 go on the day list?
2. **PF-4pm undo.** The team's requirement does not say what an undone merge does to a moved login. I propose this: move it back only if nobody has signed in since; otherwise keep it and give the reason. Agree?
3. **Scope after this batch.** No essential Not shaped rows are left in the brief's tracks that are not shaped, done, ruled or Dropped. Unless you name more, S7 stops after this batch. Candidates if you want more: the GJ10-GJ15 parts that are still unshaped (none found so far), QA-1077 follow-ups, or the Should rows of S3's second half.

## Focus list (for the Lead)
Add the following, each under its R1 line:
* PF-4pm under R1.62
* J91-PORTAL under R1.91
* QA1074-SLOTS under R1.42
* GJ4-BOLDSIGN under R1.54
* QA1076-DOOR under R1.82
* RQ-03 and RQ-07 under GJ14

REG-REBUILD goes on your records line.

## Hand-over
Nothing is in flight in this session after this push. The next step is the tech lead's answers to the three questions above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSmmN9dRJNfGoMqodh
