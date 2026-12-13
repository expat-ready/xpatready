# qa capability R1.54: GJ4-BOLDSIGN keyed walk, 13 Dec 2026

Row GJ4-BOLDSIGN (`product/BACKLOG.md`). Mode: capability R1.54. Main: c3c1ea62d (after #6743). Cloud qa lane, Opus 5.5 medium (P-788); started by Founder desk 2; live AI off, US$0. Tech lead: Lead 2 (`product/CURRENT-LEAD.md`).

## Verdict: not run. No result is recorded; R1.54 and GJ4 are unchanged.

The row's one action, dispatching walks-boldsign on main, was refused to this cloud session. As the brief says, I quote it and stop (P-892). I did not retry it or route around it, and I guessed no result.

**The refused step, word for word.** The command was `gh api -X POST repos/expat-ready/xpatready/actions/workflows/walks-boldsign.yml/dispatches -f ref=main`, preceded by `git rev-parse origin/main`. The session's tool permission check answered:

> Permission to use Bash with command git rev-parse origin/main; gh api -X POST repos/expat-ready/xpatready/actions/workflows/walks-boldsign.yml/dispatches -f ref=main; echo "exit=$?" has been denied.

There is no exit code: the command never ran. No run was created, so no BoldSign sandbox calls were spent (budget about 50 an hour).

This is the same wall as 7 Dec (`qa/CAPABILITIES.md` R1.54: "the dispatch was refused to this cloud session"). Every keyed run since then (47729636080, 47772380258, 47825035106, 47851161044) was dispatched from outside a cloud qa lane, by a Founder desk or the founder.

## Done when (the row's own column, word for word)
"one walks-boldsign run on main's head exits success with j_54 22/22 (or the walk's own count), run id and head quoted in `qa/CAPABILITIES.md` R1.54 and in GJ4's note; on a failure, a QA bug row naming the failed step and the run, and GJ4 marked part until it is fixed (no second dispatch inside the hour). Stop after 3 tries"

**Status: not met.** There was no run, so there is no success and no failure. PASS/FAIL counts: none (0 PASS · 0 FAIL, not run). Exit codes: none. Tries: 1 of 3; I stopped at the refusal as the brief asked.

## What was checked
* Duplicate check: no open PR names GJ4-BOLDSIGN, walks-boldsign or j_54. Remote branches naming boldsign are claude/pipeline-p918-boldsign-guard and claude/confident-cerf-u1gj47. Neither is this row.
* Last 3 walks-boldsign runs (read, GET only): 47851161044 success on ba9befcf5 (7 Dec 15:12Z); 47825035106 failure on 38064eb3a; 47772380258 failure on 6f715a4c0. There is no run after 7 Dec.
* The keyed state is the same as on 7 Dec: R1.54 is Works on ba9befcf5 (run 47851161044), and GJ4's note still asks for a dispatch on main.

## Records touched
* This report, and `qa/reviews/claude-qa-gj4-boldsign.pr-body.md`.
* `qa/CAPABILITIES.md`, `qa/golden-journeys-2026-12-11.md` and `qa/BUGS.md` are not changed. Done when writes to them only after a run, and with no run there is nothing to record. GJ4 is not marked part because nothing failed.

## Question for the tech lead
Can someone who may dispatch on main (the Lead on the Mac, a Founder desk, or the founder) start walks-boldsign on main once? Use Actions › walks-boldsign › Run workflow, or `gh workflow run walks-boldsign.yml --ref main`. Once it finishes, a qa lane can read the run (GET only, which works here) and record the result per Done when. Allowing cloud qa lanes to POST workflow dispatches is a permission and policy change, so it is the founder's decision.

## Suggestions
* *Needed for the proof* · *Scaffolding*: on keyed-walk rows, name the dispatcher as the Lead or desk, and the reader as qa. Cloud qa has been refused this dispatch twice (7 Dec, 13 Dec).

## Result, 13 Dec ~11:1x IST (after the dispatch by Founder desk 3)
After the refusal above, Founder desk 3 started walks-boldsign on main. qa read the run with GET only, from the run, job and job-log endpoints. qa did not dispatch anything itself.
* Run [49070616603](https://github.com/expat-ready/xpatready/actions/runs/49070616603): workflow_dispatch on main, head c3c1ea62d. Attempt 1, 05:14:29Z to 05:21:52Z, conclusion success. Job j_54 150943086644 success.
* j_54 on the BoldSign sandbox rail: **22 PASS · 0 FAIL · 0 HELD** (counted from the job log's PASS/FAIL/HELD lines). `journey j_54: exit 0`, `copy j54 stop: exit 0`, clean-up "0 envelope(s) not signed". Artifact walk-j_54-boldsign-c3c1ea62d… id 16657757318.
* Steps W1-W9 all PASS. W1 provider BOLDSIGN. W2 the client signs on BoldSign. W3 the firm signs last, SIGNED. W4-W5 the sealed copy and audit file are stored, hashed and downloaded with the same sha256. W6 they are listed on the person, and the card is Signed with the signed copy. W7 an uploaded PDF goes to two people, both sign, it is filed on both, and the prospect does not move. W8 422 and 401. W9 Send for signature is offered. No page error.

**Done when: met.** One walks-boldsign run on main's head exits success with j_54 22/22 (0 FAIL). Its run id and head are quoted in `qa/CAPABILITIES.md` R1.54 and in GJ4's note (`qa/golden-journeys-2026-12-11.md`). R1.54 stays Works, now proved on c3c1ea62d. GJ4 stays pass. No bug row. Tries: 1 dispatch (Founder desk 3).
