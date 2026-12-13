Title: records: GitHub pipeline audit for the 14 Dec 09:00 IST window (read-only, 48 h of API data)

**What.** One new record: `product/history/github-audit-2026-12-14.md`. It is a read-only audit of the expat-ready/xpatready GitHub pipeline over 48 h (11 Dec 18:20 to 13 Dec 18:20 UTC). It covers 25,330 workflow runs, 22,969 jobs, 413 PRs, 197 Mergify batch drafts and 820 opener logs. It reports only what changed since the 3 Dec lab audit. It changes nothing: no setting, workflow or policy.

**Red now:** code batches fail 20.6% (28/136; the bar is under 10%). 18 merges outside the queue caused 36 batch resets (28,954 job-min thrown away). 45 of 66 ready flips on opener PRs were made by the founder's login. 26 opener "moved on" skips. A founder-merge file (#6867) merged with no click at merge time.

**Ranked changes (7):** P-1017 seat with the agents' login and the author excluded; GitHub auto-merge off until P-1017, then a bypass list of the founder's login only (row added on Lead 7's ask: #6867 merged by auto-merge with Claude Approvals failed; 7 of the 18 outside-queue merges were auto-merges); the 180-job cap ticket; Mergify `max_checks_retries: 1`; merge #6910 then #6915; skip the pr-suites push run on an already-tested tree (70/161 runs, 30,444 job-min); CodeQL off batch drafts. None weakens a review gate or lets an agent approve or merge its own work.

**Refused and not routed around (P-892):** reading the rulesets endpoint. The ruleset is not verified; see the file's top.

Records only: no app code, no migration, US$0.
