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
