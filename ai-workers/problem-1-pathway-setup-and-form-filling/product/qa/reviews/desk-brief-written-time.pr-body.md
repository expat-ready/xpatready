Title: pipeline: BRIEF-WRITTEN-TIME — a night brief's "Duplicate check:" time is judged at its commit time, not today's clock (fast red on every PR since 05:22 IST, 13 Dec)

## What and why
**P-214 fix: green CI jumps the queue.** Since about 05:22 IST on 13 Dec, `fast` (and so `ci`) has failed on every open pull request, #6642, #6690, #6691, #6693, #6632, #6660 and #6716 among them. The failing step is `check-night-list.sh`'s "the repository's night/NIGHT-LIST.md passes check", and the PRs themselves are not the cause.

**Root cause.** `brief-fresh.py` check (2) compares the "Duplicate check:" HH:MM with **today's** time of day only. Briefs `night/briefs/2026-12-13-{1..14}.md` were committed on 12 Dec at 17:24 IST (`a04509adcf`) and say "Read origin/main 880cefae76 at 17:22 IST". The check refuses a time 5–720 minutes ahead, so the next morning from 05:22 IST, 17:22 looked "ahead of the clock" and every brief was refused. The other briefs (17:45 … 19:19) fail the same way. Without a fix, main stays red until about 19:30 IST.

**Fix (one file + test).**
* `night-list.py`: `Source.written()` returns the brief's last commit time (`git log -1 --format=%ct`, through `--ref` when given). It returns nothing for a brief that is uncommitted or edited since its commit, which is then judged at "now" as before. `brief_refusal()` passes it to brief-check.sh as `BRIEF_NOW` (brief-fresh.py's existing clock input).
* `brief-fresh.py` is unchanged (a guard file, P-849 rule 4): a lane brief typed now is checked exactly as before.
* `check-night-list.sh`: three new cases in a throwaway git repo with `BRIEF_NOW` = 13 Dec 08:00 IST:
  * a brief committed 12 Dec 17:24 that read main at 17:22 passes;
  * a brief committed at 17:24 that claims 17:40 is still refused as a guess ("ahead of the clock (17:24 IST)");
  * the same brief uncommitted is judged against the clock now (refused at 08:00).

## Done when, with evidence
Run in a scratch clone of origin/main `fd157ca640`, never in the main copy:
* `check-night-list.sh`: **44 passed, 0 failed**, including "the repository's night/NIGHT-LIST.md passes check" at 08:2x IST (it fails on main now).
* `test-enf-803.sh`: **29 passed, 0 failed** (4a–4n unchanged; 4e "30 min ahead is refused" still red-on-guess).
* No network, no model call, US$0.

## Risk
Low. Only the night-list path sets `BRIEF_NOW` to a commit time. A brief committed with a guessed time is still refused, because its commit time is the moment it is judged against. Opened by the Founder desk while the Lead's session was down after the Mac restart. It is the Lead's to read.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
