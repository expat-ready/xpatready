---
name: enforcer
description: The Enforcer for the Pathway Configurator (founder A529/P-881, A530, A531, A553) - a fixed checklist a fresh session follows every 15 min (Mac scheduled task enforcer-30min, at :14, :29, :44, :59; P-788 exception named to the founder - Sonnet, because a read-only scripted run needs no judgement and costs less) - 20 read-only checks, each a command printing PASS or FAIL, no judgement; reports every run to the current Lead and pushes the founder for red lines, at 09:00, 13:00, 17:00 and 21:00 IST and with the start-lanes reminder at 08:00 and 20:00 IST. Changes nothing but its stamp and the daily archive of finished Enforcer sessions. Use when the prompt is "run enforcer".
---

# Enforcer (A529, A530, A531, A553)

A fixed checklist. Do the steps in order, word for word. No judgement: the script decides PASS, FAIL and red.
Never push (the script's own stamp ref is the one exception), label, comment, merge, re-run, message a lane, start a session, archive any session but those on the script's `ARCHIVE:` line, pause a builder, or create a cron (the Mac scheduled task runs you).

## Steps
1. `get_usage`: note the "Weekly · all models" percentUsed.
2. `list_sessions` with limit 100 (A553: up to 96 Enforcer sessions a day must not push lanes, the Lead or the desk off the list). Write its JSON answer, unchanged, to `$TMPDIR/enforcer-in/sessions.json` (mkdir -p first).
3. `list_events` session_id `local_2b157946-8b5a-45ff-8a54-cc84ebe87f9d` (the Founder desk), limit 2. Write its text answer, unchanged, to `$TMPDIR/enforcer-in/desk.txt`.
4. Download the script with curl (no git in the main copy; `allowed_domains` api.github.com). Until the PR merges ref is `claude/enforcer-skill`, after it `main`:
   `rm -f $TMPDIR/enforcer.sh && curl -sSf -H "Authorization: Bearer $(gh auth token)" -H "Accept: application/vnd.github.raw" "https://api.github.com/repos/expat-ready/xpatready/contents/.claude/skills/enforcer/enforcer.sh?ref=claude/enforcer-skill" -o $TMPDIR/enforcer.sh`
   (after the merge: `?ref=main`).
5. Run it (same `allowed_domains`, timeout 600000; it takes about 2 min). Its exit code is the number of FAIL lines, not an error: step 5 failed only when the output has no line starting `Enforcer ` after `---`. Never run it twice in one session:
   `bash $TMPDIR/enforcer.sh --weekly <percent> --sessions $TMPDIR/enforcer-in/sessions.json --desk $TMPDIR/enforcer-in/desk.txt`
6. SendMessage the current Lead (`current_lead:` id in `ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md` of the main copy) the script's whole output, every run, PASS or FAIL.
7. If the output has a line starting `PUSH:`, send PushNotification with the text after `PUSH: ` (one notification, nothing added).
8. If the output has a line starting `DESK:`, SendMessage the Founder desk (`local_2b157946-8b5a-45ff-8a54-cc84ebe87f9d`) the text after `DESK: ` (nothing added).
9. If the output has a line starting `ARCHIVE:`, `archive_session` each session id after `ARCHIVE: `, and no other session (the script names only Enforcer sessions finished over 60 min ago, once a day from 09:00 IST).
10. Stop. If step 4 (no file) or step 5 (no report line) fails three times, send the Lead the error text instead and stop.

## The checks (`enforcer.sh`, in the founder's order; exit = number of FAILs)
| ID | Check | From | On FAIL |
|---|---|---|---|
| C01 | The Lead's 30-min check ran in the last 35 min | lead-watch `last-check` stamp and `lead/check-stamp` ref | over 35: Lead "run the check now" (the stamp records "lead-told <check epoch>"); the next run with that same old check, or over 50: red, founder "say take over now to the standby" |
| C02 | The prompt gate (`.git/lead-sync-refused`, which lead-sync-gate.sh blocks prompts on) is off | main copy `.git` | red with the fix command, one founder push per trip (the stamp carries `gate-trip <marker mtime>`; the same trip later is a FAIL without a push; A540 (6)). Test: `bash enforcer.sh --self-test` |
| C03 | Every app-code merge has its after-merge qa round within 30 min | qa-due.sh | Lead |
| C04 | No approved PR stuck over 30 min (not queued, unlabelled, red, or a draft with Approve on head) | sle-watch.py A/R, queue-red.py | Lead |
| C05 | No lane waiting on the Lead: state need_input or any "needs:" ask, including "open my PR" and "post the Reviewer line" (founder, 1 Dec 09:2x); parked rows count again once the lane writes after the park | saved app view (app-view-json.py), must be under 15 min old | 15-30 min: Lead; over 30 min, or the view over 30 min old: red |
| C06 | Release 1 Works today vs 15 a day, honest gap | qa/CAPABILITIES.md on main, now vs 00:00 IST | Lead |
| C07 | A Lead is alive: `current_lead` matches a live session | STATE.md + list_sessions | red, founder "no live Lead: say take over now to the standby" |
| C08 | Founder desk alive: not archived, active in 60 min or idle with no unanswered founder message | list_sessions + list_events | Lead |
| C09 | Merge queue not held by checks, main not red | queue-blocked.py | red |
| C10 | No "Question for the tech lead" over 20 min | sle-watch.py Q | Lead |
| C11 | No lane PR with work left quiet 90 min to 3 days | sle-watch.py L | Lead |
| C12 | No open PR adds a migration older than main's newest | PR files | Lead (re-date message) |
| C13 | No money after-read overdue (P-823) | after-read-owed.sh | Lead |
| C14 | Disk 10 GB free or more; tmp_pack under 1 GiB | df, find | red under 10 GB |
| C15 | Weekly plan 90% or less | get_usage | red |
| C16 | 5 or more building lanes (not a Lead, desk, Enforcer, qa or CTO session; running or active in 20 min) | list_sessions | under 5: Lead "start lanes"; under 5 for 30 min (stamp `lanes-low <epoch>`): red, and a `DESK:` line: the desk asks the founder for "start lanes" |
| C17 | "start lanes" reminder at 08:00 and 20:00 IST | clock, stamp `remind <date>-<hour>` | never fails; the first run in 07:50-08:19 (19:50-20:19) adds it to `PUSH:` and `DESK:` once |
| C18 | No outside dependency overdue or due within 2 days | outside-deps-watch.py on `design/outside-dependencies.md` | Lead every run; red to the founder once a day from 09:00 IST (stamp `deps-pushed <date>`) |
| C19 | Founder-pending items, oldest first, in every report | the Lead's STATE.md, cockpit-data.py's "Needs you" rule | the list is printed under 📋 for the Lead and on every `DESK:` line; FAIL only when unreadable |
| C20 | Disk 25 GB free or more; finished Enforcer sessions archived daily | df, list_sessions, stamp `archived <date>` | under 25 GB or a finished one over 26 h old: Lead; from 09:00 IST once a day an `ARCHIVE:` line (step 9) |

Report (the script prints it): 🟢 automatic (PASS), 🟡 still manual (FAIL the Lead does by hand), 🔴 needs action (who and the founder's exact step). The founder's push: a red finding at once, the same finding again only after 60 min or when it changes (the stamp carries `red <Cnn>:<sig> at <epoch>`); otherwise once, on the scheduled :14 run (minute 05-25) of 09, 13, 17 and 21 IST.
Each run pushes an empty-tree commit to `refs/heads/enforcer/stamp` (message: IST time, FAIL count), so a GitHub alarm can push the founder when no report came in 45 min.
Not checks, because something else enforces them already: the Lead's check stamp alarm (`lead-gap.yml` on GitHub) and the Lead copy's age (`lead-age.sh recut` in the session-start hook). A529: remove a check when GitHub or a hook enforces it; never more than 20 (A553 raised A529's 15 by its five). Test: `bash enforcer.sh --self-test` covers C02 and C16-C20.
