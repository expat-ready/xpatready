Title: records: shape S3 batch 4

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3, compressed plan v2 (P-991, P-992), batch 4 of 5: moscow.csv Should rows 18-25 of my scope (CR-520 to CR-529, without the Could CR-524). Batch 1 is #6268 (section intro and conventions), batch 2 #6276, batch 3 on branch `claude/practical-ramanujan-zk2ame-b3` (no PR seen yet). This batch appends at the end of BACKLOG.md and focus-list.md, so whichever of these merges later may need `origin/main` merged in (P-270). Live AI off; US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG11-ESC | CR-520 | runtime | M | R1.121, R1.74 | AG11-MINDER (batch 3) |
| AG11-DOCCHASE | CR-521 | runtime | M | R1.63 | AG9-REQUEST (batch 3); AG18-QUIET |
| AG11-TPLMSG | CR-522 | runtime | S | R1.36, R1.45 | nothing |
| AG11-DEACT | CR-523 | runtime | S | R1.75 | nothing |
| AG12-STARTER | CR-525 | runtime | M | R1.120, R1.46 | nothing; **Q1** |
| AG12-AUTOPAGE | CR-527 | screens | M | R1.36 | AG12-STARTER, AG11-DOCCHASE |
| AG12-MONEYMSG | CR-528 | runtime | M | R1.56, R1.58 | AG12-STARTER, AG11-TPLMSG |
| AG12-GUARD | CR-529 | runtime | M | R1.45 | AG11-TPLMSG |

(CR-524 AG12-AREA is Could, outside this scope.) Each row: duplicate check with its grep, touch list, waits-on, R1 items (one focus-list line), size, a testable Done when ending "Stop after 3 tries" (LR-121), area, decision IDs quoted.

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch (run at main 39eea8c1 plus this commit).
* `tools/focus-check.py` passes briefs naming the rows: "/next runtime AG11-ESC (R1.121)", "Build R1.58 row AG12-MONEYMSG", "/next screens AG12-AUTOPAGE for R1.36", "/next runtime AG11-TPLMSG", "/next runtime AG11-DEACT": exit 0; a control brief "Build R1.999 row X" exits 1, so the list is read.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, the completion register, the 8 Dec triage, open "shape" PRs and `main`'s code at 39eea8c1. Found and resolved in the rows: **partial** the send path's published-version read and `fillFields` refusal for AG11-TPLMSG (it adds empty-is-missing and the hold); **partial** PF-29e's handover at deactivation for AG11-DEACT (it adds the later sends and creates); **partial** ADOPT-12 (S5, on main) and PF-120 for AG12-STARTER (ADOPT-12 rolls back to the firm's own versions, this row resets to ExpatReady's and adds the missing kinds); **partial** PF-20s's page on main for AG12-AUTOPAGE (ADOPT-13 moves the page, not its content); PF-121's stored switch for AG11-ESC (it adds the effect; it is the row TRK-8D-33 names, P-925); AG11-TPLMSG holds, AG12-GUARD tells the firm (split, no overlap); none for AG11-DOCCHASE and AG12-MONEYMSG (the SaaS billing of firms is a different thing).

**Amendments to batch 2 (#6276), recorded here because #6276 is queued and takes no push (hook B193):** (a) AG7-IMPORTCASE narrows to release binding (AG-7-63 rules 2, 3, 8), imported values as proposals and the "Verify imported values" list, because S4's merged AG18-QUIET, AG18-DATES and AG18-START (#6269) own the Not started state, key dates and Start; (b) AG1-LEAVER's clause "automation tasks meant for them are created unassigned (AG-1-47)" is built by AG11-DEACT. Batch 5 edits both rows in place once #6276 is on main.

## Founder steps
None in batch 4.

## Questions for the tech lead
1. **AG12-STARTER and PF-19c part 2.** The money and amendment starter kinds need template record types beyond lead (client, case, invoice), which is part of PF-19c part 2 (not built). Recommendation: AG12-STARTER adds only the record types its ten kinds need; PF-19c part 2 keeps the rest (clients and cases list, history). The alternative is to wait on PF-19c part 2, which holds AG12-MONEYMSG and AG12-AUTOPAGE too.
2. **AG11-ESC leaves out "Needs you overdue after 2 working days" (AG-11-49 (2))**, because Needs you is the AI layer, which is Later (P-960 (2)). Recommendation: accept; the deadline escalation is the part R1.121's switch promises (P-925).
3. **AG11-TPLMSG holds a send whose value is empty**, where today it sends a blank. This changes what clients receive. Recommendation: accept (AG-11-109: "never sent with a blank"); the outbox shows the reason and AG12-GUARD tells the firm.

## Notes
* Wording of every new message is **Sample** (P-170: no counsel or immigration expert has written it). AG11-DOCCHASE's cadence (5, then every 7, at most 4; the firm may set 1-30 days and 1-10 reminders) is the requirement's own default (AG-11-76), not an immigration value.
* Sizes re-set at shaping: AG12-STARTER S → M (record types for the money kinds), AG12-MONEYMSG S → M (six messages and their stop rules); each row gives the reason.
* Remaining after this: batch 5 (9 rows: AG13-DATEDTASK, AG15-VIS, AG15-WORK, AG15-BEHALF, AG15-EMAIL, AG15-FILINGS, AG16-NUMBERING, AG16-VIEW, AG18-CASE) goes in two PRs of at most 8.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqjVa5rurwZKLsftnR
