**What and why.** QA-808 (Bug, Major; R1.48 "Each message shows Sent, Delivered, Bounced or Failed" + R1.29 "merge keeps both histories"; founder A543, 1 Dec: "a merge keeps message and bounce history"). A visitor who books twice with one email whose first confirmation hard-bounced gets a second `fo_person`, which FO-9b's automatic merge at arrival merges into the first. The second confirmation is stopped (`msg_outbox` SUPPRESSED, "SUPPRESSED: HARD_BOUNCE") but stays on the merged-away person by design (`front-office/duplicates/merge/columns.ts`: `msg_outbox.subject_id` STAYS, "a reader follows merged_into_id to the survivor"). The Messages box read only the lead's own person, so staff never saw the stopped email. Brief: the founder desk for Lead 12, 1 Dec (recovery lever 1).

**Explainer** (LR-141)
What changed: the Messages box of a lead and of a person now lists the messages of that person and of every person merged into them, so after a merge at arrival the bounced first email and the stopped second one both show on the record staff open ("Bounced", and "Not sent: an earlier email to this address bounced").
Why: a merge keeps message and bounce history (A543); the message rows stay where they were sent, and the read follows the merge.
What could break: who sees which messages. The read starts from a lead or person the viewer may already see (unchanged rule) and only adds people merged into that person, in the same firm; a merged-away person read directly still reads only its own; a case party is unchanged.

**Plan (as built).** `platform/messages/staff-routes.ts`: `mergedLineage(db, firmId, personId)` = the person plus every `fo_person` whose `merged_into_id` chain leads to it (breadth-first, `firmScope`, a seen set, at most `MERGE_DEPTH` 20 levels); `list()` reads `msg_outbox` with `subjectId: { in: subjects }` for a LEAD (its person) or FO_PERSON; CASE_PARTY reads its own id as before. No row is moved or copied (no migration, no change to the merge), so an Undo, which clears `merged_into_id`, makes each person read only its own messages again.

**Checks and results** (this copy, head 0a455a10d)
- `tests/check_qa808_merged_messages.ts` on an isolated copy (`zsh studio/tools/isolated.sh q808 4476 start --ttl 30 PLATFORM_IDENTITY=local && trap '… stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa808_merged_messages.ts q808 4476`, port 4476, never :4400): **13 passed, 0 failed, exit 0**. It books twice by screens on `/book/sample-firm` with the local adapter's hard-bounce address, then: S1 the survivor's lead page at 1440 px shows Bounced and "Not sent: an earlier email to this address bounced", exactly the two messages once each; S2 `GET /api/platform/messages` for each lead (LEAD) and the survivor (FO_PERSON) returns both, BOUNCED and SUPPRESSED with its reason; the stopped row still names the merged-away person (nothing moved); the merged-away person read directly never reads the survivor's messages; S3 an unrelated person reads none; `mergedLineage` follows a merge of a merge and never crosses firms.
- Touched suites, each `tsx --tsconfig api/tsconfig.json tests/check_<x>.ts`, **exit 0, 0 failed**: pf19b3_delivery 24 · pf19b_mail 29 · fo9b_merge 88 · fo9b_auto_merge 39 · fo9b_review 82. `check_pf19b3_panel_browser.ts` on an isolated copy: exit 0.
- qa's `tests/qa/check_qa_r148_bounce_seen.ts` on an isolated copy: its "B1 (Major) by screens" now **passes** (it failed on main). Its "B1 data" line ("the stopped message is filed under a person who has a lead") still fails by design: this fix reads through the merge instead of moving rows (the brief allows either; `msg_outbox.subject_id` STAYS). B2 and B4 are separate findings, not in this PR.
- `typecheck.mjs`: 15 known, 0 new, PASS. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 415 → 415. `module-cards.py pr`: PASS.

**Before and after:** before, the survivor's lead page Messages box showed only "Bounced"; after, it shows "Bounced" and "Not sent: an earlier email to this address bounced" (S1's text in the check log). No layout change.

**On the demo:** book twice on `/book/sample-firm` with `bounce.sample@example.com`, then open the lead in Front office › Leads: its Messages box shows both emails.

**Cost:** US$0. Live AI off.

**Review round 1** (fresh Opus reviewer at 0a455a10d; `screens/QA-808/review.md`, `journey-test-reviewer-2026-12-01.md`): **Approve**, 0 Important, 2 Nits, 0 Pre-existing. The reviewer re-ran the check on its own copy (13/13, exit 0) and walked the survivor's lead page at 400, 1024 and 1440 px (no sideways scroll, no errors, axe WCAG 2.2 A/AA 0 violations); journey score 8.5/10. Firm walls, visibility (unchanged, before the lineage), paging with `in`, Undo and the case side checked. Nits, answered here, not pushed (a Nit starts no push; carried to the next change in this file):
- N1: `mergedLineage` repeats `person-export/service.ts` `lineageOf` (one query per level, stops quietly at 20; the export's is one query that throws past 200). Recommend one shared helper next to `livePersonId` in `front-office/duplicates/merge/follow.ts`, as a follow-up.
- N2: two test lines prove little (the MERGE_DEPTH constant check; "another firm's id reads nothing" passes because the helper echoes its start id). Recommend tightening them with N1.

**Named gaps:**
- Unsubscribe after a merge (reviewer, from the code, not run): `channels/email/unsubscribe.ts:88-92` records a withdrawal on the clicked email's own person; a click on an older email of a merged-away person may leave the survivor subscribed to marketing (R1.29, AG-2-83 rule 8). Recommend an X-row to confirm.
- Erasure (reviewer, from the code): `front-office/erase/eraser.ts:85-87` counts message addresses of the erased person only, not of people merged into it: the PF-21 owner's call.
- qa's "B1 data" wording expects the row to move; with A543 met by the read, recommend qa rewords it to "the survivor's Messages box shows it".
- There is no person page with a Messages box on main (the panel is mounted on the lead page only); the person read is proven by the API.
- Other readers of `msg_outbox` by subject (none on the staff screens today) should follow the same lineage if one is added.

**Questions:** none.

Done when: `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa808_merged_messages.ts q808 4476` exits 0 on an isolated copy (Bounced and Suppressed in the survivor's Messages box, on the lead page by screen and on LEAD and FO_PERSON by API, with fail cases); the existing R1.48 and FO-9b suites stay green; Opus reviewer Approve; stop after 3 tries on the same test and ask the tech lead.
Mutation: the merged-ids clause dropped in staff-routes.ts list() (`subjectId: s.id`) -> tests/check_qa808_merged_messages.ts fails (exit 1)

Rules settled: A543 (founder, 1 Dec: a merge keeps message and bounce history); `columns.ts` msg_outbox.subject_id STAYS ("a reader follows merged_into_id to the survivor", FO-9b part 1); R1.48 clause 1 and R1.29 as qa reads them in `qa/reports/2026-12-01-capability-R1.48.md`.

Duplicate check: read origin/main fc843ff32 (1 Dec); searched `qa/BUGS.md` (QA-808 Open, this row), open PRs' titles and files (72 open; none touches `platform/messages/staff-routes.ts`, the Messages panel or QA-808), main's history of `staff-routes.ts`. Found none.

Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5GX5fo2FKz1bRjPy7
