# Brief CORP-GOLDEN, then FILM-2-FIRM: Film 2's employer story in its own Sample firm (cloud builder lane; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: runtime (golden Sample data). Film 2: P-1108 (Film 2 keeps the LMIA steps, R1.98, GJ7), P-1040 (corporate slice in Release 1), P-1041, P-1019 (fictional names, Sample flag kept in the data; recording mode hides the label on screen). Item R1.80. Rows: CORP-GOLDEN and FILM-2-FIRM (BACKLOG on origin/main lines 2251 and 2304).

**Source:** CORP-GOLDEN: one Sample employer (a Company client) with one LMIA file whose two positions are CASE_LINKED to two worker permit cases (case link WORKER_PERMIT). Everything is labelled Sample, names are fictional, and the Film 1 story is unchanged (Film 1 shows no corporate). FILM-2-FIRM: the employer story sits in a **second Sample firm on a corporate plan**, so Film 1's firm shows no Corporate menu. Names: never a real company. Check each name against the Canada business registry search page and quote the "no match" with the date (as row IR-2e asks).

**Start condition:** now, from origin/main. #7351 and GOLDEN-PRIYA-WON are done (QA-1362 is closed in the qa/BUGS.md header), which is why CORP-GOLDEN can start.

**Files (this lane only):** `samples/finished-story.json`, `samples/employer-cases.json`, `tools/demo-golden.sh`, the golden loader it calls, and new checks. **Never** touch `web/src/**` screens. Never touch `api/src/demo/finished-story.ts` or the `demo-golden.sh` wording rows QA-1116 and QA-1190 (bug batch HOLD-3, after you), unless the loader needs a data hook: if so, say so in the PR body. IR-2e (renaming the "(Sample)" employers) comes **after** you, on the same files: do not do it here.

**Duplicate check first:** search open PRs and branches for `finished-story.json`, `employer-cases.json`, `demo-golden.sh`, "CORP-GOLDEN", "FILM-2-FIRM" and "IR-2e". Report an overlap as a "Question for the tech lead" PR comment.

**Do, one PR at a time:**
1. PR 1, CORP-GOLDEN (branch `claude/runtime-corp-golden`): the employer, its LMIA file, the two positions and the two linked worker cases. Add a check that finds the employer with exactly two linked worker cases.
2. PR 2, FILM-2-FIRM (branch `claude/runtime-film-2-firm`, after PR 1 is labelled): move the employer story to a second Sample firm on a corporate plan. `demo-golden.sh` builds both firms.
Breaker: yes for PR 2 (a second firm and plan: permissions and data). This is data only: no schema change. If one is needed, stop and ask.

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** PR 1: `demo-golden.sh` passes in both validated-folder states; the link check passes; CI is green; and a reviewer Approve is on the head. PR 2: `demo-golden.sh` builds both firms; Film 1's firm shows no Corporate menu; the second firm's Owner sees the employer page with its LMIA case (a browser check); the breaker has no open Must; CI is green; and a reviewer Approve is on the head. Target: PR 1 Sat 19, PR 2 Mon 21. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.
