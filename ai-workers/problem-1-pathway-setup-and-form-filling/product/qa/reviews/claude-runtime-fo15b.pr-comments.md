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

**Comment 5 (Hand-over)**
```
Hand-over: main merged into claude/runtime-fo15b again (a merge, no rebase, no force push), cleanly, at 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6; main's new commits touch only web pages. On that head: FO-15b 40/40, FO-15a 45/45, schema 8/8, walls 110/110, PF-21d erasure 57/57, FO-2w 19/19, FO-9b 88/88, ports events 31/31, the PF-28 sweep 51/51 on an isolated copy, graph exit 0, any 413 → 413. Fresh reviewer: Approve on 6ac20ef7e3 (0 Important). PR body and these lines committed in the records commit on top. Next step: Lead 17 opens the PR against main from this file, posts comments 1-5, marks it ready and labels it. Head: the records commit this line rides on (git log -1 origin/claude/runtime-fo15b).
```
