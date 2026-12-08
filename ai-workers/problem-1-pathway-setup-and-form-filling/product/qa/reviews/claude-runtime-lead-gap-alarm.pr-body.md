Title: PIPE-247e: off-Mac Lead-gap alarm on GitHub (pages the founder), lead skill ~70% hand-over

Pipeline path (a new workflow and two skill files): **the founder merges** (P-214, P-973). No migration, no app code, no shared contract.

## What and why
PIPE-247e (P-973 (e), founder via Founder desk 17, 9 Dec ~05:0x IST, "Yes, build all five now"). Row, word for word: "An off-Mac Lead-gap alarm (GitHub scheduled workflow; lead-gap.yml was deleted, the Enforcer skill still names it); remove duplicate Enforcer scheduled tasks (five exist: keep one); Lead hand-over at ~70% with leaner checks".

The 3 Dec switch (1c18d1a69f) deleted `lead-gap.yml`, but the Mac still pushes both stamps (`lead/check-stamp` 09 Dec 04:43 IST, `enforcer/stamp` 04:57 IST when checked), so nothing on GitHub has been judging them since then. This PR:
- **`.github/workflows/lead-gap.yml`** (main's copy; schedule `*/10` + `workflow_dispatch`): runs `product/tools/lead-gap.py run`. A stamp over its limit (repository variables `LEAD_GAP_MAX` / `ENFORCER_GAP_MAX`, default 45 min: a 30-min check plus up to 15 min of scheduler offset (G-7), and the Enforcer skill's "45 min"), or a missing, unreadable or future stamp, is a gap.
- **The page:** one open issue labelled `lead-gap` that mentions `@` + the repository variable `LEAD_GAP_PAGE`, so the founder's login is never written in a file. GitHub delivers a mention to GitHub Mobile and the inbox. While the gap lasts, one reminder comment per 60 min; when both stamps are fresh again, a "recovered" comment and the issue closes. The old commit status `lead-check-gap` on main's tip is kept. There is no email: the run never fails (A455).
- **Drill:** `workflow_dispatch` with `test_gap: true` judges both stamps as 999 min old and sends a `[TEST]` page. No status is set on main, and the next scheduled run closes it as recovered.
- **`.github/workflows/lead-gap-test.yml`** (pull_request on these three files, read-only token): the decision table, plus a dry run of the test gap against the real repository.
- **Enforcer skill**: names the restored `lead-gap.yml` and how it pages.
- **Lead skill**: "Hand over at ~70% context (P-973 (e)), or at the first check after 200k beyond your start read (P-446), whichever comes first, with leaner checks (founder's words; `lead-watch.sh lite`, LR-175, where the full check is not needed)."
- **Not this lane:** removing the duplicate Enforcer scheduled tasks is a Mac step for the desk (brief). The Done when's "exactly one Enforcer task enabled" is owed by the desk.

## Plan
One PR: script with a self-test, the scheduled workflow, its PR test workflow, two one-line skill edits.

## Done when
- The alarm fires on a test gap with no Mac: `lead-gap-test.yml` on this PR (GitHub runner) passes `lead-gap.py --self-test`. Its cases: a 46-min Lead stamp, a 50-min Enforcer stamp, a missing stamp, a future stamp and the 999-min test gap → `open`; paged 20 min ago → `wait`; 60 min → `remind`; fresh → `close`. The same job's dry run of `--test-gap` against the real stamps prints `verdict  GAP · action open`. After merge, one dispatch with `test_gap: true` sends the real `[TEST]` page (founder or Lead: a lane's `POST actions/*` is refused).
- Exactly one Enforcer task enabled: the desk's Mac step, not this PR.
- The lead skill states the 70% rule: `grep -n "~70% context" .claude/skills/lead/SKILL.md` finds the line.
- Mutation below fails the test.
- stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- `python3 -I product/tools/lead-gap.py --self-test`: exit 0, 15 PASS 0 FAIL
- `lead-gap.py run --dry-run` against the real repository: exit 0, `verdict  ok · action none` (Lead 16 min, Enforcer 4 min); with `--test-gap` and `LEAD_GAP_PAGE=someone`: `verdict  GAP · action open`, would POST `/issues` "[TEST] Lead-gap alarm: …" with "@someone", no status
- `write-token.py`: exit 0 (22 workflows, 0 findings: the write job is schedule/dispatch only, main's copy)
- `check-workflow-security.sh`: exit 0 (24 passed: action SHA-pinned)
- actionlint: not installed here; `workflow-lint.yml` runs it on the PR
- run-suites / graph / count-any: no studio file changed (nothing selected)

## Mutation
`judge()`'s `if age > limit` → `>=`: self-test exit 1, "both at the limit" FAIL (14/15). Restored: exit 0, 15/15.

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
(rounds recorded below as they happen)

## Questions
- Question for the tech lead: the page is an issue mention in our own repository, opened by the workflow's token. AGENTS.md rule 1 forbids issues only in the partner team's repositories, and no session opens one by hand. Recommendation: keep it, since it is the only GitHub-side push with no email (A455). The alternative is a status only, which pages nobody.
- Question for the tech lead: the limit is 45 min for both stamps (the old file used 20 for the Lead; G-7 argued 45). Recommendation: 45. It is changeable without a PR through `LEAD_GAP_MAX`.
- Question for the tech lead: "leaner checks" is written as `lead-watch.sh lite` where the full check is not needed. Confirm, or name the leaner check you meant.

Docs read: none (no new library API; GitHub REST issues/statuses/contents endpoints as used by the deleted lead-gap.yml and qa-pr-opener)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJp2TEhqAKCgoEdoP4R
