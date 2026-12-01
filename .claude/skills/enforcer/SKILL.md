---
name: enforcer
description: The Enforcer for the Pathway Configurator (founder A529, P-881) - at most 15 read-only checks from STATE "Start here" (the A520 manual sweep) and plan-24h §8, each a command that prints PASS or FAIL; every 30 min it sends the current Lead the FAIL lines only and the founder one push for any red FAIL. Changes nothing. Use when the prompt is "run enforcer", or to set the Enforcer up.
---

# Enforcer (A529, P-881)

Read-only. Never push (except this skill's own branch), label, comment, merge, re-run, message a lane, or start a session.

## Set up (once per session)
1. Rename the session "Enforcer · 15 checks every 30 min" (set_session_title "self").
2. CronCreate a one-shot (`recurring: false`) at the next :12 or :42, prompt exactly `run enforcer`. In the Lead's copy a hook (F-6Nov) refuses any recurring job except the Lead's check, so each run schedules the next one-shot (step 6).

## Each run ("run enforcer")
1. `get_usage`: read the "Weekly · all models" percent.
2. Run, with `allowed_domains` api.github.com and github.com, in the background if slow (about 2 min):
   `bash <this skill's folder>/enforcer.sh --weekly <percent>`
   It keeps its own scratch clone of origin/main (`$TMPDIR/enforcer-run`) and runs the checks from there.
3. All PASS: send nothing. Otherwise SendMessage the current Lead (`product/CURRENT-LEAD.md` on origin/main, `current_lead:` line) the FAIL lines only, first line "Enforcer HH:MM IST: n FAIL" (time from `TZ=Asia/Kolkata date`).
4. Any line `FAIL Enn red …`: one PushNotification to the founder, one line under 200 characters, the red lines only.
5. A FAIL line that says "unreadable" three runs in a row: tell the Lead which check and why, once.
6. CronCreate the next one-shot `run enforcer` at the next :12 or :42 (recurring: false).

## The checks (`enforcer.sh`; exit = number of FAILs)
| ID | Check | From | Red |
|---|---|---|---|
| E01 | Release 1 Works behind the straight line to the founder's target (78 by 1 Dec 20:00, 93 by 3 Dec 20:00 IST) | qa/CAPABILITIES.md R1 rows on main | target time passed below its number |
| E02 | Merge queue held by checks or red main | queue-blocked.py | yes |
| E03 | `review: approved` PR not queued over 20 min | sle-watch.py A | |
| E04 | Approve on head + green ci, unlabelled over 30 min | sle-watch.py R | |
| E05 | "Question for the tech lead" unanswered over 20 min | sle-watch.py Q | |
| E06 | Lane PR with work left, quiet 90 min to 3 days | sle-watch.py L | |
| E07 | Labelled PR red on a required or queue check (re-run the part when it is a known main fault) | queue-red.py | |
| E08 | Open PR adding a migration older than main's newest (needs a re-date message) | PR files, prisma/migrations | |
| E09 | App-code merge with no after-merge qa round over 30 min | qa-due.sh | |
| E10 | Money after-read overdue (P-823) | after-read-owed.sh | |
| E11 | Draft with `Reviewer: Approve` on its head (A526) | sle-watch.py dump | |
| E12 | Free disk under 10 GB | df | yes |
| E13 | tmp_pack garbage over 1 GiB in the main copy's .git | find | |
| E14 | Lead copy stale (base over 24 h or 200 behind) | lead-age.sh | |
| E15 | Weekly plan over 90% | get_usage | yes |

Not a check because GitHub already enforces it: the Lead's check stamp (`lead-gap.yml`, every 10 min). A529: remove a check here when GitHub or a hook enforces it; never add a 16th.
