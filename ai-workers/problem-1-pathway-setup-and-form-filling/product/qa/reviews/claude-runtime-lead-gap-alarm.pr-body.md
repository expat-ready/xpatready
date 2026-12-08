Title: PIPE-247e: off-Mac Lead-gap alarm on GitHub (pages the founder), lead skill ~70% hand-over

Pipeline path (a new workflow and two skill files): **the founder merges** (P-214, P-973). No migration, no app code, no shared contract.

## Safety-check refusal (quoted, not routed around)
The runtime copy's Stop check refused these files after commit 184d97cf3:
> Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead: .claude/skills/enforcer/SKILL.md .claude/skills/lead/SKILL.md .github/workflows/lead-gap-test.yml .github/workflows/lead-gap.yml ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py

It also named "TOO BIG (10 KB > 10 KB): .claude/skills/lead/SKILL.md" (P-756) and the prefix 'PIPE-' missing from GLOSSARY.md (LR-090).

So the branch now holds **only the proposal**: `product/qa/reviews/claude-runtime-lead-gap-alarm.proposed-diff.md`, the whole built change as one diff: first built and tested at 184d97cf31baf55ba1860370a9ea7f1bf1501a75, then with every review round's fixes in a scratch copy of main (self-test 28/28 now; 24 at round 2); and `git apply --check` passes on main 61972a74c. Everything below describes that diff. **Question for the tech lead:** apply it in your copy (or a founder-merged pipeline PR) with `git apply`. When you do:
- trim the lead skill under 10 KB: the new hand-over line pushes it over;
- add the `PIPE-` row to GLOSSARY.md.

## What and why
PIPE-247e (P-973 (e), founder via Founder desk 17, 9 Dec ~05:0x IST, "Yes, build all five now"). Row, word for word: "An off-Mac Lead-gap alarm (GitHub scheduled workflow; lead-gap.yml was deleted, the Enforcer skill still names it); remove duplicate Enforcer scheduled tasks (five exist: keep one); Lead hand-over at ~70% with leaner checks".

The 3 Dec switch (1c18d1a69f) deleted `lead-gap.yml`, but the Mac still pushes both stamps (`lead/check-stamp` 09 Dec 04:43 IST, `enforcer/stamp` 04:57 IST when checked), so nothing on GitHub has been judging them since then. This PR:
- **`.github/workflows/lead-gap.yml`** (main's copy; schedule `*/10` + `workflow_dispatch`): runs `product/tools/lead-gap.py run`. A stamp over its limit (repository variables `LEAD_GAP_MAX` / `ENFORCER_GAP_MAX`, default 45 min: a 30-min check plus up to 15 min of scheduler offset (G-7), and the Enforcer skill's "45 min"), or a missing, unreadable or future stamp, is a gap.
- **The page:** one open issue labelled `lead-gap` that mentions `@` + the repository variable `LEAD_GAP_PAGE`, so the founder's login is never written in a file. GitHub delivers a mention to GitHub Mobile and the inbox. While the gap lasts, one reminder comment per 60 min; when both stamps are fresh again, a "recovered" comment and the issue closes. The old commit status `lead-check-gap` on main's tip is kept. There is no email: the run never fails (A455).
- **Drill:** `workflow_dispatch` with `test_gap: true` judges both stamps as 999 min old and sends a `[TEST]` page. No status is set on main, and the next scheduled run closes it as recovered.
- **`.github/workflows/lead-gap-test.yml`** (pull_request on these three files, read-only token): the decision table (with both stamp readers on fixtures), a dry run of the test gap (which must set no status on main), and a dry run that reads both real stamps from GitHub.
- **Enforcer skill**: names the restored `lead-gap.yml` and how it pages.
- **Lead skill**: "At ~70% context or 200k past your start read, whichever is first (P-973 (e), P-446; leaner checks: `lead-watch.sh lite`), refresh …" (the hand-over sentence).
- **Not this lane:** removing the duplicate Enforcer scheduled tasks is a Mac step for the desk (brief). The Done when's "exactly one Enforcer task enabled" is owed by the desk.

## Plan
One PR: script with a self-test, the scheduled workflow, its PR test workflow, two one-line skill edits.

## Done when
- The alarm fires on a test gap with no Mac: `lead-gap-test.yml`, on the PR that applies the proposed diff (this branch carries no workflow file after the refusal), passes on a GitHub runner `lead-gap.py --self-test`. Its cases: a 46-min Lead stamp, a 50-min Enforcer stamp, a missing stamp, a stamp 6 or 10 min in the future and the 999-min test gap → `open`; 30 s ahead (clock skew) → fresh; paged 20 min ago → `wait`; 60 min → `remind`; fresh → `close`; both stamp readers on fixtures in the formats lead-stamp.sh and enforcer.sh write; the alarm's open issue is found by creator and title even when GitHub dropped its label (a stub listing), so a gap never opens a second issue; a bot reminder 20 min ago gives `wait` and only a person's "still no" comment gives `remind` (the hourly reminder, stub comments). The same job's dry run of `--test-gap` (synthetic stamps) prints `verdict  GAP · action open`, and a second dry run reads both real stamps from GitHub (no "no stamp could be read"). After merge, one dispatch with `test_gap: true` sends the real `[TEST]` page (founder or Lead: a lane's `POST actions/*` is refused).
- Exactly one Enforcer task enabled: the desk's Mac step, not this PR.
- The lead skill states the 70% rule: `grep -n "~70% context" .claude/skills/lead/SKILL.md` finds the line.
- Mutation below fails the test.
- stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- `python3 -I product/tools/lead-gap.py --self-test`: exit 0, 28 PASS 0 FAIL (15 at round 1, 24 at round 2, 26 at the first fresh review)
- `lead-gap.py run --dry-run` against the real repository: exit 0, `verdict  ok · action none` (Lead 16 min, Enforcer 4 min); with `--test-gap` and `LEAD_GAP_PAGE=someone`: `verdict  GAP · action open`, would POST `/issues` "[TEST] Lead-gap alarm: …" with "@someone", no status
- `write-token.py`: exit 0 (22 workflows, 0 findings: the write job is schedule/dispatch only, main's copy)
- `check-workflow-security.sh`: exit 0 (24 passed: action SHA-pinned)
- actionlint: not installed here; `workflow-lint.yml` runs it on the PR
- run-suites / graph / count-any: no studio file changed (nothing selected)

## Mutation
Current proposal (28 cases): reminder timing, `"still no" in` → `"zzz" in`: 1 FAIL, exit 1; `last = max(...)` → `pass`: 1 FAIL, exit 1. skew guard removed (`> SKEW` → `> 10**9`): 2 FAIL, exit 1. Issue listing back on the label (`creator=…` → `labels=lead-gap`): 1 FAIL ("open issue without its label is found"), exit 1. `>` → `>=` in `judge()`: 1 FAIL, exit 1.
Round 1 (15 cases): `judge()`'s `if age > limit` → `>=`: self-test exit 1, "both at the limit" FAIL (14/15). Restored: exit 0, 15/15.

## Explainer
When the tech lead's 30-minute check stops (the Mac sleeps, a session dies, the context fills up), nobody noticed until morning, because the alarm that used to watch for it was deleted on 3 Dec. Now GitHub watches by itself, every 10 minutes: if the Lead's or the Enforcer's last check is over 45 minutes old, it opens an issue that mentions the founder, so the phone buzzes. It reminds every hour and closes itself when checks resume. The lead's instructions now also say to hand over to the standby at about 70% context.

## Duplicate check
Duplicate check: searched BACKLOG.md (records branch lead/2026-12-08) and history/BACKLOG-done-*.md ("lead-gap", "gap alarm", "PIPE-247"), open PRs ("lead-gap", "PIPE-247"), main's code (`.github/workflows`: no lead-gap; `lead-stamp.sh` and `lead-watch*.sh` still name it) and qa/BUGS.md; none.

## On the demo
Nothing changes on :4400.

## Cost and context
US$0: no model call, live AI off; Actions minutes only (one short job per 10 min). Context: about 30% of this lane's window.

## Founder settings steps (after merge)
1. Repository variable `LEAD_GAP_PAGE` = your GitHub login (Settings, Secrets and variables, Actions, Variables). Without it the issue reaches only the repository's watchers.
2. GitHub Mobile: notifications for mentions on.
3. Actions, lead-gap, Run workflow, `test_gap` ticked: the `[TEST]` issue arrives with no Mac involved.

## Review
- Round 1 (fresh Opus reviewer, 184d97cf3): Changes, 3 Important, 3 Nit (`product/screens/PIPE-247e/review.md`). I1 a stamp 1 s ahead of the runner's clock paged (floor division): fixed in the proposed diff (300 s skew, as enforcer.sh; tests for 30 s and 10 min ahead). I2 the test never ran the stamp readers: fixed (pure `parse_lead`/`parse_enforcer` with fixture cases, plus a real-reader dry run in lead-gap-test.yml; claim reworded). I3 reminder timing read only the first 100 comments: fixed (`comments?since=` the last two reminder windows). Nit 4: the issue filter also matches the title "Lead-gap alarm" (the label stays; the `[TEST]` dispatch after merge proves it is created). Nit 5 (lead-stamp.sh / lead-watch.sh comments still say 20 min): left, the Lead's files. Nit 6: the issue body now says "a check stamp is late (the Lead's check, the Enforcer's run, or both)".
- Round 2 (fresh Opus reviewer, diff-only p.diff → p2.diff, at 1ba538f53): Approve, 0 Important, 1 Nit (this body still described round 1 in four places: fixed in the next commit). I1-I3 fixed; Nit 4 left open (the `[TEST]` dispatch after merge shows the label exists); Nit 6 addressed.

- Fresh reviewer (whole head f6c3792d7, REVIEW.md §6, after round 3's verdict could not be posted without a `Lead allows round 3:` line): Changes, 1 Important, 2 Nit. I1 (the duplicate-issue guard depended on the `lead-gap` label, which GitHub may drop: a mention every 10 min): fixed, the issue is listed by creator `github-actions[bot]` and the title, with a stub test that fails on the label listing. Nit 2 (nothing tested that a drill sets no status): fixed, the test-gap step now fails on any `/statuses/` write. Nit 3 (stale mutation counts): fixed above.

- Second fresh reviewer (whole head 4cc31ce84): Changes, 1 Important, 2 Nit. I1 (the hourly-reminder timing had no test; two mutants passed): fixed, the stub now answers the comments call, with two cases, and both mutants fail. Nit 2: the Enforcer line no longer says "restored 9 Dec" (it is restored when applied). Nit 3: the self-test counts are consistent (28). Its note: the creator listing now reads 100 per page, not 30.

- Third fresh reviewer (whole head 786a86d6e): **Approve**, 0 Important, 2 Nit, left for the tech lead to fold in when applying (a code change now would reopen review): the `since=` reminder window is untested; lead-gap.yml:9 should say a dispatch from another ref runs that ref's file (the script stays main's). Staged as `Fresh reviewer: Approve 786a86d6e64517bd6aa55945dda75ce90bdb0532` in claude-runtime-lead-gap-alarm.pr-comments.md.

## Questions
- Question for the tech lead: also `lead-watch-lite.sh:82` names lead-gap.yml as the stamp's judge (with lead-stamp.sh and lead-watch.sh:538 below); and keep a row for the desk's "exactly one Enforcer task enabled".
- Question for the tech lead (fresh reviewer, left-out work): once applied, `lead-stamp.sh judge` (20 min) is a second judge nothing runs, though its header says lead-gap.yml runs it, and `lead-watch.sh:538` says the same: delete it or point both comments at lead-gap.py (an X-row; the Lead's files).
- Question for the tech lead: the page is an issue mention in our own repository, opened by the workflow's token. AGENTS.md rule 1 forbids issues only in the partner team's repositories, and no session opens one by hand. Recommendation: keep it, since it is the only GitHub-side push with no email (A455). The alternative is a status only, which pages nobody.
- Question for the tech lead (from the reviewer): one CodeQL `Analyze (actions)` run failed at 184d97cf3 (run 48187702048), the other passed; re-run it alone (a lane cannot).
- Question for the tech lead: the limit is 45 min for both stamps (the old file used 20 for the Lead; G-7 argued 45). Recommendation: 45. It is changeable without a PR through `LEAD_GAP_MAX`.
- Question for the tech lead: "leaner checks" is written as `lead-watch.sh lite` where the full check is not needed. Confirm, or name the leaner check you meant.

Docs read: none (no new library API; GitHub REST issues/statuses/contents endpoints as used by the deleted lead-gap.yml and qa-pr-opener)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJp2TEhqAKCgoEdoP4R
