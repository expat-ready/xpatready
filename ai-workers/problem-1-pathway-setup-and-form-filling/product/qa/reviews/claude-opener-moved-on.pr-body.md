Title: pipeline: OPENER-MOVED-ON — the PR opener judges a branch's current head when it moved on, instead of trusting a run that may never come

**What and why.** `qa-pr-opener.sh` skipped a branch that had moved on since the push it was judging, saying "the newer push has its own run". That promise is false whenever the newer push touches no qa path: `qa-pr-trigger.yml`'s push `paths` filter compares each push with the one before, so such a push starts no trigger run and no opener run. The branch then never gets a PR.

**Seen 13 Dec:** for `claude/mergify-bug-priority`, run 49134822247 logged "no PR — the branch has moved on from 40c29a72 (now 11ec0fa8); the newer push has its own run". 11ec0fa8 changed only `.mergify.yml`, tools, a skill and `approvals.yml`, so it had no run, and the PR (https://github.com/expat-ready/xpatready/pull/6908) was opened by hand hours later.

This matters more once https://github.com/expat-ready/xpatready/pull/6910 merges, because every `/next` lane then relies on the opener. Its stopgap (push a body-file change if there is no PR 10 minutes after a push) can go once this merges.

**The fix**, in `product/tools/qa-pr-opener.sh`, a new `rejudge` function:
* On the "moved on" skip, and after the existing close-on-race, main's copy of the script (`$0`) runs again on the branch's current head, with every rule (1–4) at that commit.
* The head is fetched as data if this run's checkout predates it. The repository is public, so no credentials are needed, and a failed fetch is red, never a silent skip.
* It re-runs at most 3 times, then skips naming the newest push's run or the Lead.
* A newer run that does exist finds the PR already open and makes no duplicate (the existing rule 3).
* The push `paths` filter stays, so there are no extra runs (Lead 7's choice of option 1).

**Checks.** `check-qa-pr-opener.sh`: **85 passed, 0 failed**.
* New: the branch moved on with a later non-qa push → a draft opens from the current head; the bug-priority shape (body file, then two tools-only pushes) → one draft, titled from the body file, from the newest head; a PR already open → no duplicate.
* Changed: the old "moved on → no PR" builder case now expects the draft from the head. The race case now expects the new head to be judged (here it changes nothing: no second PR).
* **Fail step:** the same check against main 9675287ce's `qa-pr-opener.sh` fails all three cases (69 passed, 16 failed: those 3, plus 13 WORKFLOW cases that cannot resolve paths in that out-of-repo copy).

**Gate:** this is a pipeline file, so the founder merges it, after https://github.com/expat-ready/xpatready/pull/6910 (Lead 7's 09:00 IST list). Row: OPENER-MOVED-ON (Lead 7, 13 Dec 23:5x IST). There is no app code, no migration, and it costs US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
