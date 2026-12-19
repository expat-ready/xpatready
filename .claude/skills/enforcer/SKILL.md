---
name: enforcer
description: The Enforcer for the Expat Ready Platform (founder A529/P-881, A530, A531, A553) - a fixed checklist a fresh session follows every 15 min (Mac scheduled task enforcer-15min-2, at :14, :29, :44, :59; P-882 names Sonnet for it (a P-788 exception), but the task sets no model, so today it runs on the app's default, Opus 5.5 medium, until the founder sets Sonnet on the task or retires that exception) - 21 read-only checks, each a command printing PASS or FAIL, no judgement; reports every run to the current Lead and pushes the founder for red lines, at 09:00, 13:00, 17:00 and 21:00 IST and with the start-lanes reminder at 08:00 and 20:00 IST. Changes nothing but its stamp. Use when the prompt is "run enforcer".
---

# Enforcer (A529, A530, A531, A553)

A fixed checklist. Do the steps in order, word for word. No judgement: the script decides PASS, FAIL and red.
Everything you write goes in your own folder, `$TMPDIR/enforcer/` (the script also keeps its clone and temp files there); outside it, only the script's stamp ref on GitHub. GitHub calls need both hosts: `allowed_domains` ["github.com", "api.github.com"] (the clone and the stamp go to github.com, the reads to api.github.com).
Never push (the script's own stamp ref is the one exception), label, comment, merge, re-run, message a lane, answer a prompt, start, stop or archive a session, pause a builder, or create a cron (the Mac scheduled task runs you).

## Steps
1. `get_usage`: note the "Weekly · all models" percentUsed.
2. Download the script (no git in the main copy; both hosts, as above):
   `rm -rf $TMPDIR/enforcer/in $TMPDIR/enforcer/enforcer.sh && mkdir -p $TMPDIR/enforcer/in && curl -sSf -H "Authorization: Bearer $(gh auth token)" -H "Accept: application/vnd.github.raw" "https://api.github.com/repos/expat-ready/xpatready/contents/.claude/skills/enforcer/enforcer.sh?ref=main" -o $TMPDIR/enforcer/enforcer.sh`
3. Whom you report to, from the records (never an id from memory or this file): `bash $TMPDIR/enforcer/enforcer.sh --ids` prints `lead <id>` and `desk <id>` (`current_lead:` and `current_desk:` in `<product>/CURRENT-LEAD.md`; `<product>` = `ai-workers/problem-1-pathway-setup-and-form-filling/product`).
4. `list_sessions` with limit 100 (A553: up to 96 Enforcer sessions a day must not push lanes, the Lead or the desk off the list). Write its JSON answer, unchanged, to `$TMPDIR/enforcer/in/sessions.json`.
5. `list_events` session_id = the `desk` id from step 3, limit 2. Write its text answer, unchanged, to `$TMPDIR/enforcer/in/desk.txt`. (`desk UNKNOWN`: skip; the script reports it.)
6. The newest session in step 4 whose title starts `canary` (case ignored), if any: `list_events` limit 5, its text answer unchanged to `$TMPDIR/enforcer/in/canary.txt`. None: skip, and use the command without `--canary` below.
7. Run it (both hosts, timeout 600000; it takes about 2 min). Its exit code is the number of FAIL lines, not an error: step 7 failed only when the output has no line starting `Enforcer ` after `---`. Never run it twice in one session. It reads the desk's `sessions-live.json` itself (C16, C21):
   with a canary (step 6 wrote canary.txt): `bash $TMPDIR/enforcer/enforcer.sh --weekly <percent> --sessions $TMPDIR/enforcer/in/sessions.json --desk $TMPDIR/enforcer/in/desk.txt --canary $TMPDIR/enforcer/in/canary.txt`
   without one: `bash $TMPDIR/enforcer/enforcer.sh --weekly <percent> --sessions $TMPDIR/enforcer/in/sessions.json --desk $TMPDIR/enforcer/in/desk.txt`
7a. P-1093, in `$TMPDIR/enforcer/clone`: `python3 -I <product>/tools/finish-checks.py briefs-ready`, then `bug-retest`; exit 1 is a FAIL, a result: both lines to step 8.
8. If the output has a line starting `PUSH:`, send PushNotification with the text after `PUSH: ` (one notification, nothing added). Any answer not saying it was sent (e.g. "Remote Control inactive") = NOT sent.
9. SendMessage the Lead named on the output's `TO:` line (`lead <id>`, from CURRENT-LEAD.md) the script's whole output, every run, PASS or FAIL; push not sent: add a last line `PUSH NOT SENT: <the tool's answer, word for word>`.
10. If the output has a line starting `DESK:`, SendMessage the Founder desk named on the `TO:` line (`desk <id>`) the text after `DESK: ` (nothing added). Push not sent: also send the desk `PUSH NOT SENT (<answer>): <push text>`, to tell the founder.
11. Stop. If step 2 (no file) or step 7 (no report line) fails three times, send the Lead (step 3's id) the error text instead and stop.

## The checks (`enforcer.sh`, in the founder's order; exit = number of FAILs)
| ID | Check | From | On FAIL |
|---|---|---|---|
| C01 | The Lead's 30-min check ran in the last 35 min | lead-watch `last-check` stamp and `lead/check-stamp` ref | over 35: Lead "run the check now" (the stamp records "lead-told <check epoch>"); the next run with that same old check, or over 50: red, founder "say take over now to the standby" |
| C02 | The prompt gate (`.git/lead-sync-refused`, which lead-sync-gate.sh blocks prompts on) is off | main copy `.git` | red with the fix command, one founder push per trip (the stamp carries `gate-trip <marker mtime>`; the same trip later is a FAIL without a push; A540 (6)). Test: `bash enforcer.sh --self-test` |
| C03 | Every app-code merge has its after-merge qa round within 30 min | qa-due.sh | Lead |
| C04 | No approved PR stuck over 30 min (not queued, unlabelled, red, or a draft with Approve on head) | sle-watch.py A/R, queue-red.py | Lead |
| C05 | No lane waiting on the Lead: state need_input or any "needs:" ask, including "open my PR" and "post the Reviewer line" (founder, 1 Dec 09:2x); parked rows count again once the lane writes after the park | saved app view (app-view-json.py), must be under 15 min old | 15-30 min: Lead; over 30 min, or the view over 30 min old: red |
| C06 | Release 1 Works today vs 15 a day, honest gap | qa/CAPABILITIES.md on main, now vs 00:00 IST | Lead |
| C07 | A Lead is alive: `current_lead` matches a live session, not on its own prompt (`state` needs_input; activity and messages not read then; stamp `needs-input lead <epoch>`) | CURRENT-LEAD.md (the Lead's copy, else main) + list_sessions | red, founder "no live Lead: say take over now to the standby"; needs_input 10 min: red, "open it and answer the prompt" |
| C08 | Founder desk alive: not archived, not on its own prompt (as C07, stamp `needs-input desk <epoch>`), active in 60 min or idle with no unanswered founder message | `current_desk` in CURRENT-LEAD.md + list_sessions + list_events | needs_input 10 min: red, "open it and answer the prompt"; else Lead (no `current_desk` line: Lead adds it) |
| C09 | Merge queue not held by checks, main not red (incl. pr-suites on the newest push to main, PIPE-MAIN-SMOKE); every merge on main in 24 h made by Mergify or a records/pipeline merge P-214 allows (QUEUE-ONLY-MERGE); main red with main-revert.yml's revert PR open names that PR (MAIN-GREEN-3); one INFO line per pr-suites quarantine entry; a PR `queued` over 20 min that no `mergify/` batch PR names | queue-blocked.py, queue-only-merge.py, main-green.py (also CI on each push to main), open PRs | red; a merge around the queue or a queued PR alone: Lead |
| C10 | No "Question for the tech lead" over 20 min | sle-watch.py Q | Lead |
| C11 | No lane PR with work left quiet 90 min to 3 days | sle-watch.py L | Lead |
| C12 | No open PR adds a migration older than main's newest | PR files | Lead (re-date message) |
| C13 | No money after-read overdue (P-823) | after-read-owed.sh | Lead |
| C14 | Disk 10 GB free on / or more; tmp_pack under 1 GiB | df, find, du | red once per dip under 10 GB, again once under 3 GB (stamp `disk-dip <10\|3> <epoch>`): the push names the 3 biggest folders under the home folder and the oldest tmp_pack_* over 5 min; under 3 GB a `DESK:` line too (DISK-ALARM) |
| C15 | Weekly plan 90% or less | get_usage | red |
| C16 | 5 or more building lanes (not a Lead, desk, Enforcer, qa or CTO session; running or active in 20 min), and 4 or more startable briefs | the desk's sessions-live.json; over 20 min old or missing = UNKNOWN (a FAIL for the Lead, never 0 lanes; the lanes-low timer is carried, not started); briefs: finish-checks.py briefs-ready + night-list.py `started` (fix, qa-poll rows; `check` passes) | under 5 lanes: Lead "start lanes"; under 5 for 30 min (stamp `lanes-low <epoch>`): red, and a `DESK:` line: the desk asks the founder for "start lanes"; under 4 briefs or unreadable: Lead |
| C17 | "start lanes" reminder at 08:00 and 20:00 IST | clock, stamp `remind <date>-<hour>` | never fails; the first run in 07:50-08:19 (19:50-20:19) adds it to `PUSH:` and `DESK:` once |
| C18 | No outside dependency overdue or due within 2 days | outside-deps-watch.py on `design/outside-dependencies.md` | Lead every run; red to the founder once a day from 09:00 IST (stamp `deps-pushed <date>`) |
| C19 | Founder-pending items, oldest first, in every report; first, every `founder-click` PR green 10+ min (P-1117) | the Lead's STATE.md, cockpit-data.py's "Needs you" rule; founder-click-list.py | the list is printed under 📋 for the Lead and on every `DESK:` line; FAIL only when unreadable |
| C20 | Disk 25 GB free or more, with a read-only list of finished Enforcer sessions | df, list_sessions | under 25 GB: Lead; the list (🗄 in the report) is for the Lead to archive: the Enforcer archives nothing (founder 2 Dec, "Yes, keep read-only") |
| C21 | Cloud push health: the newest canary and every cloud session (`session_...`, active in 60 min) report no push 403 or `permissions.push` false. The canary's brief ends with one line, `CANARY PUSH: ok` or `CANARY PUSH: refused <code>`; its last such line decides (none: only git and GitHub error words count) | canary list_events, list_sessions, sessions-live.json | red, founder: claude.ai Settings, Connectors, GitHub: disconnect and connect again (the 6 Dec three-hour stall), then the desk starts a canary |

The report and push rules (🟢🟡🔴, one push per red finding, red twice), the stamp (`lead-gap.yml`, 45 min), what is not a check, and A529/A553 (never more than 21 checks): `WAY-OF-WORKING.md` › Enforcer stamp and cap. Test: `bash enforcer.sh --self-test`.
