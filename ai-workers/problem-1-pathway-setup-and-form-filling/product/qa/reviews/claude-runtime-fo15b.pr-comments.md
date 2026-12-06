# FO-15b — PR comments for Lead 17

The cloud lane cannot open the PR (GitHub GraphQL answers 403 from cloud sessions; `gh api` is not used, P-892). Lead 17 opens it.

**Steps**
1. Open the PR: head `claude/runtime-fo15b`, base `main`, as a draft. Title: `runtime: FO-15b — the lead's assessment API on EligibilityPort`. Body: `product/qa/reviews/claude-runtime-fo15b.pr-body.md` (`pr-body-check.py` exit 0).
2. Post each line below as its own PR comment, in this order.
3. Mark the PR ready, then add the label `review: approved`.
4. The Fresh reviewer line names 6ac20ef7e3 (main merged in). The one commit after it holds only these two records files and the fresh review's section in `screens/FO-15b/review.md`, no code. If any other commit follows (other than a pure merge of main), ask for a new review.

**Comment 1 (round 1; reviewer Changes, breaker Changes)**
```
Reviewer: Changes 562eacfb2b39a229fe5002560e023c8ead5580d5
```

**Comment 2 (round 2; reviewer Approve, breaker Approve)**
```
Reviewer: Approve ecab753db0308ceeeb995b62d81b2a1c7a05a33b
```

**Comment 3 (fresh reviewer on the whole head, REVIEW.md §6; 0 Important, 3 Nits, 1 Pre-existing)**
```
Fresh reviewer: Approve 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6
```

**Comment 4**
```
Question for the tech lead: FO-15b questions 4–6 are in the PR body (prospect.won's stored assessment after erasure; writes on a merged-away record; an input snapshot per run and pinned re-runs, from the fresh reviewer). Each carries my recommendation; 4 and 5 were accepted by Lead 14 as follow-up rows.
```

**Comment 5 (Hand-over, posted on #4932)**: superseded by comment 7.

**Comment 6 (round 2 after the fresh reviewer, diff 6ac20ef7e3..2ec928702e; 0 Important, 0 Nit). Fixes CI red on C3.10, QA-182, from Lead 18's comment**
```
Reviewer: Approve 2ec928702e73559c199182dbfcdaa8b5a03075b1
```

**Comment 7 (Hand-over)**
```
Hand-over: CI was red on C3.10 (QA-182): the 400 message for a bad fact key said "the canonical answer key" (api/src/front-office/assessment/service.ts:181); it now says "an answer key" (2ec928702e). C3.10's message scan (part 2, run alone without the database): 1 hit before, 0 after; check_fo15b_assessment_api 40/40. Reviewer: Approve 2ec928702e73559c199182dbfcdaa8b5a03075b1 (diff-only round 2 after the fresh reviewer). The commit after it holds only the records (this file, the PR body, review.md's round-2 section), no code. Next step: post comments 6 and 7 on #4932, then the label once CI is green. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 8 (pr-suites part 7, `check_qa808_merged_messages.ts`, from the desk for Lead 18): not reproduced; no code change**
```
QA-808 check (check_qa808_merged_messages.ts) on isolated copies, run as its usage line says (isolated.sh q808 4476 start PLATFORM_IDENTITY=local; tsx --tsconfig studio/api/tsconfig.json …):
- main 3e561a1b57: 13/13 passed, exit 0
- this PR's head 128c5c8c5d: 13/13 passed, exit 0
- head merged with main 3e561a1b57 (what CI tests; local merge, not pushed): 3 runs, 13/13 each, exit 0
In every run: "setup: the second confirmation is stopped (SUPPRESSED) and is filed on a person merged at arrival" PASS, and the merged-away person reads 200 with its own SUPPRESSED id. CI's failure (merged-away person 200 with ids [], the setup row BOUNCED) is the shape of the second booking's confirmation being sent before the first one's bounce suppressed the address, or before the arrival merge filed it: a timing race, as in 683337f605 ("the check waits until the second confirmation is stopped and its person merged (race in merge batch #4540's first try)"). This PR changes no file under platform/messages, booking, the arrival merge or people (git diff --stat origin/main...HEAD on those paths: empty); its prospects.ts change runs only on a win, its eraser change only in a claimed erasure. Question for the tech lead: re-run pr-suites part 7 alone (no code cause); if it fails again, I recommend a qa row on QA-808's wait (the check waits for SUPPRESSED, not for the bounce's suppression before booking twice), with the run link.
```

**Reviewer line:** none new. No code changed after `Reviewer: Approve 2ec928702e73559c199182dbfcdaa8b5a03075b1`; the commits after it are records only. A diff-only review of records would be the fresh count's third round, which needs the Lead's `Lead allows round 3:` line (REVIEW.md §6), so none was run.

**Comment 9 (Hand-over)**
```
Hand-over: pr-suites part 7's QA-808 failure does not reproduce: main, this head and head+main (3 runs) each pass 13/13 on isolated copies; this PR touches no message, booking or merge file. No code change; Reviewer: Approve 2ec928702e73559c199182dbfcdaa8b5a03075b1 still names the last code commit (the commits after it are records only). Next step: re-run part 7 alone; if it is red again, the run link goes to qa for QA-808's wait. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 10 (Lead 23's ask, 5 Dec: merge origin/main for the 24-part pr-suites): stopped on a conflict; nothing merged**
```
Question for the tech lead: merging origin/main (a4d2ec285c) into claude/runtime-fo15b conflicts in 2 files, both PF-28's exception list:
- prototype/studio/tests/pf28-allow-list.json: this PR adds "POST /api/front-office/people/:personId/assessment/:aid/review missing" (FO-15b); main's PF-4pw (#4572) adds six portal-access lines (invite, resend, reinvite, unsuspend, revoke, sessions/end) at the same place.
- prototype/studio/tests/check_pf28_inputs.ts: EXCEPTIONS_CEILING: this PR 25 → 26, main 25 → 31.
Per /next §5.2 I listed the files, changed nothing (merge aborted, branch unchanged at its last pushed head) and ask. I recommend the union: keep all seven lines (main's six, then FO-15b's one) and EXCEPTIONS_CEILING = 32 with a comment "FO-15b: … review missing joins the exceptions (31 → 32)" before main's PF-4pw note; then the PF-28 sweep on an isolated copy must read 32 exceptions. That merge commit is no longer a pure merge of main (it edits a PR file), so it needs a diff-only review of the resolution; Lead's line for it, please: "resolve as union, 32" (or another ruling).
```

**Comment 11 (Hand-over)**
```
Hand-over: the merge of origin/main (a4d2ec285c) for the 24-part pr-suites stopped on a conflict in the PF-28 exception list (pf28-allow-list.json, check_pf28_inputs.ts: FO-15b's review line vs PF-4pw's six portal lines; ceilings 26 vs 31). Nothing merged, no code changed; the branch is at its last pushed head plus this records commit. Next step: the Lead rules on the resolution (recommended: union, ceiling 32); then merge, PF-28 sweep on an isolated copy, a diff-only review of the resolution, push, and the new pr-suites run. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 12 (Lead 23's allowed round: the merge resolution only; 0 Important, 0 Nit, 0 Pre-existing; the reviewer re-ran PF-28 itself on :4488, 51/51)**
```
Reviewer: Approve 5920736c631c3e3d654ab55b6da8e67550546c7d
```
Not posted by the lane: `tools/lane-rest-guard.py` (P-911) refuses gate lines ("Reviewer:") from lane comments, so the Lead posts this one.

**Comment 13 (Hand-over)**
```
Hand-over: origin/main (7b671f0aec) merged into claude/runtime-fo15b at 5920736c631c3e3d654ab55b6da8e67550546c7d with Lead 23's ruling on comment 10: the PF-28 exceptions are the union (FO-15b's assessment review line plus PF-4pw's six portal lines) and EXCEPTIONS_CEILING = 32; nothing else was hand-edited (the merge differs from git's own automatic merge only in those two files). On that head: check_pf28_inputs 51/51 on an isolated copy (:4487, exceptions 32; the reviewer's own re-run on :4488 51/51), check_fo15b_assessment_api 40/40. Reviewer: Approve on 5920736c63 (diff-only, the resolution; comment 12, for the Lead to post: the lane guard refuses gate lines). The one commit after it holds only records (this file, review.md's resolution section). Next step: the new 24-part pr-suites on this push; green → the Lead posts comment 12 and re-reads the head; a part failing (not a timeout) → a Question for the tech lead with the run link. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 14 (Lead 23's allowed round: the migration re-stamp only, diff bd4552b06c..0f94703684; 0 Important, 0 Nit, 0 Pre-existing). Supersedes comment 12 for the head**
```
Reviewer: Approve 0f94703684e79b080c00748a254d8d95a4745248
```
For the Lead to post (the lane guard refuses gate lines).

**Comment 15 (Hand-over)**
```
Hand-over: FO-15b's migration re-stamped 20261204120000 → 20261205021806_shared__fo15b_assessment_erasure (after main's newest, 20261204190000_audit__aud1c_chain_check) at 0f94703684e79b080c00748a254d8d95a4745248: a pure folder rename (migration.sql 100% identical), the old stamp replaced in rollback.sql (path comment and _prisma_migrations DELETE), the suite's NEW constant, one eraser.ts comment and the PR body; nothing else. migration-slots.py check origin/main..0f94703684: PASS (on the old head bd4552b06c: REFUSED, the "fast" failure of #4948, #4949, #4964); check_fo15b_assessment_api 40/40 (builder's and reviewer's runs). Reviewer: Approve 0f94703684 (comment 14, for the Lead to post). The one commit after it holds only records (this file, review.md's re-stamp section). Next step: the Lead posts comment 14; pr-suites (24 parts) runs on this push. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 16 (Lead 26: #4932 left the queue at 05:52 UTC, "conflict with base branch"; diff-only review of the merge and re-stamp, 3298bd3a22..1d9676c7b3; 0 Important, 0 Nit, 0 Pre-existing). Supersedes comment 14 for the head. For the Lead to post (gate line)**
```
Reviewer: Approve 1d9676c7b335349fee372dc3a3c96e3159df3f63
```

**Comment 17 (evidence)**
```
Merge of origin/main (be8b6bc39a) and migration re-stamp (1d9676c7b3) for #4932's "conflict with base branch":
- Conflict: one hunk in api/src/front-office/erase/eraser.ts KEPT_SQL. Resolved as main's PF-21m MAIL_CLASS query whole, with FO-15a's assessment_not_yet_erasable dropped (FO-15b erases those tables in INSERT_ONLY_SQL and counts them in insert_only_records). The merged eraser differs from main by exactly FO-15b's own eraser change; every other file is git's clean automatic merge.
- Re-stamp: main's newest migration became 20261205060000_cases__csw3_reset_other_firms, so FO-15b's folder moved 20261205021806 → 20261205060043_shared__fo15b_assessment_erasure (pure rename; references in rollback.sql, the suite's NEW constant, one eraser comment, the PR body). migration-slots.py check origin/main..1d9676c7b3: PASS.
- On 1d9676c7b3, each exit 0: check_fo15b_assessment_api 40/40, check_fo15a_assessment_schema 45/45, check_pf21d_fo_eraser 75/75, check_pf21d_erasure 41/41, check_prisma_schema 8/8, check_fo2w_won_event 19/19, check_fo9b_merge 88/88, check_pf28_inputs 51/51 on a fresh isolated copy (:4487, started and stopped in the same command); typecheck.mjs no new errors (15 known). Reviewer re-ran slots, pf21d_fo_eraser 75/75 and fo15b 40/40. Live AI off, US$0.
```

**Comment 18 (Hand-over)**
```
Hand-over: #4932 merged with origin/main at be8b6bc39a (one eraser.ts conflict: main's PF-21m mail class kept, FO-15a's assessment_not_yet_erasable dropped as FO-15b replaces it) and the migration re-stamped to 20261205060043 at 1d9676c7b335349fee372dc3a3c96e3159df3f63; suites green (comment 17); Reviewer: Approve 1d9676c7b3 (comment 16, for the Lead to post). The one commit after it holds only records (this file, review.md's section). No ready, label or merge from the lane. Next step: the Lead posts comments 16 and 17 and re-queues; if main gains a newer migration first, the folder is re-stamped again. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 19 (Lead 26, 13:3x IST: #4932 dirty again; merge only, 0 Important, 0 Nit, 0 Pre-existing). Supersedes comment 16 for the head. For the Lead to post (gate line)**
```
Reviewer: Approve 00b3dd9952264f7233871de301078747f7e3db32
```

**Comment 20 (evidence)**
```
Merge of origin/main (1921de5949) at 00b3dd9952 for #4932's conflict in tests/pf28-allow-list.json and tests/check_pf28_inputs.ts: the allow-list is the union (main's FO-12b/c four lines: recipe on, off, step edit, Message many cancel; plus FO-15b's assessment review line) and EXCEPTIONS_CEILING = 36 (main's 35 + FO-15b's 1); hand edits only in those two files, every other file is git's automatic merge. Main's newest migration is still 20261205060000, so no re-stamp: migration-slots.py check origin/main..00b3dd9952 PASS (20261205060043_shared__fo15b_assessment_erasure). check_pf28_inputs 51/51 on a fresh isolated copy (:4487, started and stopped in the same command, exceptions 36); check_fo15b_assessment_api 40/40. Live AI off, US$0.
```

**Comment 21 (Hand-over)**
```
Hand-over: #4932 merged with origin/main at 00b3dd9952264f7233871de301078747f7e3db32 (PF-28 allow-list union, ceiling 36; no re-stamp needed); evidence in comment 20; Reviewer: Approve 00b3dd9952 (comment 19, for the Lead to post). The one commit after it holds only records (this file, review.md's section). No ready, label or merge from the lane. Next step: the Lead posts comments 19 and 20; if main gains a newer migration or another PF-28 line first, merge again (re-stamp after main's newest). Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 22 (Lead 29, 16:5x IST: #4932 left the queue; batch run 47506415435 failed `fast` on migration slots). For the Lead to post: "Batch failures covered:" is a gate line the lane guard refuses**
```
Batch failures covered: fast (migration slot) in run 47506415435
```

**Comment 23 (evidence)**
```
origin/main merged at 3509237302 (clean, no conflict). Main's newest migration became 20261205060400_shared__fo3s1_calendar, so FO-15b's folder moved 20261205060043 → 20261205111713_shared__fo15b_assessment_erasure at 10cf57732d05e5cd6c875c180445f432c14928b0 (pure rename, migration.sql identical; the stamp replaced in rollback.sql, the suite's NEW constant, one eraser.ts comment and the PR body; migration.sql's header names no stamp). migration-slots.py check origin/main..HEAD: PASS, and with --batch: PASS. On 10cf57732d, each exit 0: check_fo15b_assessment_api 40/40, check_fo15a_assessment_schema 45/45, check_pf21d_fo_eraser 75/75, check_prisma_schema 8/8, check_pf28_inputs 51/51 on an isolated copy (:4487, started and stopped in the same command). Live AI off, US$0. No review round was run on the rename (not asked); the last reviewed head is 00b3dd9952 (comment 19).
```

**Comment 24 (Hand-over)**
```
Hand-over: #4932: origin/main merged (3509237302) and the migration re-stamped to 20261205111713 at 10cf57732d05e5cd6c875c180445f432c14928b0 after batch run 47506415435's `fast` failure; slots PASS, suites green (comment 23). Staged for the Lead: comment 22's "Batch failures covered" line (gate line). The one commit after 10cf57732d holds only this file. No ready, label or merge from the lane. Next step: the Lead posts comments 22 and 23 (and decides whether the rename needs a diff-only round, as on 0f94703684 and 1d9676c7b3); if main gains a newer migration first, re-stamp again. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```

**Comment 25 (Lead 29, 18:2x IST: the one-line conflict note)**
```
Conflict with main (b12697b1cf): one hunk in api/src/front-office/erase/eraser.ts KEPT_SQL (main's PF-26u unmatched-mail count vs FO-15b's removal of FO-15a's assessment_not_yet_erasable): main's PF-26u query kept whole, assessment_not_yet_erasable dropped (FO-15b erases those tables); migration re-stamped to 20261205130010 (main's newest 20261205060800), slots PASS; on ce573868ad FO-15b 40/40, FO-15a 45/45, eraser 84/84 and 41/41, schema 8/8, PF-28 51/51 on an isolated copy, typecheck no new errors.
```

**Comment 26 (Hand-over)**
```
Hand-over: #4932 merged with origin/main at b12697b1cf (eraser.ts conflict resolved as in 1d9676c7b3: main's mail count whole, FO-15a's assessment_not_yet_erasable dropped) and re-stamped to 20261205130010 at ce573868adab34f62271a47629322454718a9aab; suites green (comment 25). No review round run on this merge (not asked; last reviewed head 00b3dd9952, comment 19). No ready, label or merge from the lane. Next step: the Lead posts comment 25 and re-queues; if main gains a newer migration first, re-stamp again. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```
