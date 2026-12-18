Title: tests: NIGHTLY-RED-1218 (AS-2cs) — "no message was sent by any share" counts messages to this run's own people, not the whole outbox

Fixes red 3 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, suites (24), job 154768752905). Test only: `tests/check_as2cs_share_browser.ts`. US$0, live AI off. No product change.

## Explainer
What failed: "AS-2cs AG02-D9(3) fail: the person never sees the result: no message was sent by any share, …", with `{"sent":1,"anonList":401,"anonFile":401,"anonPreview":401}`. The other 49 steps passed.

Root cause (the test is wrong): the step counted **every row of `msg_outbox`** on the copy, before and after. But the copy is not quiet:
* Its own Sample seed, made at start, creates bookings and signing requests.
* Their emails go out through queued jobs. `booking.mail` (one job per recipient), `booking.reminder` and `booking.attendance_ask` (`api/src/front-office/booking/service.ts` 720-731) all run on the copy's job worker after the server has answered.
* Measured on this machine: at the suite's "before" count, the outbox already held 11 seed emails: 7 signing emails and 4 booking emails. The newest booking's `mail-host` email was still not queued, while the booking before it had one.
* So any seed job that lands during the 69-second suite moves a whole-table count without any share.

That explains the nightly's `sent: 1`, and nothing points to a share instead:
* The same "nothing sent" judge passed right after the first share (S3 pass, line 160).
* Every share step after it passed.

A share can only message the person it is for. So the judge now counts outbox rows to **this run's people**: by their address (`as2cs-*-<run tag>-*@example.com`), by the person, or by their lead as the subject. A new judge step checks the judge itself, using rows given as SQL values so the outbox is never written: a row to the person, by address or by subject (person or lead), counts; a seed email to anyone else does not.

Is it weaker? For the rule it states, no. AG02-D9(3) says the person never gets the result, and any message to the person still fails it. What it no longer does is fail on the firm's unrelated seed emails.

Which merge made it red: none in the product's share code. The step has counted the whole outbox since AS-2cs merged. How many seed emails are still queued when the suite starts depends on the runner's speed. QA-915 (#7450, merged 17 Dec 02:03 UTC) and LIVE-CONNECTIONS-DEMO (17 Dec) changed the booking mail jobs, which may have changed that timing, but I could not prove the nightly's one extra row was a booking email: the suite-log artifacts cannot be downloaded from this session.

## Plan
1. Duplicate check. 2. Measure the copy's outbox at the suite's start (a temporary print, not committed). 3. Scope the judge to this run's people, plus a check of the judge itself. 4. The suite twice. 5. Review.

## Done when; stop after 3 tries
`check_as2cs_share_browser.ts` passes twice in a row (`run-suites.sh --only`), with the judge step showing that a message to this run's person counts and a seed email to anyone else does not. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* Measurement (main's suite, temporary print): two runs, **50/50, exit 0** each. At the "before" count, 11 seed rows: `mail:signing:…` ×7 and `mail:booking:…` ×4, the last being a `mail-person` with no `mail-host` yet.
* This PR, `run-suites.sh --only "check_as2cs_share_browser.ts"`, run 1: **51/51, exit 0**. Run 2: **51/51, exit 0**. AG02-D9(3): `{"sent":0,…401×3}`. Judge: `[1,1,1,0,0]` (address, person, lead count; two other addresses do not).

Mutation: the judge given a row to this run's person (by address, by person, by lead) → counted (1 each), so a share that messages the person FAILs AG02-D9(3); two unrelated addresses → 0
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code, qa/BUGS.md for AS-2cs AG02-D9 and msg_outbox counts; none
Docs read: none (no new library API)

On the demo: nothing changes.
Cost: US$0.

## Review
Not yet.

## Questions
None.

## Hand-over
Hand-over: fix and checks done on this branch; next step is the review, then the label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAy1LJseuJRq7cYHW
